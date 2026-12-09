import {
  Component,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { isSoftwareWebGL, isWebGLAvailable } from '../../three/webglProbe';

interface CyberGridSceneProps {
  reducedMotion: boolean;
  intensity?: 'launch' | 'menu' | 'subscreen';
  backgroundAnimations?: boolean;
  decorativeParticles?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
}

const isSoftwareGl = isSoftwareWebGL();

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StaticBackdropFallback() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(0, 118, 173, 0.16) 0%, rgba(23, 26, 32, 0.96) 58%, #171A20 100%)',
      }}
    />
  );
}

function createSparklesLayer(
  count: number,
  scale: [number, number, number],
  position: [number, number, number],
  size: number,
  speed: number,
  opacity: number,
  colorHex: string,
  pixelRatio: number
) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const opacities = new Float32Array(count);
  const noises = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const baseColor = new THREE.Color(colorHex);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * scale[0];
    positions[i * 3 + 1] = (Math.random() - 0.5) * scale[1];
    positions[i * 3 + 2] = (Math.random() - 0.5) * scale[2];
    sizes[i] = (0.55 + Math.random() * 0.75) * size;
    speeds[i] = speed * (0.7 + Math.random() * 0.6);
    opacities[i] = opacity * (0.65 + Math.random() * 0.35);
    noises[i * 3] = 0.5 + Math.random();
    noises[i * 3 + 1] = 0.5 + Math.random();
    noises[i * 3 + 2] = 0.5 + Math.random();
    colors[i * 3] = baseColor.r;
    colors[i * 3 + 1] = baseColor.g;
    colors[i * 3 + 2] = baseColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('opacity', new THREE.BufferAttribute(opacities, 1));
  geometry.setAttribute('noise', new THREE.BufferAttribute(noises, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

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
        modelPosition.y += sin(time * speed + modelPosition.x * noise.x * 2.0) * 0.18;
        modelPosition.z += cos(time * speed + modelPosition.x * noise.y * 2.0) * 0.18;
        modelPosition.x += cos(time * speed + modelPosition.x * noise.z * 2.0) * 0.18;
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

  const points = new THREE.Points(geometry, material);
  points.position.set(...position);
  return { points, material };
}

function getTargetZDepth(intensity: 'launch' | 'menu' | 'subscreen'): number {
  return intensity === 'launch' ? -5.5 : intensity === 'menu' ? -6.8 : -7.6;
}

export default function CyberGridScene({
  reducedMotion,
  intensity = 'menu',
  backgroundAnimations = true,
  decorativeParticles = true,
  ambientGlow = true,
  nonEssentialMotion = true,
}: CyberGridSceneProps) {
  const [contextLost, setContextLost] = useState(false);
  const mountRef = useRef<HTMLDivElement>(null);
  const reducedMotionRef = useRef(reducedMotion);
  const intensityRef = useRef(intensity);
  const backgroundAnimationsRef = useRef(backgroundAnimations);
  const decorativeParticlesRef = useRef(decorativeParticles);
  const ambientGlowRef = useRef(ambientGlow);
  const nonEssentialMotionRef = useRef(nonEssentialMotion);
  const triggerRenderRef = useRef<(() => void) | null>(null);

  reducedMotionRef.current = reducedMotion;
  intensityRef.current = intensity;
  backgroundAnimationsRef.current = backgroundAnimations && !reducedMotion;
  decorativeParticlesRef.current = decorativeParticles && !reducedMotion;
  ambientGlowRef.current = ambientGlow;
  nonEssentialMotionRef.current = nonEssentialMotion && !reducedMotion;

  const webglAvailable = useMemo(() => isWebGLAvailable(), []);

  useEffect(() => {
    triggerRenderRef.current?.();
  }, [
    reducedMotion,
    intensity,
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

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#171A20');
    scene.fog = new THREE.FogExp2('#171A20', 0.065);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(0, 0.35, 5.5);
    camera.lookAt(0, 0, -5);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#C5C8CE', '#171A20', 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.15);
    keyLight.position.set(6, 8, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#0076AD', 1.4);
    rimLight.position.set(-6, 3, -4);
    scene.add(rimLight);

    // Architectural Floor Grid
    const floorGroup = new THREE.Group();
    floorGroup.position.set(0, -3.2, 0);
    const gridHelper = new THREE.GridHelper(56, 36, '#0076AD', '#28303D');
    const gridMats = Array.isArray(gridHelper.material)
      ? gridHelper.material
      : [gridHelper.material];
    gridMats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.22;
      m.depthWrite = false;
    });
    floorGroup.add(gridHelper);

    const floorPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      new THREE.MeshStandardMaterial({
        color: '#171A20',
        roughness: 0.85,
        metalness: 0.2,
      })
    );
    floorPlane.rotation.x = -Math.PI / 2;
    floorPlane.position.y = -0.02;
    floorGroup.add(floorPlane);
    scene.add(floorGroup);

    // Orbital Telemetry Rig
    const rigGroup = new THREE.Group();
    rigGroup.position.set(0, 0.2, getTargetZDepth(intensityRef.current));

    const outerRingMat = new THREE.MeshStandardMaterial({
      color: '#0076AD',
      emissive: '#0076AD',
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.85,
    });
    const outerRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.4, 0.022, 16, 120),
      outerRingMat
    );
    outerRing.rotation.set(0.35, 0.1, 0);
    rigGroup.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.014, 14, 96),
      new THREE.MeshStandardMaterial({
        color: '#C5C8CE',
        roughness: 0.35,
        metalness: 0.9,
        transparent: true,
        opacity: 0.48,
      })
    );
    innerRing.rotation.set(-0.25, -0.2, 0);
    rigGroup.add(innerRing);

    const nodeRingGroup = new THREE.Group();
    nodeRingGroup.rotation.set(0.35, 0.1, 0);
    const beaconGeo = new THREE.OctahedronGeometry(0.075, 0);
    const whiteBeaconMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: '#C5C8CE',
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    });
    const blueBeaconMat = new THREE.MeshStandardMaterial({
      color: '#0076AD',
      emissive: '#0076AD',
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    });
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const beacon = new THREE.Mesh(
        beaconGeo,
        i % 2 === 0 ? whiteBeaconMat : blueBeaconMat
      );
      beacon.position.set(Math.cos(angle) * 4.4, Math.sin(angle) * 4.4, 0);
      nodeRingGroup.add(beacon);
    }
    rigGroup.add(nodeRingGroup);
    scene.add(rigGroup);

    // Instanced Floating Data Nodes
    const nodeCount = 42;
    const nodes = Array.from({ length: nodeCount }, (_, i) => {
      const angle = (i / nodeCount) * Math.PI * 2 + (i % 3) * 0.4;
      const radius = 5.2 + (i % 7) * 1.45;
      return {
        x: Math.cos(angle) * radius,
        z: -4 - (i % 6) * 2.2,
        y: ((i % 9) - 4) * 0.78,
        scale: 0.06 + (i % 4) * 0.025,
        speed: 0.25 + (i % 5) * 0.1,
        phase: i * 0.73,
      };
    });

    const instancedMat = new THREE.MeshStandardMaterial({
      roughness: 0.25,
      metalness: 0.8,
      emissive: '#0076AD',
      emissiveIntensity: 0.35,
    });
    const instancedMesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1, 0),
      instancedMat,
      nodeCount
    );
    instancedMesh.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const blue = new THREE.Color('#0076AD');
    const silver = new THREE.Color('#C5C8CE');
    nodes.forEach((n, i) => {
      dummy.position.set(n.x, n.y, n.z);
      dummy.scale.setScalar(n.scale);
      dummy.rotation.set(n.phase, n.phase * 0.5, 0);
      dummy.updateMatrix();
      instancedMesh.setMatrixAt(i, dummy.matrix);
      instancedMesh.setColorAt(i, i % 3 === 0 ? silver : blue);
    });
    instancedMesh.instanceMatrix.needsUpdate = true;
    if (instancedMesh.instanceColor) instancedMesh.instanceColor.needsUpdate = true;
    instancedMesh.computeBoundingSphere();
    scene.add(instancedMesh);

    // Ambient Sparkles
    const blueSparkles = createSparklesLayer(
      isSoftwareGl ? 28 : 55,
      [18, 9, 10],
      [0, 0.5, -4.5],
      1.6,
      0.25,
      0.45,
      '#0076AD',
      pixelRatio
    );
    const silverSparkles = createSparklesLayer(
      isSoftwareGl ? 16 : 30,
      [16, 8, 8],
      [0, 0.8, -5.5],
      1.1,
      0.18,
      0.35,
      '#C5C8CE',
      pixelRatio
    );
    scene.add(blueSparkles.points);
    scene.add(silverSparkles.points);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // THREE.Timer (modern Three.js r183+ replacement for deprecated THREE.Clock)
    const timer = new THREE.Timer();
    timer.connect(document);

    const pointerTarget = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotionRef.current || !nonEssentialMotionRef.current) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      pointerTarget.x = nx * 0.45;
      pointerTarget.y = -ny * 0.28;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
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

    const shouldLoopContinuously = () =>
      !reducedMotionRef.current &&
      (backgroundAnimationsRef.current ||
        decorativeParticlesRef.current ||
        nonEssentialMotionRef.current);

    const stepScene = (now: number) => {
      timer.update(now);
      const dt = Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();

      const glowOn = ambientGlowRef.current;
      const bgAnimOn = backgroundAnimationsRef.current;
      const particlesOn = decorativeParticlesRef.current;
      const motionOn = nonEssentialMotionRef.current;

      blueSparkles.points.visible = particlesOn;
      silverSparkles.points.visible = particlesOn;

      outerRingMat.emissiveIntensity = glowOn ? 0.75 : 0.08;
      whiteBeaconMat.emissiveIntensity = glowOn ? 0.9 : 0.1;
      blueBeaconMat.emissiveIntensity = glowOn ? 0.9 : 0.1;
      instancedMat.emissiveIntensity = glowOn ? 0.35 : 0.05;
      rimLight.intensity = glowOn ? 1.4 : 0.45;

      const targetZ = getTargetZDepth(intensityRef.current);
      if (reducedMotionRef.current || !bgAnimOn) {
        rigGroup.position.z = targetZ;
      } else {
        rigGroup.position.z = THREE.MathUtils.damp(
          rigGroup.position.z,
          targetZ,
          4,
          dt
        );

        outerRing.rotation.z += dt * 0.09;
        outerRing.rotation.x = 0.35 + Math.sin(elapsed * 0.25) * 0.06;

        innerRing.rotation.z -= dt * 0.14;
        innerRing.rotation.y = -0.25 + Math.cos(elapsed * 0.3) * 0.08;

        nodeRingGroup.rotation.z += dt * 0.05;

        for (let i = 0; i < nodeCount; i++) {
          const n = nodes[i];
          dummy.position.set(
            n.x,
            n.y + Math.sin(elapsed * n.speed + n.phase) * 0.28,
            n.z
          );
          dummy.rotation.set(elapsed * 0.25 + n.phase, elapsed * 0.35 + n.phase, 0);
          dummy.scale.setScalar(n.scale);
          dummy.updateMatrix();
          instancedMesh.setMatrixAt(i, dummy.matrix);
        }
        instancedMesh.instanceMatrix.needsUpdate = true;
      }

      if (particlesOn && !reducedMotionRef.current) {
        blueSparkles.material.uniforms.time.value = elapsed;
        silverSparkles.material.uniforms.time.value = elapsed;
      }

      if (reducedMotionRef.current || !motionOn) {
        camera.position.set(0, 0.35, 5.5);
        camera.lookAt(0, 0, -5);
      } else {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          pointerTarget.x,
          3.5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          0.35 + pointerTarget.y,
          3.5,
          dt
        );
        camera.lookAt(0, 0, -5);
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
          if (!disposed && shouldLoopContinuously()) {
            tick();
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

    const tick = () => {
      if (disposed || !shouldLoopContinuously()) return;
      requestRender();
    };

    triggerRenderRef.current = () => {
      if (disposed) return;
      if (!shouldLoopContinuously() || !renderBusy) {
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
      triggerRenderRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );
      timer.dispose();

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
    return <StaticBackdropFallback />;
  }

  return (
    <WebGLErrorBoundary fallback={<StaticBackdropFallback />}>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none bg-[#171A20]"
      >
        <div ref={mountRef} className="h-full w-full" />
      </div>
    </WebGLErrorBoundary>
  );
}
