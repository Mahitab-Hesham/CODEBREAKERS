import * as THREE from 'three';
import type { ByteEmotion } from '../types/game';

export interface ByteMovementState {
  speed: number;
  maxSpeed?: number;
  isMoving?: boolean;
  vx?: number;
  vz?: number;
  isCarrying?: boolean;
  armAction?: 'none' | 'reach' | 'carry' | 'place';
  armActionProgress?: number;
}

export interface ByteLookTarget {
  /** Normalized screen/pointer X (-1..1) for viewer pointer tracking */
  x?: number;
  /** Normalized screen/pointer Y (-1..1) for viewer pointer tracking */
  y?: number;
  /** Local-space horizontal yaw (radians) in Byte's own coordinate frame */
  yaw?: number;
  /** Local-space vertical pitch (radians) in Byte's own coordinate frame */
  pitch?: number;
}

export interface ByteRobotController {
  group: THREE.Group;
  carrySocket: THREE.Group;
  getCarrySocketWorldPosition: (target?: THREE.Vector3) => THREE.Vector3;
  update: (
    dt: number,
    elapsed: number,
    emotion: ByteEmotion,
    reducedMotion: boolean,
    lookTarget?: ByteLookTarget,
    movement?: ByteMovementState
  ) => void;
  dispose: () => void;
}

interface EmotionRigPose {
  headPitch: number;
  headYaw: number;
  headRoll: number;
  bodyBob: number;
  bodyTilt: number;
  leftShoulderZ: number;
  leftShoulderX: number;
  leftElbowX: number;
  rightShoulderZ: number;
  rightShoulderX: number;
  rightElbowX: number;
  upperLidClose: number;
  upperLidTilt: number;
  lowerLidSmile: number;
  browHeight: number;
  browTilt: number;
  browAsym: number;
  mouthSmile: number;
  mouthOpen: number;
  mouthAsym: number;
  mouthWidth: number;
  pupilScale: number;
  gazeX: number;
  gazeY: number;
  accentIntensity: number;
}

const EMOTION_POSES: Record<ByteEmotion, EmotionRigPose> = {
  IDLE: {
    headPitch: 0.0,
    headYaw: 0.0,
    headRoll: 0.0,
    bodyBob: 0.0,
    bodyTilt: 0.0,
    leftShoulderZ: 0.22,
    leftShoulderX: 0.04,
    leftElbowX: -0.25,
    rightShoulderZ: -0.22,
    rightShoulderX: 0.04,
    rightElbowX: -0.25,
    upperLidClose: 0.04,
    upperLidTilt: 0.0,
    lowerLidSmile: 0.08,
    browHeight: 0.0,
    browTilt: 0.02,
    browAsym: 0.0,
    mouthSmile: 0.45,
    mouthOpen: 0.0,
    mouthAsym: 0.0,
    mouthWidth: 1.0,
    pupilScale: 1.0,
    gazeX: 0.0,
    gazeY: 0.0,
    accentIntensity: 0.85,
  },
  HAPPY: {
    headPitch: -0.05,
    headYaw: 0.0,
    headRoll: 0.04,
    bodyBob: 0.04,
    bodyTilt: -0.03,
    leftShoulderZ: 0.48,
    leftShoulderX: -0.25,
    leftElbowX: -0.5,
    rightShoulderZ: -0.48,
    rightShoulderX: -0.25,
    rightElbowX: -0.5,
    upperLidClose: 0.0,
    upperLidTilt: 0.0,
    lowerLidSmile: 0.62,
    browHeight: 0.025,
    browTilt: 0.06,
    browAsym: 0.0,
    mouthSmile: 1.0,
    mouthOpen: 0.22,
    mouthAsym: 0.0,
    mouthWidth: 1.15,
    pupilScale: 1.08,
    gazeX: 0.0,
    gazeY: 0.04,
    accentIntensity: 1.25,
  },
  EXCITED: {
    headPitch: -0.08,
    headYaw: 0.0,
    headRoll: 0.0,
    bodyBob: 0.08,
    bodyTilt: -0.05,
    leftShoulderZ: 1.15,
    leftShoulderX: -0.45,
    leftElbowX: -0.3,
    rightShoulderZ: -1.15,
    rightShoulderX: -0.45,
    rightElbowX: -0.3,
    upperLidClose: 0.0,
    upperLidTilt: 0.0,
    lowerLidSmile: 0.35,
    browHeight: 0.04,
    browTilt: 0.08,
    browAsym: 0.0,
    mouthSmile: 1.1,
    mouthOpen: 0.72,
    mouthAsym: 0.0,
    mouthWidth: 1.18,
    pupilScale: 1.16,
    gazeX: 0.0,
    gazeY: 0.05,
    accentIntensity: 1.6,
  },
  SAD: {
    headPitch: 0.16,
    headYaw: 0.06,
    headRoll: -0.08,
    bodyBob: -0.03,
    bodyTilt: 0.08,
    leftShoulderZ: 0.08,
    leftShoulderX: 0.16,
    leftElbowX: -0.1,
    rightShoulderZ: -0.08,
    rightShoulderX: 0.16,
    rightElbowX: -0.1,
    upperLidClose: 0.36,
    upperLidTilt: -0.22,
    lowerLidSmile: 0.0,
    browHeight: -0.01,
    browTilt: -0.26,
    browAsym: 0.0,
    mouthSmile: -0.78,
    mouthOpen: 0.0,
    mouthAsym: 0.0,
    mouthWidth: 0.85,
    pupilScale: 0.94,
    gazeX: 0.0,
    gazeY: -0.22,
    accentIntensity: 0.4,
  },
  THINKING: {
    headPitch: -0.04,
    headYaw: -0.18,
    headRoll: 0.12,
    bodyBob: 0.01,
    bodyTilt: 0.02,
    leftShoulderZ: 0.14,
    leftShoulderX: 0.05,
    leftElbowX: -0.22,
    rightShoulderZ: -0.42,
    rightShoulderX: -0.92,
    rightElbowX: -1.15,
    upperLidClose: 0.28,
    upperLidTilt: 0.08,
    lowerLidSmile: 0.18,
    browHeight: 0.0,
    browTilt: 0.05,
    browAsym: 0.032,
    mouthSmile: 0.05,
    mouthOpen: 0.0,
    mouthAsym: 0.35,
    mouthWidth: 0.78,
    pupilScale: 0.96,
    gazeX: 0.28,
    gazeY: 0.24,
    accentIntensity: 0.95,
  },
  CURIOUS: {
    headPitch: -0.06,
    headYaw: 0.15,
    headRoll: 0.18,
    bodyBob: 0.03,
    bodyTilt: -0.02,
    leftShoulderZ: 0.34,
    leftShoulderX: -0.22,
    leftElbowX: -0.42,
    rightShoulderZ: -0.22,
    rightShoulderX: 0.04,
    rightElbowX: -0.35,
    upperLidClose: 0.0,
    upperLidTilt: 0.0,
    lowerLidSmile: 0.05,
    browHeight: 0.038,
    browTilt: 0.1,
    browAsym: 0.022,
    mouthSmile: 0.15,
    mouthOpen: 0.55,
    mouthAsym: 0.0,
    mouthWidth: 0.48,
    pupilScale: 1.14,
    gazeX: -0.12,
    gazeY: 0.1,
    accentIntensity: 1.2,
  },
  CELEBRATING: {
    headPitch: -0.1,
    headYaw: 0.0,
    headRoll: 0.0,
    bodyBob: 0.1,
    bodyTilt: -0.06,
    leftShoulderZ: 1.48,
    leftShoulderX: -0.35,
    leftElbowX: -0.18,
    rightShoulderZ: -1.48,
    rightShoulderX: -0.35,
    rightElbowX: -0.18,
    upperLidClose: 0.0,
    upperLidTilt: 0.0,
    lowerLidSmile: 0.78,
    browHeight: 0.042,
    browTilt: 0.08,
    browAsym: 0.0,
    mouthSmile: 1.15,
    mouthOpen: 0.82,
    mouthAsym: 0.0,
    mouthWidth: 1.22,
    pupilScale: 1.15,
    gazeX: 0.0,
    gazeY: 0.06,
    accentIntensity: 1.85,
  },
  PROUD: {
    headPitch: -0.07,
    headYaw: 0.05,
    headRoll: 0.0,
    bodyBob: 0.03,
    bodyTilt: -0.06,
    leftShoulderZ: 0.45,
    leftShoulderX: -0.3,
    leftElbowX: -0.82,
    rightShoulderZ: -0.45,
    rightShoulderX: -0.3,
    rightElbowX: -0.82,
    upperLidClose: 0.06,
    upperLidTilt: 0.04,
    lowerLidSmile: 0.52,
    browHeight: 0.022,
    browTilt: 0.08,
    browAsym: 0.0,
    mouthSmile: 0.92,
    mouthOpen: 0.12,
    mouthAsym: 0.0,
    mouthWidth: 1.1,
    pupilScale: 1.04,
    gazeX: 0.0,
    gazeY: 0.02,
    accentIntensity: 1.45,
  },
};

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

class HelixCurve extends THREE.Curve<THREE.Vector3> {
  private radius: number;
  private height: number;
  private turns: number;

  constructor(radius: number, height: number, turns: number) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
  }

  getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 2 * this.turns;
    const taper = 1 - t * 0.28;
    const x = Math.cos(angle) * this.radius * taper;
    const z = Math.sin(angle) * this.radius * taper;
    const y = t * this.height;
    return optionalTarget.set(x, y, z);
  }
}

function buildLegAssembly(
  side: -1 | 1,
  pearlMat: THREE.Material,
  silverMat: THREE.Material,
  bluePanelMat: THREE.Material,
  cyanGlowMat: THREE.Material,
  darkTrimMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): { hipPivot: THREE.Group; kneePivot: THREE.Group; anklePivot: THREE.Group } {
  // Hip pivot sits at y = 0.33 inside rigGroup, nested cleanly inside pelvis sockets
  const hipPivot = new THREE.Group();
  hipPivot.position.set(side * 0.145, 0.33, 0);

  const hipBallGeo = new THREE.SphereGeometry(0.068, 16, 14);
  geometries.push(hipBallGeo);
  const hipBall = new THREE.Mesh(hipBallGeo, darkTrimMat);
  hipPivot.add(hipBall);

  const thighGeo = new THREE.CylinderGeometry(0.058, 0.052, 0.135, 16);
  geometries.push(thighGeo);
  const thigh = new THREE.Mesh(thighGeo, pearlMat);
  thigh.position.set(0, -0.068, 0);
  hipPivot.add(thigh);

  // Knee pivot at -0.135 below hip (y = 0.195)
  const kneePivot = new THREE.Group();
  kneePivot.position.set(0, -0.135, 0);
  hipPivot.add(kneePivot);

  const kneeJointGeo = new THREE.SphereGeometry(0.052, 14, 12);
  const kneeCapGeo = new THREE.BoxGeometry(0.068, 0.052, 0.036);
  geometries.push(kneeJointGeo, kneeCapGeo);

  const kneeJoint = new THREE.Mesh(kneeJointGeo, silverMat);
  const kneeCap = new THREE.Mesh(kneeCapGeo, bluePanelMat);
  kneeCap.position.set(0, 0, 0.036);
  kneePivot.add(kneeJoint, kneeCap);

  const shinGeo = new THREE.CylinderGeometry(0.05, 0.044, 0.11, 16);
  geometries.push(shinGeo);
  const shin = new THREE.Mesh(shinGeo, pearlMat);
  shin.position.set(0, -0.055, 0);
  kneePivot.add(shin);

  // Ankle pivot at -0.11 below knee (y = 0.085)
  const anklePivot = new THREE.Group();
  anklePivot.position.set(0, -0.11, 0);
  kneePivot.add(anklePivot);

  const ankleCuffGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.032, 16);
  geometries.push(ankleCuffGeo);
  const ankleCuff = new THREE.Mesh(ankleCuffGeo, darkTrimMat);
  ankleCuff.position.set(0, 0.005, 0);
  anklePivot.add(ankleCuff);

  // Compact Cubie-inspired rounded boot/foot resting flush at world y = 0.000
  const footShape = createRoundedRectShape(0.145, 0.21, 0.055);
  const footGeo = new THREE.ExtrudeGeometry(footShape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  footGeo.rotateX(Math.PI / 2);
  footGeo.center();
  geometries.push(footGeo);

  const footMesh = new THREE.Mesh(footGeo, pearlMat);
  footMesh.position.set(0, -0.045, 0.028);
  anklePivot.add(footMesh);

  // Blue toe bumper + dark non-slip sole + subtle cyan side trim (bottom at -0.085 => ground y = 0)
  const soleGeo = new THREE.BoxGeometry(0.15, 0.022, 0.218);
  const toeGeo = new THREE.CylinderGeometry(0.052, 0.058, 0.046, 16, 1, false, -Math.PI * 0.5, Math.PI);
  toeGeo.rotateZ(Math.PI / 2);
  const footGlowGeo = new THREE.BoxGeometry(0.156, 0.014, 0.09);
  geometries.push(soleGeo, toeGeo, footGlowGeo);

  const sole = new THREE.Mesh(soleGeo, darkTrimMat);
  sole.position.set(0, -0.074, 0.028);
  const toeCap = new THREE.Mesh(toeGeo, bluePanelMat);
  toeCap.position.set(0, -0.044, 0.105);
  const footGlow = new THREE.Mesh(footGlowGeo, cyanGlowMat);
  footGlow.position.set(0, -0.048, 0.01);
  anklePivot.add(sole, toeCap, footGlow);

  return { hipPivot, kneePivot, anklePivot };
}

function buildArmAssembly(
  side: -1 | 1,
  pearlMat: THREE.Material,
  silverMat: THREE.Material,
  bluePanelMat: THREE.Material,
  cyanGlowMat: THREE.Material,
  darkTrimMat: THREE.Material,
  geometries: THREE.BufferGeometry[]
): { shoulderPivot: THREE.Group; elbowPivot: THREE.Group } {
  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.set(side * 0.37, 0.28, 0.0);

  const shoulderSphereGeo = new THREE.SphereGeometry(0.076, 16, 14);
  const shoulderRingGeo = new THREE.TorusGeometry(0.068, 0.014, 10, 20);
  shoulderRingGeo.rotateY(Math.PI / 2);
  geometries.push(shoulderSphereGeo, shoulderRingGeo);
  const shoulderSphere = new THREE.Mesh(shoulderSphereGeo, darkTrimMat);
  const shoulderRing = new THREE.Mesh(shoulderRingGeo, bluePanelMat);
  shoulderRing.position.set(side * 0.012, 0, 0);
  shoulderPivot.add(shoulderSphere, shoulderRing);

  const upperArmGeo = new THREE.CylinderGeometry(0.048, 0.043, 0.19, 14);
  geometries.push(upperArmGeo);
  const upperArm = new THREE.Mesh(upperArmGeo, pearlMat);
  upperArm.position.set(side * 0.048, -0.098, 0);
  upperArm.rotation.z = side * 0.24;
  shoulderPivot.add(upperArm);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.set(side * 0.078, -0.195, 0);
  shoulderPivot.add(elbowPivot);

  const elbowGeo = new THREE.SphereGeometry(0.056, 14, 12);
  geometries.push(elbowGeo);
  const elbow = new THREE.Mesh(elbowGeo, silverMat);
  elbowPivot.add(elbow);

  const forearmGeo = new THREE.CylinderGeometry(0.042, 0.038, 0.17, 14);
  geometries.push(forearmGeo);
  const forearm = new THREE.Mesh(forearmGeo, pearlMat);
  forearm.position.set(0, -0.09, 0.02);
  forearm.rotation.x = -0.22;
  elbowPivot.add(forearm);

  // Wrist & rounded 3-finger mechanical hand
  const wristGroup = new THREE.Group();
  wristGroup.position.set(0, -0.18, 0.045);
  wristGroup.rotation.x = -0.25;
  elbowPivot.add(wristGroup);

  const wristRingGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.034, 14);
  geometries.push(wristRingGeo);
  const wristRing = new THREE.Mesh(wristRingGeo, cyanGlowMat);
  wristGroup.add(wristRing);

  const fingerGeo = new THREE.BoxGeometry(0.024, 0.075, 0.024);
  geometries.push(fingerGeo);

  const fingerOffsets: [number, number, number][] = [
    [-0.03, -0.048, 0.22],
    [0.03, -0.048, -0.22],
    [0.0, -0.048, 0.0],
  ];
  fingerOffsets.forEach(([fx, fy, fzRot], idx) => {
    const finger = new THREE.Mesh(fingerGeo, darkTrimMat);
    finger.position.set(fx, fy, idx === 2 ? -0.025 : 0.015);
    finger.rotation.z = fzRot;
    finger.rotation.x = idx === 2 ? -0.35 : 0.25;
    wristGroup.add(finger);
  });

  return { shoulderPivot, elbowPivot };
}

export function createByteRobot(): ByteRobotController {
  const rootGroup = new THREE.Group();
  const rigGroup = new THREE.Group();
  rootGroup.add(rigGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Approved CODEBREAKERS Cubie-inspired materials:
  // Soft pearl white main chassis, silver secondary parts, #0076AD blue panels, #38BDF8 cyan glow, glossy dark charcoal visor
  const chassisMat = new THREE.MeshPhysicalMaterial({
    color: '#F5F7FB',
    metalness: 0.12,
    roughness: 0.24,
    clearcoat: 0.45,
    clearcoatRoughness: 0.22,
  });
  const headChassisMat = new THREE.MeshPhysicalMaterial({
    color: '#FAFBFD',
    metalness: 0.1,
    roughness: 0.2,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
  });
  const secondaryMetalMat = new THREE.MeshStandardMaterial({
    color: '#C5C8CE',
    metalness: 0.62,
    roughness: 0.3,
  });
  const bluePanelMat = new THREE.MeshStandardMaterial({
    color: '#0076AD',
    metalness: 0.32,
    roughness: 0.28,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: '#12151C',
    metalness: 0.22,
    roughness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.08,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: '#1D222B',
    metalness: 0.45,
    roughness: 0.4,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#38BDF8',
    emissiveIntensity: 0.9,
    metalness: 0.2,
    roughness: 0.2,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: '#E6F9FF',
    emissive: '#38BDF8',
    emissiveIntensity: 0.55,
    metalness: 0.05,
    roughness: 0.16,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#0B1017',
    metalness: 0.2,
    roughness: 0.1,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
  });
  const lidMat = new THREE.MeshStandardMaterial({
    color: '#141820',
    metalness: 0.35,
    roughness: 0.3,
    side: THREE.DoubleSide,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: '#E0F4FF',
    emissive: '#38BDF8',
    emissiveIntensity: 0.5,
    metalness: 0.25,
    roughness: 0.22,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: '#E6F9FF',
    emissive: '#38BDF8',
    emissiveIntensity: 0.65,
    metalness: 0.15,
    roughness: 0.18,
  });

  materials.push(
    chassisMat,
    headChassisMat,
    secondaryMetalMat,
    bluePanelMat,
    visorMat,
    darkTrimMat,
    cyanGlowMat,
    scleraMat,
    pupilMat,
    catchlightMat,
    lidMat,
    browMat,
    mouthMat
  );

  // 1. Articulated Mechanical Legs & Feet (inside rigGroup so hops keep zero pelvis-to-leg gap)
  const leftLeg = buildLegAssembly(
    -1,
    chassisMat,
    secondaryMetalMat,
    bluePanelMat,
    cyanGlowMat,
    darkTrimMat,
    geometries
  );
  const rightLeg = buildLegAssembly(
    1,
    chassisMat,
    secondaryMetalMat,
    bluePanelMat,
    cyanGlowMat,
    darkTrimMat,
    geometries
  );
  rigGroup.add(leftLeg.hipPivot, rightLeg.hipPivot);

  // 2. Upper Body Pivot (at hip y = 0.36 inside rigGroup)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.36, 0);
  rigGroup.add(bodyGroup);

  // Pelvis housing + blue side trim
  const pelvisGeo = new THREE.CylinderGeometry(0.23, 0.19, 0.11, 20);
  const hipBeltGeo = new THREE.CylinderGeometry(0.242, 0.242, 0.042, 20);
  geometries.push(pelvisGeo, hipBeltGeo);
  const pelvis = new THREE.Mesh(pelvisGeo, darkTrimMat);
  pelvis.position.set(0, 0.015, 0);
  const hipBelt = new THREE.Mesh(hipBeltGeo, bluePanelMat);
  hipBelt.position.set(0, 0.04, 0);
  bodyGroup.add(pelvis, hipBelt);

  // Main Torso Rounded Box (pearl white)
  const torsoShape = createRoundedRectShape(0.62, 0.48, 0.14);
  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.048,
    bevelSize: 0.042,
    bevelSegments: 3,
  });
  torsoGeo.center();
  geometries.push(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, chassisMat);
  torso.position.set(0, 0.29, 0);
  bodyGroup.add(torso);

  // Blue side torso panels + back power pack accent
  const sidePanelGeo = new THREE.BoxGeometry(0.03, 0.28, 0.24);
  const backPackGeo = new THREE.BoxGeometry(0.32, 0.26, 0.08);
  geometries.push(sidePanelGeo, backPackGeo);
  const leftSidePanel = new THREE.Mesh(sidePanelGeo, bluePanelMat);
  leftSidePanel.position.set(-0.345, 0.29, 0);
  const rightSidePanel = new THREE.Mesh(sidePanelGeo, bluePanelMat);
  rightSidePanel.position.set(0.345, 0.29, 0);
  const backPack = new THREE.Mesh(backPackGeo, bluePanelMat);
  backPack.position.set(0, 0.29, -0.22);
  bodyGroup.add(leftSidePanel, rightSidePanel, backPack);

  // Chest Recessed Control Panel
  const panelShape = createRoundedRectShape(0.42, 0.3, 0.06);
  const panelGeo = new THREE.ExtrudeGeometry(panelShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  panelGeo.center();
  geometries.push(panelGeo);
  const chestPanel = new THREE.Mesh(panelGeo, bluePanelMat);
  chestPanel.position.set(0, 0.29, 0.225);
  bodyGroup.add(chestPanel);

  // Chest Glowing Cyan Readout & Indicator Dials
  const dialGeo = new THREE.CylinderGeometry(0.04, 0.044, 0.025, 18);
  dialGeo.rotateX(Math.PI / 2);
  geometries.push(dialGeo);

  const dialPositions: [number, number][] = [
    [-0.1, 0.365],
    [0.09, 0.365],
    [-0.1, 0.21],
  ];
  dialPositions.forEach(([dx, dy]) => {
    const dial = new THREE.Mesh(dialGeo, cyanGlowMat);
    dial.position.set(dx, dy, 0.246);
    bodyGroup.add(dial);
  });

  const barGeo = new THREE.BoxGeometry(0.28, 0.018, 0.016);
  geometries.push(barGeo);
  const chestBar = new THREE.Mesh(barGeo, secondaryMetalMat);
  chestBar.position.set(0, 0.288, 0.244);
  bodyGroup.add(chestBar);

  const btnGeo = new THREE.BoxGeometry(0.052, 0.052, 0.022);
  geometries.push(btnGeo);
  const btn1 = new THREE.Mesh(btnGeo, cyanGlowMat);
  btn1.position.set(0.025, 0.21, 0.245);
  const btn2 = new THREE.Mesh(btnGeo, cyanGlowMat);
  btn2.position.set(0.115, 0.21, 0.245);
  bodyGroup.add(btn1, btn2);

  // Left & Right Articulated Arms
  const leftArm = buildArmAssembly(
    -1,
    chassisMat,
    secondaryMetalMat,
    bluePanelMat,
    cyanGlowMat,
    darkTrimMat,
    geometries
  );
  const rightArm = buildArmAssembly(
    1,
    chassisMat,
    secondaryMetalMat,
    bluePanelMat,
    cyanGlowMat,
    darkTrimMat,
    geometries
  );
  bodyGroup.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  // Carry Socket for holding and transporting 3D puzzle cubes
  const carrySocket = new THREE.Group();
  carrySocket.position.set(0, 0.26, 0.48);
  bodyGroup.add(carrySocket);

  // 3. Ribbed Neck
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.56, 0);
  bodyGroup.add(neckGroup);

  const neckRingGeo = new THREE.TorusGeometry(0.11, 0.024, 10, 22);
  neckRingGeo.rotateX(Math.PI / 2);
  geometries.push(neckRingGeo);
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      neckRingGeo,
      i === 1 ? secondaryMetalMat : darkTrimMat
    );
    ring.position.set(0, i * 0.036, 0);
    neckGroup.add(ring);
  }

  // 4. Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.67, 0);
  bodyGroup.add(headPivot);

  // Wide Beveled Cubie-Style Rounded Head (pearl white)
  const headShape = createRoundedRectShape(0.92, 0.6, 0.16);
  const headGeo = new THREE.ExtrudeGeometry(headShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.052,
    bevelSegments: 4,
  });
  headGeo.center();
  geometries.push(headGeo);
  const headShell = new THREE.Mesh(headGeo, headChassisMat);
  headShell.position.set(0, 0.3, 0);
  headPivot.add(headShell);

  // Glossy Dark Charcoal Face Screen / Visor
  const visorShape = createRoundedRectShape(0.76, 0.44, 0.1);
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  visorGeo.center();
  geometries.push(visorGeo);
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, 0.3, 0.262);
  headPivot.add(visorMesh);

  // Side Ear Pods (#0076AD blue housing + #38BDF8 cyan glowing ring)
  const earCupGeo = new THREE.CylinderGeometry(0.118, 0.132, 0.078, 20);
  earCupGeo.rotateZ(Math.PI / 2);
  const earAccentGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.094, 18);
  earAccentGeo.rotateZ(Math.PI / 2);
  geometries.push(earCupGeo, earAccentGeo);

  ([-1, 1] as const).forEach((side) => {
    const earCup = new THREE.Mesh(earCupGeo, bluePanelMat);
    earCup.position.set(side * 0.535, 0.3, 0);
    const earAccent = new THREE.Mesh(earAccentGeo, cyanGlowMat);
    earAccent.position.set(side * 0.545, 0.3, 0);
    headPivot.add(earCup, earAccent);
  });

  // Twin Coiled Spring Antennas + Cyan Tip Spheres
  const springCurve = new HelixCurve(0.038, 0.22, 3.2);
  const springGeo = new THREE.TubeGeometry(springCurve, 34, 0.014, 8, false);
  const tipGeo = new THREE.SphereGeometry(0.054, 16, 14);
  const tipSocketGeo = new THREE.CylinderGeometry(0.048, 0.058, 0.035, 14);
  geometries.push(springGeo, tipGeo, tipSocketGeo);

  const leftAntennaPivot = new THREE.Group();
  leftAntennaPivot.position.set(-0.24, 0.64, -0.02);
  const rightAntennaPivot = new THREE.Group();
  rightAntennaPivot.position.set(0.24, 0.64, -0.02);

  [leftAntennaPivot, rightAntennaPivot].forEach((pivot, idx) => {
    const socket = new THREE.Mesh(tipSocketGeo, bluePanelMat);
    const spring = new THREE.Mesh(springGeo, secondaryMetalMat);
    spring.position.y = 0.015;
    if (idx === 1) spring.scale.x = -1;
    const tip = new THREE.Mesh(tipGeo, cyanGlowMat);
    tip.position.set(idx === 0 ? 0.025 : -0.025, 0.255, 0);
    pivot.add(socket, spring, tip);
    headPivot.add(pivot);
  });

  // 5. Articulated 3D Eyes, Eyelids, Brows & Mouth (Preserved intact!)
  const faceZ = 0.286;

  interface EyeRig {
    root: THREE.Group;
    pupilGroup: THREE.Group;
    upperLidPivot: THREE.Group;
    lowerLidPivot: THREE.Group;
    browPivot: THREE.Group;
  }

  const eyeRimGeo = new THREE.TorusGeometry(0.118, 0.015, 12, 28);
  const scleraGeo = new THREE.SphereGeometry(0.112, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
  scleraGeo.rotateX(Math.PI / 2);
  const pupilGeo = new THREE.SphereGeometry(0.062, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.45);
  pupilGeo.rotateX(Math.PI / 2);
  const catchMainGeo = new THREE.SphereGeometry(0.018, 10, 10);
  const catchSmallGeo = new THREE.SphereGeometry(0.009, 8, 8);

  const upperLidGeo = new THREE.SphereGeometry(0.119, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  const lowerLidGeo = new THREE.SphereGeometry(0.118, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);

  const browGeo = new THREE.BoxGeometry(0.19, 0.028, 0.026);
  geometries.push(
    eyeRimGeo,
    scleraGeo,
    pupilGeo,
    catchMainGeo,
    catchSmallGeo,
    upperLidGeo,
    lowerLidGeo,
    browGeo
  );

  const createEyeRig = (xOffset: number): EyeRig => {
    const root = new THREE.Group();
    root.position.set(xOffset, 0.34, faceZ);

    const rim = new THREE.Mesh(eyeRimGeo, secondaryMetalMat);
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1, 1, 0.35);

    const pupilGroup = new THREE.Group();
    pupilGroup.position.set(0, 0, 0.025);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(1, 1, 0.35);

    const catchMain = new THREE.Mesh(catchMainGeo, catchlightMat);
    catchMain.position.set(0.022, 0.024, 0.018);
    const catchSmall = new THREE.Mesh(catchSmallGeo, catchlightMat);
    catchSmall.position.set(-0.018, -0.018, 0.018);
    pupilGroup.add(pupil, catchMain, catchSmall);

    const upperLidPivot = new THREE.Group();
    upperLidPivot.position.set(0, 0, 0.004);
    const upperLid = new THREE.Mesh(upperLidGeo, lidMat);
    upperLid.scale.set(1, 1, 0.44);
    upperLidPivot.rotation.x = -Math.PI * 0.46;
    upperLidPivot.add(upperLid);

    const lowerLidPivot = new THREE.Group();
    lowerLidPivot.position.set(0, 0, 0.004);
    const lowerLid = new THREE.Mesh(lowerLidGeo, lidMat);
    lowerLid.scale.set(1, 1, 0.44);
    lowerLid.rotation.x = Math.PI;
    lowerLidPivot.rotation.x = Math.PI * 0.46;
    lowerLidPivot.add(lowerLid);

    const browPivot = new THREE.Group();
    browPivot.position.set(0, 0.148, 0.026);
    const brow = new THREE.Mesh(browGeo, browMat);
    browPivot.add(brow);

    root.add(rim, sclera, pupilGroup, upperLidPivot, lowerLidPivot, browPivot);
    headPivot.add(root);
    return { root, pupilGroup, upperLidPivot, lowerLidPivot, browPivot };
  };

  const leftEye = createEyeRig(-0.18);
  const rightEye = createEyeRig(0.18);

  // Articulated 3D Mouth
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, 0.16, faceZ + 0.016);
  headPivot.add(mouthGroup);

  const cavityGeo = new THREE.SphereGeometry(0.085, 16, 12);
  cavityGeo.scale(1.2, 0.85, 0.25);
  geometries.push(cavityGeo);
  const cavityMat = new THREE.MeshBasicMaterial({ color: '#090C11' });
  materials.push(cavityMat);
  const mouthCavity = new THREE.Mesh(cavityGeo, cavityMat);
  mouthCavity.position.set(0, 0, -0.002);
  mouthGroup.add(mouthCavity);

  const mouthBeadCount = 9;
  const mouthBeadGeo = new THREE.SphereGeometry(0.016, 10, 10);
  geometries.push(mouthBeadGeo);
  const mouthBeads: THREE.Mesh[] = [];
  for (let i = 0; i < mouthBeadCount; i++) {
    const bead = new THREE.Mesh(mouthBeadGeo, mouthMat);
    mouthGroup.add(bead);
    mouthBeads.push(bead);
  }

  // Smoothed animation & locomotion state
  const currentPose: EmotionRigPose = { ...EMOTION_POSES.IDLE };
  let nextBlinkAt = 2.4;
  let blinkElapsed = -1;

  let walkPhase = 0;
  let walkBlend = 0;
  let walkSpeedSmoothed = 0;

  let lookYawCurrent = 0;
  let lookPitchCurrent = 0;
  let lookGazeXCurrent = 0;
  let lookGazeYCurrent = 0;

  const update = (
    dt: number,
    elapsed: number,
    emotion: ByteEmotion,
    reducedMotion: boolean,
    lookTarget?: ByteLookTarget,
    movement?: ByteMovementState
  ) => {
    const safeDt = Math.max(0.001, Math.min(dt, 0.1));
    const target = EMOTION_POSES[emotion] ?? EMOTION_POSES.IDLE;
    const dampSpeed = reducedMotion ? 24 : 9.5;

    (Object.keys(currentPose) as (keyof EmotionRigPose)[]).forEach((key) => {
      currentPose[key] = reducedMotion
        ? target[key]
        : THREE.MathUtils.damp(currentPose[key], target[key], dampSpeed, safeDt);
    });

    // Natural blink cycle
    let blinkAmount = 0;
    if (!reducedMotion) {
      if (elapsed >= nextBlinkAt && blinkElapsed < 0) {
        blinkElapsed = 0;
      }
      if (blinkElapsed >= 0) {
        blinkElapsed += safeDt;
        const blinkDur = 0.16;
        if (blinkElapsed <= blinkDur) {
          blinkAmount = Math.sin((blinkElapsed / blinkDur) * Math.PI);
        } else {
          blinkElapsed = -1;
          nextBlinkAt = elapsed + 2.8 + ((Math.sin(elapsed * 12.9898) * 0.5 + 0.5) * 1.9);
        }
      }
    }

    // Walking state & speed scaling
    const speed = movement?.speed ?? 0;
    const maxSpeed = movement?.maxSpeed ?? 1.8;
    const isMoving = movement?.isMoving ?? speed > 0.06;
    const targetSpeedNorm = isMoving
      ? THREE.MathUtils.clamp(speed / Math.max(0.25, maxSpeed), 0.15, 1.4)
      : 0;

    if (reducedMotion) {
      walkBlend = isMoving ? 0.3 : 0;
      walkSpeedSmoothed = targetSpeedNorm;
      if (isMoving) {
        walkPhase += safeDt * 4.0;
      }
    } else {
      walkBlend = THREE.MathUtils.damp(walkBlend, isMoving ? 1 : 0, 16, safeDt);
      walkSpeedSmoothed = THREE.MathUtils.damp(walkSpeedSmoothed, targetSpeedNorm, 12, safeDt);
      if (walkBlend > 0.015) {
        walkPhase += safeDt * (4.8 + walkSpeedSmoothed * 7.2);
      } else {
        walkBlend = 0;
      }
    }

    const walkAmp = walkBlend * (reducedMotion ? 0.3 : Math.min(1.18, 0.48 + walkSpeedSmoothed * 0.68));
    const stride = Math.sin(walkPhase) * walkAmp;
    const walkBob = reducedMotion
      ? 0
      : Math.abs(Math.sin(walkPhase)) * 0.044 * walkBlend * Math.min(1, walkSpeedSmoothed);
    const walkRoll = reducedMotion ? 0 : Math.sin(walkPhase) * 0.042 * walkBlend;
    const walkForwardLean = reducedMotion ? 0 : walkSpeedSmoothed * 0.095 * walkBlend;

    // Subtle secondary procedural motion per emotion
    let animHop = 0;
    let animWave = 0;
    let animHeadWiggle = 0;
    if (!reducedMotion) {
      if (emotion === 'IDLE') {
        animHop = Math.sin(elapsed * 2.1) * 0.012 * (1 - walkBlend * 0.7);
        animHeadWiggle = Math.sin(elapsed * 1.3) * 0.022;
      } else if (emotion === 'HAPPY') {
        animHop = Math.abs(Math.sin(elapsed * 4.4)) * 0.045;
        animWave = Math.sin(elapsed * 5.2) * 0.16;
      } else if (emotion === 'EXCITED') {
        animHop = Math.abs(Math.sin(elapsed * 6.8)) * 0.095;
        animWave = Math.sin(elapsed * 8.5) * 0.25;
        animHeadWiggle = Math.sin(elapsed * 4.5) * 0.05;
      } else if (emotion === 'CELEBRATING') {
        animHop = Math.abs(Math.sin(elapsed * 7.2)) * 0.125;
        animWave = Math.sin(elapsed * 9.0) * 0.32;
        animHeadWiggle = Math.sin(elapsed * 6.0) * 0.08;
      } else if (emotion === 'THINKING') {
        animHop = Math.sin(elapsed * 1.6) * 0.008;
        animHeadWiggle = Math.sin(elapsed * 1.1) * 0.03;
      } else if (emotion === 'CURIOUS') {
        animHop = Math.sin(elapsed * 2.5) * 0.018;
      } else if (emotion === 'PROUD') {
        animHop = Math.sin(elapsed * 2.2) * 0.02;
      }
    }

    // Coordinated full-rig hop & crouch: pelvis and legs stay 100% locked together (zero floating gap)
    const positiveHop = Math.max(0, currentPose.bodyBob + animHop);
    const crouchAmount = Math.max(0, -currentPose.bodyBob);
    rigGroup.position.y = positiveHop + walkBob - crouchAmount * 0.45;
    rigGroup.rotation.z = walkRoll;

    // Upper body stays anchored at hip height y = 0.36 inside rigGroup
    bodyGroup.position.y = 0.36;
    bodyGroup.rotation.x = currentPose.bodyTilt + walkForwardLean;
    bodyGroup.rotation.y = reducedMotion ? 0 : -stride * 0.07;

    // Articulated Legs & Feet (walking swing + hop knee tuck + sad crouch flex)
    const hopKneeTuck = Math.max(0, positiveHop - 0.04) * 1.8;
    const crouchHipFlex = -crouchAmount * 6.5;
    const crouchKneeFlex = crouchAmount * 12.0;

    const leftHipX = -stride * 0.56 + crouchHipFlex - hopKneeTuck * 0.45;
    const rightHipX = stride * 0.56 + crouchHipFlex - hopKneeTuck * 0.45;
    const leftKneeX = Math.max(0, stride) * 0.54 + crouchKneeFlex + hopKneeTuck;
    const rightKneeX = Math.max(0, -stride) * 0.54 + crouchKneeFlex + hopKneeTuck;

    leftLeg.hipPivot.rotation.x = leftHipX;
    rightLeg.hipPivot.rotation.x = rightHipX;
    leftLeg.kneePivot.rotation.x = leftKneeX;
    rightLeg.kneePivot.rotation.x = rightKneeX;
    leftLeg.anklePivot.rotation.x = -(leftHipX + leftKneeX) * 0.6;
    rightLeg.anklePivot.rotation.x = -(rightHipX + rightKneeX) * 0.6;

    // Head Orientation & Local-Space Target Tracking (Front, Left, Right, Behind)
    let targetLookYaw = 0;
    let targetLookPitch = 0;
    let targetGazeX = 0;
    let targetGazeY = 0;

    if (lookTarget) {
      if (lookTarget.yaw !== undefined || lookTarget.pitch !== undefined) {
        const rawYaw = lookTarget.yaw ?? 0;
        const rawPitch = lookTarget.pitch ?? 0;
        // Turn up to ±135° naturally (no 360° neck spin) + glance eyes for blocks directly behind (±180°)
        const maxNeckYaw = Math.PI * 0.75;
        targetLookYaw = THREE.MathUtils.clamp(rawYaw, -maxNeckYaw, maxNeckYaw);
        targetLookPitch = THREE.MathUtils.clamp(rawPitch, -0.36, 0.34);

        const residualYaw = rawYaw - targetLookYaw;
        targetGazeX = THREE.MathUtils.clamp(
          Math.sin(targetLookYaw) * 0.012 + residualYaw * 0.032,
          -0.032,
          0.032
        );
        targetGazeY = THREE.MathUtils.clamp(-targetLookPitch * 0.06, -0.025, 0.025);
      } else {
        // Legacy normalized pointer look for Byte3DViewer
        const lx = lookTarget.x ?? 0;
        const ly = lookTarget.y ?? 0;
        targetLookYaw = THREE.MathUtils.clamp(lx * 0.36, -0.45, 0.45);
        targetLookPitch = THREE.MathUtils.clamp(-ly * 0.22, -0.25, 0.25);
        targetGazeX = THREE.MathUtils.clamp(lx * 0.026, -0.035, 0.035);
        targetGazeY = THREE.MathUtils.clamp(ly * 0.022, -0.035, 0.035);
      }
    }

    const lookDamp = reducedMotion ? 16 : 8.5;
    if (reducedMotion && !lookTarget) {
      lookYawCurrent = 0;
      lookPitchCurrent = 0;
      lookGazeXCurrent = 0;
      lookGazeYCurrent = 0;
    } else {
      lookYawCurrent = THREE.MathUtils.damp(lookYawCurrent, targetLookYaw, lookDamp, safeDt);
      lookPitchCurrent = THREE.MathUtils.damp(lookPitchCurrent, targetLookPitch, lookDamp, safeDt);
      lookGazeXCurrent = THREE.MathUtils.damp(lookGazeXCurrent, targetGazeX, lookDamp, safeDt);
      lookGazeYCurrent = THREE.MathUtils.damp(lookGazeYCurrent, targetGazeY, lookDamp, safeDt);
    }

    headPivot.rotation.x = currentPose.headPitch + lookPitchCurrent;
    headPivot.rotation.y = currentPose.headYaw + animHeadWiggle + lookYawCurrent;
    headPivot.rotation.z = currentPose.headRoll;

    // Antenna spring bounce
    const springSway = reducedMotion
      ? 0
      : Math.sin(elapsed * 4.2) * 0.055 + animHop * 0.75 + walkBob * 1.1;
    leftAntennaPivot.rotation.z = 0.08 + springSway;
    rightAntennaPivot.rotation.z = -0.08 - springSway;

    // Arms & Hands: compatible blend of emotional arm pose + carrying / reaching kinematics + walking swing
    const armWalkSwing = stride * 0.46;
    const elbowWalkFlex = Math.abs(stride) * 0.22;
    const isCarrying = movement?.isCarrying || movement?.armAction === 'carry';
    const isReaching = movement?.armAction === 'reach';
    const isPlacing = movement?.armAction === 'place';

    if (isCarrying) {
      const carryBounce = Math.sin(walkPhase * 2) * 0.02 * walkBlend;
      leftArm.shoulderPivot.rotation.z = 0.42;
      leftArm.shoulderPivot.rotation.x = -0.78 + carryBounce;
      leftArm.elbowPivot.rotation.x = -0.92;

      rightArm.shoulderPivot.rotation.z = -0.42;
      rightArm.shoulderPivot.rotation.x = -0.78 + carryBounce;
      rightArm.elbowPivot.rotation.x = -0.92;
    } else if (isReaching) {
      leftArm.shoulderPivot.rotation.z = 0.24;
      leftArm.shoulderPivot.rotation.x = -1.15;
      leftArm.elbowPivot.rotation.x = -0.25;

      rightArm.shoulderPivot.rotation.z = -0.24;
      rightArm.shoulderPivot.rotation.x = -1.15;
      rightArm.elbowPivot.rotation.x = -0.25;
    } else if (isPlacing) {
      leftArm.shoulderPivot.rotation.z = 0.32;
      leftArm.shoulderPivot.rotation.x = -0.48;
      leftArm.elbowPivot.rotation.x = -0.65;

      rightArm.shoulderPivot.rotation.z = -0.32;
      rightArm.shoulderPivot.rotation.x = -0.48;
      rightArm.elbowPivot.rotation.x = -0.65;
    } else {
      leftArm.shoulderPivot.rotation.z = -currentPose.leftShoulderZ - animWave;
      leftArm.shoulderPivot.rotation.x = currentPose.leftShoulderX + armWalkSwing;
      leftArm.elbowPivot.rotation.x = currentPose.leftElbowX - elbowWalkFlex;

      rightArm.shoulderPivot.rotation.z = -currentPose.rightShoulderZ + animWave;
      rightArm.shoulderPivot.rotation.x = currentPose.rightShoulderX - armWalkSwing;
      rightArm.elbowPivot.rotation.x = currentPose.rightElbowX - elbowWalkFlex;
    }

    // Eyes: Gaze & Pupil scale
    const gx = THREE.MathUtils.clamp(currentPose.gazeX * 0.1 + lookGazeXCurrent, -0.036, 0.036);
    const gy = THREE.MathUtils.clamp(currentPose.gazeY * 0.1 + lookGazeYCurrent, -0.036, 0.036);
    leftEye.pupilGroup.position.set(gx, gy, 0.025);
    rightEye.pupilGroup.position.set(gx, gy, 0.025);
    leftEye.pupilGroup.scale.setScalar(currentPose.pupilScale);
    rightEye.pupilGroup.scale.setScalar(currentPose.pupilScale);

    // Eyelids
    const effectiveUpperClose = Math.min(1, Math.max(currentPose.upperLidClose, blinkAmount));
    const upperAngle = THREE.MathUtils.lerp(-Math.PI * 0.46, 0.05, effectiveUpperClose);
    leftEye.upperLidPivot.rotation.x = upperAngle;
    rightEye.upperLidPivot.rotation.x = upperAngle;
    leftEye.upperLidPivot.rotation.z = -currentPose.upperLidTilt;
    rightEye.upperLidPivot.rotation.z = currentPose.upperLidTilt;

    const lowerAngle = THREE.MathUtils.lerp(
      Math.PI * 0.46,
      Math.PI * 0.12,
      currentPose.lowerLidSmile
    );
    leftEye.lowerLidPivot.rotation.x = lowerAngle;
    rightEye.lowerLidPivot.rotation.x = lowerAngle;

    // Eyebrows
    leftEye.browPivot.position.y = 0.148 + currentPose.browHeight + currentPose.browAsym * 0.5;
    rightEye.browPivot.position.y = 0.148 + currentPose.browHeight - currentPose.browAsym * 0.5;
    leftEye.browPivot.rotation.z = -currentPose.browTilt;
    rightEye.browPivot.rotation.z = currentPose.browTilt;

    // 3D Mouth articulation
    const openAmt = currentPose.mouthOpen;
    if (openAmt > 0.3 && currentPose.mouthWidth < 0.7) {
      mouthCavity.visible = true;
      mouthCavity.scale.set(0.48, 0.52, 1);
      mouthBeads.forEach((bead, i) => {
        const angle = (i / mouthBeadCount) * Math.PI * 2;
        bead.position.set(Math.cos(angle) * 0.042, Math.sin(angle) * 0.044, 0.006);
        bead.scale.setScalar(0.85);
      });
    } else {
      mouthCavity.visible = openAmt > 0.14;
      mouthCavity.scale.set(0.95 * currentPose.mouthWidth, 0.15 + openAmt * 0.75, 1);
      mouthCavity.position.y = currentPose.mouthSmile > 0 ? -0.01 : 0.0;

      const halfSpan = 0.115 * currentPose.mouthWidth;
      mouthBeads.forEach((bead, i) => {
        const u = (i / (mouthBeadCount - 1)) * 2 - 1;
        const curveY = currentPose.mouthSmile * 0.042 * (u * u - 0.35);
        const asymY = currentPose.mouthAsym * 0.018 * u;
        const openDrop = openAmt > 0.15 && i % 2 === 1 ? -openAmt * 0.036 : 0;
        bead.position.set(u * halfSpan, curveY + asymY + openDrop, 0.005);
        bead.scale.setScalar(1.0);
      });
    }

    // Cyan accent glow pulse
    cyanGlowMat.emissiveIntensity =
      currentPose.accentIntensity + (reducedMotion ? 0 : Math.sin(elapsed * 3.0) * 0.12);
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    group: rootGroup,
    carrySocket,
    getCarrySocketWorldPosition: (target = new THREE.Vector3()) => {
      carrySocket.updateWorldMatrix(true, false);
      return carrySocket.getWorldPosition(target);
    },
    update,
    dispose,
  };
}
