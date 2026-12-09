import {
  Component,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { motion } from 'motion/react';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { useByteEmotionSafe } from '../../context/ByteEmotionContext';
import { createByteRobot } from '../../three/createByteRobot';
import { isSoftwareWebGL, isWebGLAvailable } from '../../three/webglProbe';
import { MAZE_LEVELS, WORLDS } from '../../data/worldsAndChallenges';
import { getLevelState } from '../../engine/adaptiveEngine';
import type {
  ByteEmotion,
  LevelState,
  MazeLevel,
  StudentState,
} from '../../types/game';

interface CodingMaze3DProps {
  studentState: StudentState;
  selectedLevelId: number;
  activeWorldId: number;
  reducedMotion: boolean;
  backgroundAnimations?: boolean;
  decorativeParticles?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onSelectLevel: (levelId: number) => void;
}

const isSoftwareGl = isSoftwareWebGL();

class MazeWebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

import { Accessible2DMaze } from './Accessible2DMaze';

function Maze2DFallback({
  studentState,
  selectedLevelId,
  reducedMotion,
  onSelectLevel,
}: {
  studentState: StudentState;
  selectedLevelId: number;
  reducedMotion: boolean;
  onSelectLevel: (id: number) => void;
}) {
  const currentLevel = MAZE_LEVELS.find((l) => l.id === selectedLevelId) ?? MAZE_LEVELS[0];
  return (
    <div className="min-h-screen w-full bg-[#171A20] pb-28 pt-20 overflow-y-auto">
      <Accessible2DMaze
        studentState={studentState}
        selectedLevelId={selectedLevelId}
        activeWorldId={currentLevel.worldId}
        reducedMotion={reducedMotion}
        onSelectLevel={onSelectLevel}
      />
    </div>
  );
}

/**
 * Color palette strictly matching CODEBREAKERS level semantics:
 * - Current / Recommended: GREEN (#22C55E)
 * - Completed: BLUE (#0076AD)
 * - Upcoming / Locked: DARK GRAY (#2A303B)
 */
function getNodePalette(levelState: LevelState) {
  switch (levelState) {
    case 'current':
    case 'recommended':
      return {
        rim: '#22C55E',
        emissive: '#16A34A',
        emissiveIntensity: 1.25,
        platform: '#1B2E26',
        topPad: '#14261E',
        ring: '#22C55E',
      };
    case 'completed':
      return {
        rim: '#0076AD',
        emissive: '#0076AD',
        emissiveIntensity: 0.9,
        platform: '#1B2938',
        topPad: '#14202D',
        ring: '#0076AD',
      };
    case 'unlocked':
      return {
        rim: '#4B5563',
        emissive: '#374151',
        emissiveIntensity: 0.2,
        platform: '#1F242D',
        topPad: '#171A20',
        ring: '#9CA3AF',
      };
    case 'locked':
    default:
      return {
        rim: '#2D333F',
        emissive: '#171A20',
        emissiveIntensity: 0.04,
        platform: '#1B1F26',
        topPad: '#15181E',
        ring: '#4B5563',
      };
  }
}

function createLevelBadgeTexture(
  levelId: number,
  levelState: LevelState,
  isSelected: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isRecommended =
      levelState === 'current' || levelState === 'recommended';
    const isCompleted = levelState === 'completed';

    const borderColor = isSelected
      ? '#FFFFFF'
      : isRecommended
      ? '#22C55E'
      : isCompleted
      ? '#0076AD'
      : 'rgba(156, 163, 175, 0.35)';

    const bgColor = isRecommended
      ? 'rgba(20, 44, 32, 0.96)'
      : isCompleted
      ? 'rgba(0, 82, 124, 0.92)'
      : 'rgba(23, 26, 32, 0.9)';

    const textColor =
      isRecommended || isCompleted || isSelected
        ? '#FFFFFF'
        : 'rgba(197, 200, 206, 0.65)';

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const x = 10;
    const y = 10;
    const w = canvas.width - 20;
    const h = canvas.height - 20;
    const r = 14;

    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = bgColor;
    ctx.fill();
    ctx.lineWidth = isSelected ? 5 : 4;
    ctx.strokeStyle = borderColor;
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'bold 28px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`L${levelId}`, canvas.width / 2, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createMazeSparkles(
  count: number,
  scale: [number, number, number],
  position: [number, number, number],
  pixelRatio: number
) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const opacities = new Float32Array(count);
  const noises = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const blue = new THREE.Color('#0076AD');

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * scale[0];
    positions[i * 3 + 1] = (Math.random() - 0.5) * scale[1];
    positions[i * 3 + 2] = (Math.random() - 0.5) * scale[2];
    sizes[i] = (0.6 + Math.random() * 0.7) * 1.8;
    speeds[i] = 0.25 * (0.7 + Math.random() * 0.6);
    opacities[i] = 0.45 * (0.65 + Math.random() * 0.35);
    noises[i * 3] = 0.5 + Math.random();
    noises[i * 3 + 1] = 0.5 + Math.random();
    noises[i * 3 + 2] = 0.5 + Math.random();
    colors[i * 3] = blue.r;
    colors[i * 3 + 1] = blue.g;
    colors[i * 3 + 2] = blue.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
  geo.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
  geo.setAttribute('noise', new THREE.BufferAttribute(noises, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      time: { value: 0 },
      pixelRatio: { value: pixelRatio },
    },
    vertexShader: `
      uniform float pixelRatio;
      uniform float time;
      attribute float size;
      attribute float speed;
      attribute float opacity;
      attribute vec3 noise;
      attribute vec3 color;
      varying vec3 vColor;
      varying float vOpacity;

      void main() {
        vec4 modelPosition = modelMatrix * vec4(position, 1.0);
        modelPosition.y += sin(time * speed + modelPosition.x * noise.x * 2.0) * 0.2;
        modelPosition.z += cos(time * speed + modelPosition.x * noise.y * 2.0) * 0.2;
        modelPosition.x += cos(time * speed + modelPosition.x * noise.z * 2.0) * 0.2;
        vec4 viewPosition = viewMatrix * modelPosition;
        gl_Position = projectionMatrix * viewPosition;
        gl_PointSize = size * 24.0 * pixelRatio * (1.0 / max(1.0, -viewPosition.z));
        vColor = color;
        vOpacity = opacity;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vOpacity;
      void main() {
        float dist = distance(gl_PointCoord, vec2(0.5));
        if (dist > 0.5) discard;
        float strength = smoothstep(0.5, 0.05, dist);
        gl_FragColor = vec4(vColor, strength * vOpacity);
      }
    `,
  });

  const points = new THREE.Points(geo, material);
  points.position.set(...position);
  return { points, material };
}

interface NodeHandles {
  level: MazeLevel;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  baseMat: THREE.MeshStandardMaterial;
  rimMat: THREE.MeshStandardMaterial;
  topPadMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  badgeSprite: THREE.Sprite;
  badgeMat: THREE.SpriteMaterial;
  badgeKey: string;
}

interface SegmentHandle {
  fromId: number;
  toId: number;
  mat: THREE.MeshStandardMaterial;
}

export default function CodingMaze3D({
  studentState,
  selectedLevelId,
  activeWorldId,
  reducedMotion,
  backgroundAnimations = true,
  decorativeParticles = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  onSelectLevel,
}: CodingMaze3DProps) {
  const [contextLost, setContextLost] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const byteEmotionCtx = useByteEmotionSafe();

  const studentStateRef = useRef(studentState);
  const selectedLevelIdRef = useRef(selectedLevelId);
  const activeWorldIdRef = useRef(activeWorldId);
  const reducedMotionRef = useRef(reducedMotion);
  const backgroundAnimationsRef = useRef(backgroundAnimations);
  const decorativeParticlesRef = useRef(decorativeParticles);
  const ambientGlowRef = useRef(ambientGlow);
  const nonEssentialMotionRef = useRef(nonEssentialMotion);
  const onSelectLevelRef = useRef(onSelectLevel);
  const byteEmotionRef = useRef<ByteEmotion>(
    byteEmotionCtx?.emotion ?? 'IDLE'
  );

  studentStateRef.current = studentState;
  selectedLevelIdRef.current = selectedLevelId;
  activeWorldIdRef.current = activeWorldId;
  reducedMotionRef.current = reducedMotion;
  backgroundAnimationsRef.current = backgroundAnimations && !reducedMotion;
  decorativeParticlesRef.current = decorativeParticles && !reducedMotion;
  ambientGlowRef.current = ambientGlow;
  nonEssentialMotionRef.current = nonEssentialMotion && !reducedMotion;
  onSelectLevelRef.current = onSelectLevel;
  byteEmotionRef.current = byteEmotionCtx?.emotion ?? 'IDLE';

  const syncSceneVisualsRef = useRef<(() => void) | null>(null);

  const webglAvailable = useMemo(() => isWebGLAvailable(), []);

  useEffect(() => {
    syncSceneVisualsRef.current?.();
  }, [
    studentState,
    selectedLevelId,
    activeWorldId,
    reducedMotion,
    backgroundAnimations,
    decorativeParticles,
    ambientGlow,
    nonEssentialMotion,
  ]);

  useEffect(() => {
    if (!webglAvailable || contextLost) return;
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let timeoutId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let hoveredLevelId: number | null = null;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const pixelRatio = isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 1.75);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#171A20');
    scene.fog = new THREE.FogExp2('#171A20', 0.036);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 120);
    camera.position.set(-9, 4.5, 9);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Lighting
    scene.add(new THREE.HemisphereLight('#C5C8CE', '#171A20', 0.72));
    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.25);
    keyLight.position.set(10, 14, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#0076AD', 1.45);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    // Maze Ground Reference Grid
    const gridHelper = new THREE.GridHelper(90, 50, '#0076AD', '#222834');
    gridHelper.position.set(6, -2.5, -1);
    scene.add(gridHelper);

    // Floating Ambient Tiles
    const tileCount = 48;
    const tiles = Array.from({ length: tileCount }, (_, i) => ({
      x: -13 + (i / tileCount) * 43 + ((i % 3) - 1) * 0.9,
      y: -1.8 + (i % 5) * 0.55,
      z: ((i % 7) - 3) * 2.1,
      scale: 0.25 + (i % 4) * 0.12,
      phase: i * 0.6,
    }));
    const ambientTilesMat = new THREE.MeshStandardMaterial({
      color: '#1D2129',
      emissive: '#0076AD',
      emissiveIntensity: 0.22,
      roughness: 0.35,
      metalness: 0.8,
    });
    const ambientTilesMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      ambientTilesMat,
      tileCount
    );
    ambientTilesMesh.frustumCulled = false;
    const dummy = new THREE.Object3D();
    tiles.forEach((t, i) => {
      dummy.position.set(t.x, t.y, t.z);
      dummy.scale.set(t.scale, 0.08, t.scale);
      dummy.rotation.set(0, t.phase * 0.2, 0);
      dummy.updateMatrix();
      ambientTilesMesh.setMatrixAt(i, dummy.matrix);
    });
    ambientTilesMesh.instanceMatrix.needsUpdate = true;
    ambientTilesMesh.computeBoundingSphere();
    scene.add(ambientTilesMesh);

    // World Landmarks (Worlds 1-4)
    const w1PillarGroup = new THREE.Group();
    w1PillarGroup.position.set(-7.0, 0.2, 1.0);
    const w1Pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 3.2, 0.35),
      new THREE.MeshStandardMaterial({
        color: '#1D2129',
        metalness: 0.8,
        roughness: 0.3,
      })
    );
    w1Pillar.position.set(-3.2, 0.6, -2.2);
    const w1CapMat = new THREE.MeshStandardMaterial({
      color: '#0076AD',
      emissive: '#0076AD',
      emissiveIntensity: 0.4,
    });
    const w1Cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.12, 0.45),
      w1CapMat
    );
    w1Cap.position.set(-3.2, 2.25, -2.2);
    w1PillarGroup.add(w1Pillar, w1Cap);
    scene.add(w1PillarGroup);

    const w2GateGroup = new THREE.Group();
    w2GateGroup.position.set(2.2, 1.8, -2.8);
    const w2PillarMat = new THREE.MeshStandardMaterial({
      color: '#1D2129',
      metalness: 0.85,
      roughness: 0.25,
    });
    const w2Left = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.8, 0.24),
      w2PillarMat
    );
    w2Left.position.set(-1.4, 1.4, 0);
    const w2Right = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 2.8, 0.24),
      w2PillarMat
    );
    w2Right.position.set(1.4, 1.4, 0);
    const w2BeamMat = new THREE.MeshStandardMaterial({
      color: '#0076AD',
      emissive: '#0076AD',
      emissiveIntensity: 0.45,
    });
    const w2Beam = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.18, 0.26),
      w2BeamMat
    );
    w2Beam.position.set(0, 2.8, 0);
    w2GateGroup.add(w2Left, w2Right, w2Beam);
    scene.add(w2GateGroup);

    const w3LoopGroup = new THREE.Group();
    w3LoopGroup.position.set(10.8, 2.2, 1.2);
    const w3OuterMat = new THREE.MeshStandardMaterial({
      color: '#0076AD',
      emissive: '#0076AD',
      emissiveIntensity: 0.4,
      metalness: 0.8,
      roughness: 0.25,
    });
    const w3OuterRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.9, 0.04, 14, 96),
      w3OuterMat
    );
    w3OuterRing.rotation.set(0.4, 0.2, 0);
    const w3InnerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.9, 0.025, 12, 80),
      new THREE.MeshStandardMaterial({
        color: '#C5C8CE',
        metalness: 0.9,
        roughness: 0.3,
        transparent: true,
        opacity: 0.55,
      })
    );
    w3InnerRing.rotation.set(-0.35, 0.5, 0.2);
    w3LoopGroup.add(w3OuterRing, w3InnerRing);
    scene.add(w3LoopGroup);

    const w4LabGroup = new THREE.Group();
    w4LabGroup.position.set(19.5, 2.8, -2.6);
    const w4CoreMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#0076AD',
      emissiveIntensity: 0.5,
      wireframe: true,
    });
    const w4Core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 0),
      w4CoreMat
    );
    w4Core.position.set(0, 4.6, 0);
    const w4Pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.28, 4.8, 6),
      new THREE.MeshStandardMaterial({
        color: '#1D2129',
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    w4Pedestal.position.set(0, 1.2, -2.5);
    w4LabGroup.add(w4Core, w4Pedestal);
    scene.add(w4LabGroup);

    // Glowing Path Connectors
    const segmentHandles: SegmentHandle[] = [];
    const upVec = new THREE.Vector3(0, 1, 0);
    MAZE_LEVELS.slice(0, -1).forEach((fromLevel, idx) => {
      const toLevel = MAZE_LEVELS[idx + 1];
      const start = new THREE.Vector3(...fromLevel.position);
      const end = new THREE.Vector3(...toLevel.position);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const distance = start.distanceTo(end);
      const dir = end.clone().sub(start).normalize();
      const quat = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
      const length = Math.max(0.2, distance - 1.15);

      const mat = new THREE.MeshStandardMaterial({
        color: '#252B36',
        emissive: '#171A20',
        emissiveIntensity: 0.05,
        roughness: 0.3,
        metalness: 0.7,
      });
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, length, 8),
        mat
      );
      cyl.position.copy(mid);
      cyl.quaternion.copy(quat);
      scene.add(cyl);

      segmentHandles.push({ fromId: fromLevel.id, toId: toLevel.id, mat });
    });

    // Shared geometries for platform nodes (no diamond beacons!)
    const baseBoxGeo = new THREE.BoxGeometry(1.42, 0.22, 1.42);
    const rimBoxGeo = new THREE.BoxGeometry(1.48, 0.055, 1.48);
    const topPadGeo = new THREE.BoxGeometry(1.22, 0.035, 1.22);
    const haloRingGeo = new THREE.RingGeometry(0.84, 0.96, 36);

    const hitTargets: THREE.Mesh[] = [];
    const nodeHandles: NodeHandles[] = MAZE_LEVELS.map((level) => {
      const group = new THREE.Group();
      group.position.set(...level.position);

      const baseMat = new THREE.MeshStandardMaterial({
        color: '#1B1F26',
        roughness: 0.35,
        metalness: 0.72,
      });
      const hitMesh = new THREE.Mesh(baseBoxGeo, baseMat);
      hitMesh.userData.levelId = level.id;
      hitTargets.push(hitMesh);

      const rimMat = new THREE.MeshStandardMaterial({
        color: '#2D333F',
        emissive: '#171A20',
        emissiveIntensity: 0.05,
        roughness: 0.25,
        metalness: 0.8,
      });
      const rimMesh = new THREE.Mesh(rimBoxGeo, rimMat);
      rimMesh.position.set(0, 0.125, 0);

      const topPadMat = new THREE.MeshStandardMaterial({
        color: '#15181E',
        roughness: 0.55,
        metalness: 0.4,
      });
      const topPadMesh = new THREE.Mesh(topPadGeo, topPadMat);
      topPadMesh.position.set(0, 0.15, 0);

      const ringMat = new THREE.MeshStandardMaterial({
        color: '#22C55E',
        emissive: '#22C55E',
        emissiveIntensity: 1.35,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(haloRingGeo, ringMat);
      ringMesh.position.set(0, 0.19, 0);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.visible = false;

      const initTex = createLevelBadgeTexture(level.id, 'locked', false);
      const badgeMat = new THREE.SpriteMaterial({
        map: initTex,
        transparent: true,
        depthWrite: false,
      });
      const badgeSprite = new THREE.Sprite(badgeMat);
      badgeSprite.position.set(0, 0.72, 0);
      badgeSprite.scale.set(0.86, 0.39, 1);

      group.add(hitMesh, rimMesh, topPadMesh, ringMesh, badgeSprite);
      scene.add(group);

      return {
        level,
        group,
        hitMesh,
        baseMat,
        rimMat,
        topPadMat,
        ringMesh,
        ringMat,
        badgeSprite,
        badgeMat,
        badgeKey: 'locked-false',
      };
    });

    // Genuine 3D Byte Robot moving between maze levels (never added to hitTargets -> never blocks clicks)
    const byteRobot = createByteRobot();
    byteRobot.group.scale.setScalar(0.86);
    const initialByteLevel =
      MAZE_LEVELS.find((l) => l.id === selectedLevelIdRef.current) ??
      MAZE_LEVELS.find((l) => l.id === studentStateRef.current.currentLevelId) ??
      MAZE_LEVELS[0];
    const byteWorldPos = new THREE.Vector3(...initialByteLevel.position);
    const byteTargetVec = new THREE.Vector3(...initialByteLevel.position);
    byteRobot.group.position.set(
      byteWorldPos.x,
      byteWorldPos.y + 0.165,
      byteWorldPos.z
    );
    scene.add(byteRobot.group);

    // Ambient Sparkles
    const sparkles = createMazeSparkles(
      isSoftwareGl ? 30 : 80,
      [48, 10, 14],
      [8, 2.2, -1],
      pixelRatio
    );
    scene.add(sparkles.points);

    const syncSceneVisuals = () => {
      const st = studentStateRef.current;
      const selId = selectedLevelIdRef.current;
      const worldId = activeWorldIdRef.current;
      const glowOn = ambientGlowRef.current;

      sparkles.points.visible = decorativeParticlesRef.current;
      ambientTilesMat.emissiveIntensity = glowOn ? 0.22 : 0.03;

      const glowScale = glowOn ? 1 : 0.25;
      w1CapMat.emissiveIntensity = (worldId === 1 ? 1.2 : 0.4) * glowScale;
      w2BeamMat.emissiveIntensity = (worldId === 2 ? 1.25 : 0.45) * glowScale;
      w3OuterMat.emissiveIntensity = (worldId === 3 ? 1.2 : 0.4) * glowScale;
      w4CoreMat.emissiveIntensity = (worldId === 4 ? 1.3 : 0.5) * glowScale;

      segmentHandles.forEach((seg) => {
        const completedPath =
          st.completedLevelIds.includes(seg.fromId) &&
          (st.completedLevelIds.includes(seg.toId) ||
            st.unlockedLevelIds.includes(seg.toId));
        const unlocked =
          st.unlockedLevelIds.includes(seg.toId) ||
          st.completedLevelIds.includes(seg.fromId);
        if (completedPath) {
          seg.mat.color.set('#0076AD');
          seg.mat.emissive.set('#0076AD');
          seg.mat.emissiveIntensity = 1.1;
        } else if (unlocked) {
          seg.mat.color.set('#22C55E');
          seg.mat.emissive.set('#16A34A');
          seg.mat.emissiveIntensity = 0.8;
        } else {
          seg.mat.color.set('#252B36');
          seg.mat.emissive.set('#171A20');
          seg.mat.emissiveIntensity = 0.04;
        }
      });

      nodeHandles.forEach((node) => {
        const lvlState = getLevelState(node.level.id, st);
        const isSelected = node.level.id === selId;
        const isRecommended =
          lvlState === 'current' || lvlState === 'recommended';
        const isHovered = hoveredLevelId === node.level.id;
        const palette = getNodePalette(lvlState);

        // Preserve each node's true underlying state color (GREEN recommended, BLUE completed, DARK GRAY upcoming)
        node.baseMat.color.set(palette.platform);
        node.topPadMat.color.set(palette.topPad);
        node.rimMat.color.set(palette.rim);
        node.rimMat.emissive.set(palette.emissive);
        node.rimMat.emissiveIntensity = isSelected
          ? palette.emissiveIntensity + 0.45
          : isHovered
          ? palette.emissiveIntensity + 0.25
          : palette.emissiveIntensity;

        // Ring highlights Recommended (GREEN) and currently Selected node (crisp WHITE when previewing non-recommended)
        const showRing = isRecommended || isSelected;
        node.ringMesh.visible = showRing;
        if (showRing) {
          const ringColor = isRecommended
            ? '#22C55E'
            : isSelected
            ? '#FFFFFF'
            : palette.ring;
          node.ringMat.color.set(ringColor);
          node.ringMat.emissive.set(ringColor);
          node.ringMat.emissiveIntensity =
            isRecommended && isSelected ? 1.85 : isRecommended ? 1.35 : 1.15;
        }

        const scaleBoost = isSelected ? 1.09 : isHovered ? 1.04 : 1;
        node.group.scale.setScalar(scaleBoost);

        const nextBadgeKey = `${lvlState}-${isSelected}`;
        if (node.badgeKey !== nextBadgeKey) {
          node.badgeKey = nextBadgeKey;
          const oldMap = node.badgeMat.map;
          const nextMap = createLevelBadgeTexture(
            node.level.id,
            lvlState,
            isSelected
          );
          node.badgeMat.map = nextMap;
          node.badgeMat.needsUpdate = true;
          oldMap?.dispose();
        }
      });
    };

    syncSceneVisuals();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Camera Focus & Pointer Raycasting
    const initialTarget =
      MAZE_LEVELS.find((l) => l.id === selectedLevelIdRef.current) ??
      MAZE_LEVELS[0];
    const currentLookAt = new THREE.Vector3(
      initialTarget.position[0],
      initialTarget.position[1],
      initialTarget.position[2]
    );
    const lookAtTargetVec = new THREE.Vector3();
    const pointerOffset = { x: 0, y: 0 };
    const pointerNdc = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();

    const timer = new THREE.Timer();
    timer.connect(document);

    const updateRayHover = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      const hitId =
        hits.length > 0 ? (hits[0].object.userData.levelId as number) : null;

      if (hitId !== hoveredLevelId) {
        hoveredLevelId = hitId;
        document.body.style.cursor = hitId !== null ? 'pointer' : 'auto';
        syncSceneVisuals();
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!reducedMotionRef.current && nonEssentialMotionRef.current) {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = (e.clientY / window.innerHeight) * 2 - 1;
        pointerOffset.x = nx * 0.55;
        pointerOffset.y = -ny * 0.28;
      } else {
        pointerOffset.x = 0;
        pointerOffset.y = 0;
      }
      if (e.target === renderer.domElement) {
        updateRayHover(e.clientX, e.clientY);
      } else if (hoveredLevelId !== null) {
        hoveredLevelId = null;
        document.body.style.cursor = 'auto';
        syncSceneVisuals();
      }
    };

    const onCanvasClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const lvlId = hits[0].object.userData.levelId as number | undefined;
        if (lvlId !== undefined) {
          onSelectLevelRef.current(lvlId);
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('click', onCanvasClick);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      if (!sync) {
        timeoutId = window.setTimeout(cb, 80);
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
          timeoutId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          timeoutId = window.setTimeout(cb, 80);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    };

    const stepScene = (now: number) => {
      timer.update(now);
      const dt = reducedMotionRef.current ? 1 : Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();

      const selId = selectedLevelIdRef.current;
      const targetLevel =
        MAZE_LEVELS.find((l) => l.id === selId) ?? MAZE_LEVELS[0];
      const [tx, ty, tz] = targetLevel.position;

      const usePointer = !reducedMotionRef.current && nonEssentialMotionRef.current;
      const desiredCamX =
        tx + 0.6 + (usePointer ? pointerOffset.x : 0);
      const desiredCamY =
        ty + 4.4 + (usePointer ? pointerOffset.y : 0);
      const desiredCamZ = tz + 7.8;

      if (reducedMotionRef.current) {
        camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
        currentLookAt.set(tx, ty + 0.45, tz);
      } else {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamX,
          3.8,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamY,
          3.8,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamZ,
          3.8,
          dt
        );

        lookAtTargetVec.set(tx, ty + 0.45, tz);
        currentLookAt.lerp(lookAtTargetVec, 1 - Math.exp(-4.5 * dt));
      }
      camera.lookAt(currentLookAt);

      // Move 3D Byte smoothly to whichever level is selected (defaults to adaptive currentLevelId)
      byteTargetVec.set(tx, ty, tz);
      const distToTarget = byteWorldPos.distanceTo(byteTargetVec);
      if (reducedMotionRef.current) {
        byteWorldPos.copy(byteTargetVec);
        byteRobot.group.rotation.y = 0;
      } else {
        byteWorldPos.lerp(byteTargetVec, 1 - Math.exp(-6.2 * dt));
        // Gentle vertical hop arc while gliding between platforms
        const travelArc = nonEssentialMotionRef.current
          ? Math.min(0.45, distToTarget * 0.22)
          : 0;
        byteRobot.group.position.set(
          byteWorldPos.x,
          byteWorldPos.y + 0.165 + travelArc,
          byteWorldPos.z
        );
        // Face movement direction slightly when traveling, then return to face the camera
        const dx = byteTargetVec.x - byteWorldPos.x;
        const dz = byteTargetVec.z - byteWorldPos.z;
        const desiredYaw =
          distToTarget > 0.12
            ? Math.atan2(dx, dz) * 0.55
            : nonEssentialMotionRef.current
            ? Math.sin(elapsed * 0.9) * 0.08
            : 0;
        byteRobot.group.rotation.y = THREE.MathUtils.damp(
          byteRobot.group.rotation.y,
          desiredYaw,
          7,
          dt
        );
      }
      if (reducedMotionRef.current) {
        byteRobot.group.position.set(
          byteWorldPos.x,
          byteWorldPos.y + 0.165,
          byteWorldPos.z
        );
      }

      byteRobot.update(
        dt,
        elapsed,
        byteEmotionRef.current,
        reducedMotionRef.current || !nonEssentialMotionRef.current,
        usePointer ? pointerOffset : { x: 0, y: 0 }
      );

      // Elevate level badge cleanly above Byte on the selected platform, low on others
      nodeHandles.forEach((node) => {
        const hasByte = node.level.id === selId;
        const targetBadgeY = hasByte ? 1.88 : 0.72;
        if (reducedMotionRef.current) {
          node.badgeSprite.position.y = targetBadgeY;
        } else {
          node.badgeSprite.position.y = THREE.MathUtils.damp(
            node.badgeSprite.position.y,
            targetBadgeY,
            8,
            dt
          );
          if (node.ringMesh.visible && backgroundAnimationsRef.current) {
            node.ringMesh.rotation.z = elapsed * 0.9;
          }
        }
      });

      if (!reducedMotionRef.current && backgroundAnimationsRef.current) {
        w3LoopGroup.rotation.z += dt * 0.22;
        w3LoopGroup.rotation.y += dt * 0.14;
        w4Core.rotation.y += dt * 0.35;
        w4Core.position.y = 4.6 + Math.sin(elapsed * 1.4) * 0.18;

        for (let i = 0; i < tileCount; i++) {
          const t = tiles[i];
          dummy.position.set(
            t.x,
            t.y + Math.sin(elapsed * 0.75 + t.phase) * 0.22,
            t.z
          );
          dummy.scale.set(t.scale, 0.08, t.scale);
          dummy.rotation.set(0, t.phase * 0.2 + elapsed * 0.08, 0);
          dummy.updateMatrix();
          ambientTilesMesh.setMatrixAt(i, dummy.matrix);
        }
        ambientTilesMesh.instanceMatrix.needsUpdate = true;
      }

      if (!reducedMotionRef.current && decorativeParticlesRef.current) {
        sparkles.material.uniforms.time.value = elapsed;
      }

      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        renderDirty = false;
        stepScene(now);
        const done = () => {
          renderBusy = false;
          if (!disposed && !reducedMotionRef.current) {
            requestRender();
          } else if (!disposed && renderDirty) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    syncSceneVisualsRef.current = () => {
      if (disposed) return;
      syncSceneVisuals();
      if (reducedMotionRef.current) {
        requestRender();
      } else if (!renderBusy) {
        requestRender();
      }
    };

    const onResize = () => {
      if (disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', onResize, { passive: true });

    requestRender();

    return () => {
      disposed = true;
      syncSceneVisualsRef.current = null;
      document.body.style.cursor = 'auto';
      cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onCanvasClick);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      timer.dispose();
      byteRobot.dispose();

      nodeHandles.forEach((node) => {
        node.badgeMat.map?.dispose();
        node.badgeMat.dispose();
        node.baseMat.dispose();
        node.rimMat.dispose();
        node.topPadMat.dispose();
        node.ringMat.dispose();
      });

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material)
            ? mesh.material
            : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });

      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [webglAvailable, contextLost]);

  if (!webglAvailable || contextLost) {
    return (
      <Maze2DFallback
        studentState={studentState}
        selectedLevelId={selectedLevelId}
        reducedMotion={reducedMotion}
        onSelectLevel={onSelectLevel}
      />
    );
  }

  return (
    <MazeWebGLErrorBoundary
      fallback={
        <Maze2DFallback
          studentState={studentState}
          selectedLevelId={selectedLevelId}
          reducedMotion={reducedMotion}
          onSelectLevel={onSelectLevel}
        />
      }
    >
      <div className="fixed inset-0 z-0 bg-[#171A20]">
        <div ref={mountRef} className="h-full w-full" />
      </div>
    </MazeWebGLErrorBoundary>
  );
}
