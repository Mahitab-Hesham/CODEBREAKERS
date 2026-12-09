import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createByteRobot } from '../../three/createByteRobot';
import { isSoftwareWebGL, isWebGLAvailable } from '../../three/webglProbe';
import type { ByteEmotion } from '../../types/game';

interface Byte3DViewerProps {
  emotion: ByteEmotion;
  floating?: boolean;
  reducedMotion?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  className?: string;
  onWebGLUnavailable?: () => void;
}

const isSoftwareGl = isSoftwareWebGL();

export function Byte3DViewer({
  emotion,
  floating = true,
  reducedMotion = false,
  ambientGlow = true,
  nonEssentialMotion = true,
  className = '',
  onWebGLUnavailable,
}: Byte3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [contextLost, setContextLost] = useState(false);

  const emotionRef = useRef<ByteEmotion>(emotion);
  const floatingRef = useRef(floating);
  const reducedMotionRef = useRef(reducedMotion);
  const ambientGlowRef = useRef(ambientGlow);
  const nonEssentialMotionRef = useRef(nonEssentialMotion);
  emotionRef.current = emotion;
  floatingRef.current = floating;
  reducedMotionRef.current = reducedMotion;
  ambientGlowRef.current = ambientGlow;
  nonEssentialMotionRef.current = nonEssentialMotion;

  const triggerStepRef = useRef<(() => void) | null>(null);

  const webglAvailable = useMemo(() => isWebGLAvailable(), []);

  useEffect(() => {
    if (!webglAvailable || contextLost) {
      onWebGLUnavailable?.();
    }
  }, [webglAvailable, contextLost, onWebGLUnavailable]);

  useEffect(() => {
    triggerStepRef.current?.();
  }, [emotion, floating, reducedMotion, ambientGlow, nonEssentialMotion]);

  useEffect(() => {
    if (!webglAvailable || contextLost) return;
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let timeoutId = 0;
    let renderBusy = false;
    let renderDirty = false;

    const initW = Math.max(container.clientWidth, 80);
    const initH = Math.max(container.clientHeight, 80);
    const pixelRatio = isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(34, initW / initH, 0.1, 30);
    camera.position.set(0.18, 0.96, 3.05);
    camera.lookAt(0, 0.78, 0);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio Lighting matching CODEBREAKERS palette
    scene.add(new THREE.HemisphereLight('#E2E8F0', '#171A20', 0.85));

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.4);
    keyLight.position.set(2.5, 3.4, 3.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#0076AD', 1.75);
    rimLight.position.set(-2.8, 1.8, -2.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#38BDF8', 0.75, 8);
    fillLight.position.set(0.6, 0.8, 2.2);
    scene.add(fillLight);

    const byteRobot = createByteRobot();
    byteRobot.group.position.set(0, 0.02, 0);
    byteRobot.group.rotation.y = -0.1;
    scene.add(byteRobot.group);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointerLook = { x: 0, y: 0, targetX: 0, targetY: 0 };

    const timer = new THREE.Timer();
    timer.connect(document);

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotionRef.current || !nonEssentialMotionRef.current) return;
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerLook.targetX = THREE.MathUtils.clamp(nx, -1, 1);
      pointerLook.targetY = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onPointerLeave = () => {
      pointerLook.targetX = 0;
      pointerLook.targetY = 0;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync
        ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
        : null;
      if (!sync) {
        timeoutId = window.setTimeout(cb, 70);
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
          timeoutId = window.setTimeout(cb, 70);
        }
      };
      timeoutId = window.setTimeout(poll, 5);
    };

    const isStaticMode = () =>
      reducedMotionRef.current || !nonEssentialMotionRef.current;

    const stepScene = (now: number) => {
      timer.update(now);
      const staticMode = isStaticMode();
      const dt = staticMode ? 1 : Math.min(timer.getDelta(), 0.05);
      const elapsed = timer.getElapsed();

      fillLight.intensity = ambientGlowRef.current ? 0.75 : 0.2;
      rimLight.intensity = ambientGlowRef.current ? 1.75 : 0.7;

      if (staticMode) {
        pointerLook.x = 0;
        pointerLook.y = 0;
        byteRobot.group.position.y = 0.02;
        byteRobot.group.rotation.y = -0.1;
      } else {
        pointerLook.x = THREE.MathUtils.damp(
          pointerLook.x,
          pointerLook.targetX,
          5.5,
          dt
        );
        pointerLook.y = THREE.MathUtils.damp(
          pointerLook.y,
          pointerLook.targetY,
          5.5,
          dt
        );
        byteRobot.group.position.y =
          floatingRef.current ? Math.sin(elapsed * 2.0) * 0.035 + 0.02 : 0.02;
        byteRobot.group.rotation.y =
          -0.08 + Math.sin(elapsed * 0.9) * 0.06 + pointerLook.x * 0.14;
      }

      byteRobot.update(
        dt,
        elapsed,
        emotionRef.current,
        staticMode,
        pointerLook
      );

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
          if (!disposed && !isStaticMode()) {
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

    triggerStepRef.current = () => {
      if (!disposed && !renderBusy) {
        requestRender();
      } else {
        renderDirty = true;
      }
    };

    const handleResize = () => {
      if (disposed) return;
      const w = Math.max(container.clientWidth, 80);
      const h = Math.max(container.clientHeight, 80);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (reducedMotionRef.current) {
        requestRender();
      }
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener('resize', handleResize, { passive: true });
    }

    requestRender();

    return () => {
      disposed = true;
      triggerStepRef.current = null;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      timer.dispose();
      byteRobot.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [webglAvailable, contextLost]);

  if (!webglAvailable || contextLost) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`relative h-full w-full select-none ${className}`}
    />
  );
}
