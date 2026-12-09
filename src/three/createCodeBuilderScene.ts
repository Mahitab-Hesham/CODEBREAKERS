import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  createCodeFaceTexture,
  createRoundedBlockGeometry,
  getBlockStyleMeta,
} from './codeBlockHelpers';
import { isSoftwareWebGL } from './webglProbe';

export interface CodeBuilderBlockInput {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface CodeBuilderPuzzleState {
  blocks: CodeBuilderBlockInput[];
  totalRequiredSlots: number;
  selectedIndex: number | null;
  executionStatus: 'idle' | 'success' | 'error';
  incorrectIndices: number[];
  reducedMotion: boolean;
  ambientGlow: boolean;
}

export interface CodeBuilderDragStatus {
  draggingIndex: number | null;
  targetSlotIndex: number | null;
  willRemove: boolean;
}

export interface CodeBuilderSceneCallbacks {
  onSelectIndex: (index: number | null) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onRemoveIndex: (index: number) => void;
  onDragStatusChange?: (status: CodeBuilderDragStatus) => void;
}

export interface CodeBuilderSceneController {
  updateState: (state: CodeBuilderPuzzleState) => void;
  resetCamera: () => void;
  dispose: () => void;
}

const isSoftwareGl = isSoftwareWebGL();

interface PlacedBlockVisual {
  index: number;
  block: CodeBuilderBlockInput;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  faceMesh: THREE.Mesh;
  outlineMesh: THREE.Mesh;
  pegs: THREE.Mesh[];
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  snapPulse: number;
  errorShake: number;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

const X_INTERLOCK_OFFSETS = [-0.52, 0.46, -0.34, 0.56, -0.44, 0.38, -0.5, 0.44, -0.36, 0.48];
const Z_INTERLOCK_OFFSETS = [0.24, -0.16, 0.14, -0.22, 0.2, -0.14, 0.18, -0.2, 0.16, -0.14];

function computeSlotAnchor(index: number, slotCount: number): THREE.Vector3 {
  const safeCount = Math.max(1, slotCount);
  const rowGap = safeCount <= 3 ? 0.78 : safeCount <= 5 ? 0.64 : safeCount <= 7 ? 0.52 : 0.44;
  const topY = ((safeCount - 1) * rowGap) * 0.5 + 0.38;
  const x = X_INTERLOCK_OFFSETS[index % X_INTERLOCK_OFFSETS.length];
  const y = topY - index * rowGap;
  const z = Z_INTERLOCK_OFFSETS[index % Z_INTERLOCK_OFFSETS.length];
  return new THREE.Vector3(x, y, z);
}

export function createCodeBuilderScene(
  container: HTMLElement,
  initialState: CodeBuilderPuzzleState,
  callbacks: CodeBuilderSceneCallbacks
): CodeBuilderSceneController {
  let disposed = false;
  let frameId = 0;
  let timeoutId = 0;

  const width = container.clientWidth || 440;
  const height = container.clientHeight || 340;
  const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#131720');

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 40);
  const DEFAULT_CAM_POS = new THREE.Vector3(0.35, 1.85, 6.45);
  const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 0.08, 0);
  camera.position.copy(DEFAULT_CAM_POS);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(DEFAULT_CAM_TARGET);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.minDistance = 4.2;
  controls.maxDistance = 9.0;
  controls.minAzimuthAngle = -Math.PI * 0.34;
  controls.maxAzimuthAngle = Math.PI * 0.34;
  controls.minPolarAngle = Math.PI * 0.16;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.update();

  // Studio 3-point lighting with soft directional shadows onto pedestal
  const hemiLight = new THREE.HemisphereLight('#E2E8F0', '#111620', 0.88);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.45);
  keyLight.position.set(3.8, 7.2, 5.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.width = isSoftwareGl ? 512 : 1024;
  keyLight.shadow.mapSize.height = isSoftwareGl ? 512 : 1024;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  keyLight.shadow.camera.left = -4.5;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 4.5;
  keyLight.shadow.camera.bottom = -4.5;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#38BDF8', 0.95);
  rimLight.position.set(-4.8, 3.8, -4.0);
  scene.add(rimLight);

  const sharedGeos: THREE.BufferGeometry[] = [];
  const sharedMats: THREE.Material[] = [];

  // Architectural Puzzle Pedestal Base (dark matte slate deck with glowing under-rim)
  const baseGeo = createRoundedBlockGeometry(4.4, 0.3, 2.75, 0.24, 0.04);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: '#1E2634',
    roughness: 0.48,
    metalness: 0.32,
    clearcoat: 0.18,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.set(0, -1.58, 0);
  baseMesh.receiveShadow = true;
  scene.add(baseMesh);

  const trimGeo = createRoundedBlockGeometry(4.56, 0.09, 2.9, 0.26, 0.02);
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#0076AD',
    emissive: '#0076AD',
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.45,
  });
  const trimMesh = new THREE.Mesh(trimGeo, trimMat);
  trimMesh.position.set(0, -1.72, 0);
  scene.add(trimMesh);

  const stageGrid = new THREE.GridHelper(4.2, 12, '#0076AD', '#283447');
  stageGrid.position.set(0, -1.425, 0);
  scene.add(stageGrid);

  // Subtle vertical spine column indicating top-to-bottom interlocking sequence
  const spineGeo = new THREE.CylinderGeometry(0.045, 0.045, 3.1, 14);
  const spineMat = new THREE.MeshStandardMaterial({
    color: '#253145',
    metalness: 0.65,
    roughness: 0.3,
  });
  const spineMesh = new THREE.Mesh(spineGeo, spineMat);
  spineMesh.position.set(0, 0.08, -0.58);
  spineMesh.castShadow = true;
  scene.add(spineMesh);

  // Ghost snap-socket marker during dragging
  const ghostGeo = createRoundedBlockGeometry(2.35, 0.42, 0.56, 0.08, 0.02);
  const ghostMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#38BDF8',
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.36,
    roughness: 0.2,
  });
  const ghostMesh = new THREE.Mesh(ghostGeo, ghostMat);
  ghostMesh.visible = false;
  scene.add(ghostMesh);

  sharedGeos.push(baseGeo, trimGeo, spineGeo, ghostGeo);
  sharedMats.push(baseMat, trimMat, spineMat, ghostMat);

  // Connector links group (connects placed block i -> i+1)
  const linksGroup = new THREE.Group();
  scene.add(linksGroup);
  let linkDisposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } = {
    geometries: [],
    materials: [],
  };

  // Blocks group
  const blocksGroup = new THREE.Group();
  scene.add(blocksGroup);

  let currentState: CodeBuilderPuzzleState = initialState;
  let placedBlocks: PlacedBlockVisual[] = [];
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  let dirtyFrames = 4;
  let draggingIndex: number | null = null;
  let hoveredIndex: number | null = null;
  let pointerStartPx = { x: 0, y: 0 };
  let didMoveDuringDrag = false;
  let dragTargetSlot: number | null = null;
  let dragWillRemove = false;
  const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const dragHitPoint = new THREE.Vector3();
  const dragOffset = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const markDirty = (frames = 4) => {
    dirtyFrames = Math.max(dirtyFrames, frames);
  };

  const clearLinks = () => {
    while (linksGroup.children.length > 0) {
      linksGroup.remove(linksGroup.children[0]);
    }
    linkDisposables.geometries.forEach((g) => g.dispose());
    linkDisposables.materials.forEach((m) => m.dispose());
    linkDisposables = { geometries: [], materials: [] };
  };

  const rebuildLinks = () => {
    clearLinks();
    if (placedBlocks.length < 2) return;

    const isSuccess = currentState.executionStatus === 'success';
    const isError = currentState.executionStatus === 'error';
    const linkColor = isSuccess ? '#4ADE80' : isError ? '#C65F68' : '#38BDF8';

    const linkMat = new THREE.MeshStandardMaterial({
      color: linkColor,
      emissive: linkColor,
      emissiveIntensity: currentState.ambientGlow ? 0.72 : 0.3,
      roughness: 0.25,
      metalness: 0.4,
    });
    const jointGeo = new THREE.SphereGeometry(0.068, 12, 10);
    linkDisposables.materials.push(linkMat);
    linkDisposables.geometries.push(jointGeo);

    for (let i = 0; i < placedBlocks.length - 1; i++) {
      const a = placedBlocks[i].group.position;
      const b = placedBlocks[i + 1].group.position;
      const start = new THREE.Vector3(a.x * 0.45, a.y - 0.18, a.z - 0.08);
      const end = new THREE.Vector3(b.x * 0.45, b.y + 0.18, b.z - 0.08);
      const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
      const dir = new THREE.Vector3().subVectors(end, start);
      const len = Math.max(0.08, dir.length());

      const strutGeo = new THREE.CylinderGeometry(0.032, 0.032, len, 10);
      linkDisposables.geometries.push(strutGeo);
      const strut = new THREE.Mesh(strutGeo, linkMat);
      strut.position.copy(mid);
      strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      linksGroup.add(strut);

      const jMesh = new THREE.Mesh(jointGeo, linkMat);
      jMesh.position.copy(mid);
      linksGroup.add(jMesh);
    }
  };

  const clearBlocks = () => {
    placedBlocks.forEach((rec) => {
      blocksGroup.remove(rec.group);
      rec.disposables.geometries.forEach((g) => g.dispose());
      rec.disposables.materials.forEach((m) => m.dispose());
      rec.disposables.textures.forEach((t) => t.dispose());
    });
    placedBlocks = [];
  };

  const rebuildBlocks = (prevPositions: Map<string, THREE.Vector3>) => {
    clearBlocks();
    const { blocks, totalRequiredSlots, selectedIndex, executionStatus, incorrectIndices } =
      currentState;

    const slotCount = Math.max(blocks.length, Math.min(totalRequiredSlots, 8));
    const compactScale = blocks.length > 7 ? 0.84 : blocks.length > 5 ? 0.92 : 1.0;

    blocks.forEach((block, index) => {
      const style = getBlockStyleMeta(block.text, block.isCorrect, true);
      const isSelected = selectedIndex === index;
      const isFlaggedError =
        (executionStatus === 'error' && (incorrectIndices.includes(index) || !block.isCorrect)) ||
        !block.isCorrect;

      const blockWidth = THREE.MathUtils.clamp(1.6 + block.text.length * 0.068, 1.7, 3.25) * compactScale;
      const blockHeight = 0.44 * style.heightScale * compactScale;
      const blockDepth = 0.56 * style.depthScale * compactScale;

      const group = new THREE.Group();
      const anchor = computeSlotAnchor(index, slotCount);
      if (isSelected) {
        anchor.z += 0.28;
        anchor.y += 0.05;
      }

      const prevPos = prevPositions.get(block.id);
      if (prevPos && !currentState.reducedMotion) {
        group.position.copy(prevPos);
      } else {
        group.position.copy(anchor);
      }

      const geometries: THREE.BufferGeometry[] = [];
      const materials: THREE.Material[] = [];
      const textures: THREE.Texture[] = [];

      const activeColor = isFlaggedError ? '#C65F68' : style.color;
      const activeEmissive = isFlaggedError ? '#943B43' : style.emissive;

      const bodyGeo = createRoundedBlockGeometry(blockWidth, blockHeight, blockDepth, 0.08, 0.032);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: activeColor,
        emissive: activeEmissive,
        emissiveIntensity: isSelected ? 0.48 : currentState.ambientGlow ? 0.2 : 0.08,
        roughness: 0.24,
        metalness: 0.16,
        clearcoat: 0.45,
        clearcoatRoughness: 0.2,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      bodyMesh.userData.blockIndex = index;
      group.add(bodyMesh);
      geometries.push(bodyGeo);
      materials.push(bodyMat);

      // Front high-contrast monospace code plate
      const faceTexture = createCodeFaceTexture({
        text: block.text,
        style,
        stepNumber: index + 1,
        selected: isSelected,
        flaggedIncorrect: isFlaggedError,
        maxAnisotropy: maxAniso,
      });
      const faceGeo = new THREE.PlaneGeometry(blockWidth - 0.14, blockHeight - 0.08);
      const faceMat = new THREE.MeshStandardMaterial({
        map: faceTexture,
        roughness: 0.3,
        metalness: 0.08,
        emissive: '#FFFFFF',
        emissiveMap: faceTexture,
        emissiveIntensity: isSelected ? 0.34 : 0.2,
      });
      const faceMesh = new THREE.Mesh(faceGeo, faceMat);
      faceMesh.position.set(0, 0, blockDepth * 0.5 + 0.008);
      faceMesh.userData.blockIndex = index;
      group.add(faceMesh);
      geometries.push(faceGeo);
      materials.push(faceMat);
      textures.push(faceTexture);

      // Selection / hover rim halo
      const outlineGeo = createRoundedBlockGeometry(
        blockWidth + 0.09,
        blockHeight + 0.09,
        blockDepth + 0.06,
        0.1,
        0.02
      );
      const outlineMat = new THREE.MeshBasicMaterial({
        color: isFlaggedError ? '#FDA4AF' : '#7DD3FC',
        wireframe: false,
        transparent: true,
        opacity: isSelected ? 0.28 : 0.0,
        depthWrite: false,
      });
      const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
      outlineMesh.userData.blockIndex = index;
      group.add(outlineMesh);
      geometries.push(outlineGeo);
      materials.push(outlineMat);

      // Interlocking top connector tenon pegs
      const pegGeo = new THREE.CylinderGeometry(0.085 * compactScale, 0.095 * compactScale, 0.075, 16);
      const pegMat = new THREE.MeshStandardMaterial({
        color: style.accent,
        emissive: activeColor,
        emissiveIntensity: 0.28,
        roughness: 0.25,
        metalness: 0.3,
      });
      geometries.push(pegGeo);
      materials.push(pegMat);

      const pegs: THREE.Mesh[] = [];
      [-blockWidth * 0.24, blockWidth * 0.24].forEach((px) => {
        const peg = new THREE.Mesh(pegGeo, pegMat);
        peg.position.set(px, blockHeight * 0.5 + 0.032, -blockDepth * 0.14);
        peg.castShadow = true;
        peg.userData.blockIndex = index;
        group.add(peg);
        pegs.push(peg);
      });

      // Subtle side interlocking tab alternating left/right
      const tabGeo = createRoundedBlockGeometry(0.18 * compactScale, blockHeight * 0.55, 0.24 * compactScale, 0.04, 0.015);
      const tabMesh = new THREE.Mesh(tabGeo, pegMat);
      const tabSide = index % 2 === 0 ? 1 : -1;
      tabMesh.position.set(tabSide * (blockWidth * 0.5 + 0.06), 0, -blockDepth * 0.1);
      tabMesh.userData.blockIndex = index;
      group.add(tabMesh);
      geometries.push(tabGeo);

      blocksGroup.add(group);
      placedBlocks.push({
        index,
        block,
        group,
        bodyMesh,
        faceMesh,
        outlineMesh,
        pegs,
        targetPos: anchor,
        targetRot: new THREE.Euler(0, tabSide * -0.04, 0),
        snapPulse: prevPos ? 1.0 : 0.65,
        errorShake: executionStatus === 'error' && isFlaggedError ? 1.0 : 0,
        disposables: { geometries, materials, textures },
      });
    });

    rebuildLinks();
    markDirty(12);
  };

  const updateState = (nextState: CodeBuilderPuzzleState) => {
    const prevPositions = new Map<string, THREE.Vector3>();
    placedBlocks.forEach((rec) => {
      prevPositions.set(rec.block.id, rec.group.position.clone());
    });
    currentState = nextState;
    rebuildBlocks(prevPositions);
  };

  // Initial build
  rebuildBlocks(new Map());

  // Pointer & Raycast Drag/Snap Logic
  const updatePointerNdc = (clientX: number, clientY: number) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
  };

  const findHitBlockIndex = (): number | null => {
    raycaster.setFromCamera(pointerNdc, camera);
    const meshes: THREE.Object3D[] = [];
    placedBlocks.forEach((rec) => {
      meshes.push(rec.bodyMesh, rec.faceMesh);
    });
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return null;
    const idx = hits[0].object.userData.blockIndex;
    return typeof idx === 'number' ? idx : null;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (disposed || e.button !== 0) return;
    updatePointerNdc(e.clientX, e.clientY);
    const hitIdx = findHitBlockIndex();
    if (hitIdx === null || !placedBlocks[hitIdx]) return;

    draggingIndex = hitIdx;
    didMoveDuringDrag = false;
    pointerStartPx = { x: e.clientX, y: e.clientY };
    dragTargetSlot = hitIdx;
    dragWillRemove = false;

    controls.enabled = false;
    try {
      renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events
    }

    const dragged = placedBlocks[hitIdx];
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), dragged.group.position);

    raycaster.setFromCamera(pointerNdc, camera);
    if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
      dragOffset.subVectors(dragged.group.position, dragHitPoint);
    } else {
      dragOffset.set(0, 0, 0);
    }

    renderer.domElement.style.cursor = 'grabbing';
    callbacks.onDragStatusChange?.({
      draggingIndex: hitIdx,
      targetSlotIndex: hitIdx,
      willRemove: false,
    });
    markDirty(6);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (disposed) return;
    updatePointerNdc(e.clientX, e.clientY);

    if (draggingIndex !== null && placedBlocks[draggingIndex]) {
      const distPx = Math.hypot(e.clientX - pointerStartPx.x, e.clientY - pointerStartPx.y);
      if (distPx > 5) {
        didMoveDuringDrag = true;
      }
      if (!didMoveDuringDrag) return;

      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(dragPlane, dragHitPoint)) {
        const nextPos = dragHitPoint.add(dragOffset);
        nextPos.x = THREE.MathUtils.clamp(nextPos.x, -3.5, 3.5);
        nextPos.y = THREE.MathUtils.clamp(nextPos.y, -2.2, 2.5);
        nextPos.z = THREE.MathUtils.clamp(nextPos.z, -1.0, 2.2);

        const rec = placedBlocks[draggingIndex];
        rec.group.position.set(nextPos.x, nextPos.y, Math.max(nextPos.z, rec.targetPos.z + 0.42));

        // Detect removal zone vs nearest valid interlocking slot
        const outsideStage = Math.abs(nextPos.x) > 2.45 || nextPos.y < -1.55;
        dragWillRemove = outsideStage;

        if (outsideStage) {
          dragTargetSlot = null;
          ghostMesh.visible = true;
          ghostMesh.position.set(nextPos.x, nextPos.y, nextPos.z - 0.12);
          ghostMat.color.set('#C65F68');
          ghostMat.emissive.set('#C65F68');
        } else {
          let bestIdx = draggingIndex;
          let bestDist = Infinity;
          for (let i = 0; i < placedBlocks.length; i++) {
            const slotPos = placedBlocks[i].targetPos;
            const d = Math.hypot(nextPos.x - slotPos.x, nextPos.y - slotPos.y);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          dragTargetSlot = bestIdx;
          ghostMesh.visible = true;
          ghostMesh.position.copy(placedBlocks[bestIdx].targetPos);
          ghostMat.color.set('#38BDF8');
          ghostMat.emissive.set('#38BDF8');
        }

        callbacks.onDragStatusChange?.({
          draggingIndex,
          targetSlotIndex: dragTargetSlot,
          willRemove: dragWillRemove,
        });
        markDirty(4);
      }
      return;
    }

    // Hover feedback when not dragging
    const hoverHit = findHitBlockIndex();
    if (hoverHit !== hoveredIndex) {
      hoveredIndex = hoverHit;
      renderer.domElement.style.cursor = hoverHit !== null ? 'grab' : 'default';
      markDirty(4);
    }
  };

  const finishDrag = (e?: PointerEvent) => {
    if (draggingIndex === null) return;
    const activeIdx = draggingIndex;
    const moved = didMoveDuringDrag;
    const targetIdx = dragTargetSlot;
    const shouldRemove = dragWillRemove;

    draggingIndex = null;
    didMoveDuringDrag = false;
    dragTargetSlot = null;
    dragWillRemove = false;
    ghostMesh.visible = false;
    controls.enabled = true;
    renderer.domElement.style.cursor = hoveredIndex !== null ? 'grab' : 'default';

    if (e) {
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    callbacks.onDragStatusChange?.({
      draggingIndex: null,
      targetSlotIndex: null,
      willRemove: false,
    });

    if (!moved) {
      soundEngine.play('click');
      const nextSelected = currentState.selectedIndex === activeIdx ? null : activeIdx;
      callbacks.onSelectIndex(nextSelected);
    } else if (shouldRemove) {
      soundEngine.play('remove');
      callbacks.onRemoveIndex(activeIdx);
    } else if (targetIdx !== null && targetIdx !== activeIdx) {
      soundEngine.play('snap');
      callbacks.onReorder(activeIdx, targetIdx);
    } else if (placedBlocks[activeIdx]) {
      soundEngine.play('snap');
      placedBlocks[activeIdx].snapPulse = 0.7;
    }
    markDirty(14);
  };

  const onControlsChange = () => {
    markDirty(6);
  };
  controls.addEventListener('change', onControlsChange);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', finishDrag);
  renderer.domElement.addEventListener('pointercancel', finishDrag);

  const onContextLost = (e: Event) => {
    e.preventDefault();
  };
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);

  const timer = new THREE.Timer();
  timer.connect(document);

  const afterDraw = (cb: () => void) => {
    if (disposed) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      timeoutId = window.setTimeout(cb, 26);
      return;
    }
    gl.flush();
    const poll = () => {
      if (disposed) {
        gl.deleteSync(sync);
        return;
      }
      const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        timeoutId = window.setTimeout(poll, 6);
      } else {
        gl.deleteSync(sync);
        timeoutId = window.setTimeout(cb, 26);
      }
    };
    timeoutId = window.setTimeout(poll, 6);
  };

  let needsLinksRefresh = false;

  const stepFrame = (now: number) => {
    timer.update(now);
    const delta = Math.min(Math.max(timer.getDelta(), 0.001), 0.05);
    const elapsed = timer.getElapsed();
    const reduced = currentState.reducedMotion;

    let animating = controls.update();
    if (draggingIndex !== null) animating = true;

    for (let i = 0; i < placedBlocks.length; i++) {
      const rec = placedBlocks[i];
      const isDragged = draggingIndex === i;
      const isSelected = currentState.selectedIndex === i;
      const isHovered = hoveredIndex === i && draggingIndex === null;

      if (!isDragged) {
        const dist = rec.group.position.distanceTo(rec.targetPos);
        if (dist > 0.004) {
          if (reduced) {
            rec.group.position.copy(rec.targetPos);
          } else {
            rec.group.position.x = THREE.MathUtils.damp(rec.group.position.x, rec.targetPos.x, 14, delta);
            rec.group.position.y = THREE.MathUtils.damp(rec.group.position.y, rec.targetPos.y, 14, delta);
            rec.group.position.z = THREE.MathUtils.damp(rec.group.position.z, rec.targetPos.z, 14, delta);
            animating = true;
            needsLinksRefresh = true;
          }
        } else if (dist > 0) {
          rec.group.position.copy(rec.targetPos);
          needsLinksRefresh = true;
        }
      } else {
        needsLinksRefresh = true;
      }

      if (rec.snapPulse > 0.01) {
        rec.snapPulse = reduced ? 0 : THREE.MathUtils.damp(rec.snapPulse, 0, 10, delta);
        animating = true;
      } else {
        rec.snapPulse = 0;
      }

      if (rec.errorShake > 0.01) {
        rec.errorShake = reduced ? 0 : THREE.MathUtils.damp(rec.errorShake, 0, 7, delta);
        animating = true;
      } else {
        rec.errorShake = 0;
      }

      const shakeX = rec.errorShake > 0 ? Math.sin(elapsed * 42 + i) * 0.08 * rec.errorShake : 0;
      const pulseScale = 1 + rec.snapPulse * 0.08 + (isSelected ? 0.04 : isHovered ? 0.02 : 0);
      rec.group.scale.setScalar(pulseScale);
      rec.group.rotation.y = THREE.MathUtils.damp(rec.group.rotation.y, rec.targetRot.y + shakeX, 12, delta);

      const outlineMat = rec.outlineMesh.material as THREE.MeshBasicMaterial;
      outlineMat.opacity = isDragged
        ? 0.42
        : isSelected
        ? 0.3
        : isHovered
        ? 0.16
        : 0;
    }

    if (needsLinksRefresh) {
      rebuildLinks();
      needsLinksRefresh = false;
    }

    if (currentState.executionStatus === 'success') {
      trimMat.color.set('#4ADE80');
      trimMat.emissive.set('#4ADE80');
      trimMat.emissiveIntensity = currentState.ambientGlow ? 1.0 : 0.45;
    } else if (currentState.executionStatus === 'error') {
      trimMat.color.set('#C65F68');
      trimMat.emissive.set('#C65F68');
      trimMat.emissiveIntensity = currentState.ambientGlow ? 0.8 : 0.35;
    } else {
      trimMat.color.set('#0076AD');
      trimMat.emissive.set('#0076AD');
      trimMat.emissiveIntensity = currentState.ambientGlow ? 0.55 : 0.22;
    }

    if (dirtyFrames > 0 || animating) {
      renderer.render(scene, camera);
      if (dirtyFrames > 0) dirtyFrames -= 1;
      return true;
    }
    return false;
  };

  const scheduleLoop = () => {
    if (disposed) return;
    frameId = requestAnimationFrame((now) => {
      if (disposed) return;
      const rendered = stepFrame(now);
      if (isSoftwareGl && rendered) {
        afterDraw(scheduleLoop);
      } else {
        scheduleLoop();
      }
    });
  };

  scheduleLoop();

  const handleResize = () => {
    if (!container || disposed) return;
    const w = container.clientWidth || 440;
    const h = container.clientHeight || 340;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    renderer.render(scene, camera);
    markDirty(4);
  };
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);
  } else {
    window.addEventListener('resize', handleResize);
  }

  const resetCamera = () => {
    soundEngine.play('reset');
    camera.position.copy(DEFAULT_CAM_POS);
    controls.target.copy(DEFAULT_CAM_TARGET);
    controls.update();
    markDirty(6);
  };

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    window.clearTimeout(timeoutId);
    resizeObserver?.disconnect();
    window.removeEventListener('resize', handleResize);
    controls.removeEventListener('change', onControlsChange);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('pointerup', finishDrag);
    renderer.domElement.removeEventListener('pointercancel', finishDrag);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    clearBlocks();
    clearLinks();
    sharedGeos.forEach((g) => g.dispose());
    sharedMats.forEach((m) => m.dispose());
    controls.dispose();
    timer.dispose();
    envTarget.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };

  return { updateState, resetCamera, dispose };
}
