/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Lightbulb,
  ArrowUp,
  ArrowDown,
  BookOpen,
  Sparkles,
  X,
  ChevronDown,
  ChevronUp,
  Trash2,
  Layers,
  Volume2,
  VolumeX,
  Target,
} from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../../audio/soundEngine';
import { useByteEmotion } from '../../context/ByteEmotionContext';
import { createByteRobot, type ByteRobotController } from '../../three/createByteRobot';
import {
  CUBE_DIMENSIONS,
  createPuzzleCubeMesh,
  getBlockStyleMeta,
  type PuzzleCubeMeshRecord,
} from '../../three/codeBlockHelpers';
import { isSoftwareWebGL } from '../../three/webglProbe';
import {
  CAMERA_MODE_OPTIONS,
  computeCameraPose,
  type CameraMode,
} from '../../engine/cameraFraming';
import { voiceReader } from '../../services/voiceReader';
import {
  buildSimplifiedMissionSummary,
  SimplifiedMissionCard,
} from '../screens/MissionSummaryScreen';
import type { AdaptiveChallenge, ByteEmotion, StudentState } from '../../types/game';

export interface CodeBlockItem {
  id: string;
  text: string;
  isCorrect: boolean;
  category: string;
  colorIndex: number;
}

export interface GridCoordinate {
  x: number;
  y: number;
  z: number;
}

export interface CubeConnectionInfo {
  px: boolean;
  nx: boolean;
  py: boolean;
  ny: boolean;
  pz: boolean;
  nz: boolean;
}

export interface PlacedSpatialCube {
  blockId: string;
  x: number;
  y: number;
  z: number;
  worldPosition: { x: number; y: number; z: number };
  instructionData: CodeBlockItem;
  connections: CubeConnectionInfo;
}

const PLATFORM_CENTER_X = 0.0;
const PLATFORM_SURFACE_Y = 0.35;
const CUBE_HALF_HEIGHT = CUBE_DIMENSIONS.height * 0.5;
const GRID_PITCH_X = CUBE_DIMENSIONS.width;
const GRID_PITCH_Y = CUBE_DIMENSIONS.height;
const GRID_PITCH_Z = CUBE_DIMENSIONS.depth;

export const GRID_MIN_X = -2;
export const GRID_MAX_X = 2;
export const GRID_MIN_Y = 0;
export const GRID_MAX_Y = 4;
export const GRID_MIN_Z = -1;
export const GRID_MAX_Z = 1;

export type PlacementInvalidReason =
  | 'out_of_bounds'
  | 'occupied'
  | 'unsupported'
  | 'disconnected';

export interface PlacementCandidate {
  coord: GridCoordinate;
  valid: boolean;
  reason?: PlacementInvalidReason;
}

export function toGridKey(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export function gridToWorldPosition(coord: GridCoordinate): { x: number; y: number; z: number } {
  return {
    x: PLATFORM_CENTER_X + coord.x * GRID_PITCH_X,
    y: PLATFORM_SURFACE_Y + CUBE_HALF_HEIGHT + coord.y * GRID_PITCH_Y,
    z: coord.z * GRID_PITCH_Z,
  };
}

export function isWithinGridBounds(coord: GridCoordinate): boolean {
  return (
    coord.x >= GRID_MIN_X &&
    coord.x <= GRID_MAX_X &&
    coord.y >= GRID_MIN_Y &&
    coord.y <= GRID_MAX_Y &&
    coord.z >= GRID_MIN_Z &&
    coord.z <= GRID_MAX_Z
  );
}

export function hasAdjacentPlacedCube(
  coord: GridCoordinate,
  spatialMap: Map<string, PlacedSpatialCube>
): boolean {
  const neighbors: GridCoordinate[] = [
    { x: coord.x + 1, y: coord.y, z: coord.z },
    { x: coord.x - 1, y: coord.y, z: coord.z },
    { x: coord.x, y: coord.y + 1, z: coord.z },
    { x: coord.x, y: coord.y - 1, z: coord.z },
    { x: coord.x, y: coord.y, z: coord.z + 1 },
    { x: coord.x, y: coord.y, z: coord.z - 1 },
  ];
  return neighbors.some((n) => spatialMap.has(toGridKey(n.x, n.y, n.z)));
}

export function validateGridPlacement(
  coord: GridCoordinate,
  spatialMap: Map<string, PlacedSpatialCube>
): PlacementCandidate {
  if (!isWithinGridBounds(coord)) {
    return { coord, valid: false, reason: 'out_of_bounds' };
  }
  if (spatialMap.has(toGridKey(coord.x, coord.y, coord.z))) {
    return { coord, valid: false, reason: 'occupied' };
  }
  if (coord.y > 0 && !spatialMap.has(toGridKey(coord.x, coord.y - 1, coord.z))) {
    return { coord, valid: false, reason: 'unsupported' };
  }
  if (spatialMap.size > 0 && !hasAdjacentPlacedCube(coord, spatialMap)) {
    return { coord, valid: false, reason: 'disconnected' };
  }
  return { coord, valid: true };
}

export function worldPointToPlatformGrid(point: THREE.Vector3): GridCoordinate {
  return {
    x: Math.round((point.x - PLATFORM_CENTER_X) / GRID_PITCH_X) || 0,
    y: 0,
    z: Math.round(point.z / GRID_PITCH_Z) || 0,
  };
}

export function resolveGridCandidateFromRaycast(
  raycaster: THREE.Raycaster,
  spatialMap: Map<string, PlacedSpatialCube>,
  cubeRecords: Map<string, PuzzleCubeMeshRecord>,
  assemblyBase: THREE.Object3D
): { candidate: PlacementCandidate; hitPlacedBlockId?: string } | null {
  let closestCubeHit: {
    distance: number;
    normal: THREE.Vector3;
    placed: PlacedSpatialCube;
  } | null = null;

  const normalMatrix = new THREE.Matrix3();

  for (const placed of spatialMap.values()) {
    const rec = cubeRecords.get(placed.blockId);
    if (!rec) continue;
    const hits = raycaster.intersectObject(rec.bodyMesh, false);
    if (hits.length > 0) {
      const hit = hits[0];
      if (hit.face && (!closestCubeHit || hit.distance < closestCubeHit.distance)) {
        normalMatrix.getNormalMatrix(rec.bodyMesh.matrixWorld);
        const worldNormal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
        closestCubeHit = {
          distance: hit.distance,
          normal: worldNormal,
          placed,
        };
      }
    }
  }

  if (closestCubeHit) {
    const { normal, placed } = closestCubeHit;
    const ax = Math.abs(normal.x);
    const ay = Math.abs(normal.y);
    const az = Math.abs(normal.z);

    let nx = 0;
    let ny = 0;
    let nz = 0;
    if (ay >= ax && ay >= az) {
      ny = normal.y >= 0 ? 1 : -1;
    } else if (ax >= ay && ax >= az) {
      nx = normal.x >= 0 ? 1 : -1;
    } else {
      nz = normal.z >= 0 ? 1 : -1;
    }

    const candidateCoord: GridCoordinate = {
      x: placed.x + nx,
      y: placed.y + ny,
      z: placed.z + nz,
    };

    return {
      candidate: validateGridPlacement(candidateCoord, spatialMap),
      hitPlacedBlockId: placed.blockId,
    };
  }

  const platformHits = raycaster.intersectObject(assemblyBase, false);
  if (platformHits.length > 0) {
    const hit = platformHits[0];
    if (hit.face) {
      normalMatrix.getNormalMatrix(assemblyBase.matrixWorld);
      const worldNormal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
      if (worldNormal.y < 0.5) {
        return null;
      }
    }
    const coord = worldPointToPlatformGrid(hit.point);
    return {
      candidate: validateGridPlacement(coord, spatialMap),
    };
  }

  return null;
}

export const PLATFORM_WAIT_X = -3.85;
export const PLATFORM_WAIT_Z = 0.65;
const RETURN_IDLE_X = -4.25;
const RETURN_IDLE_Z = 2.45;

export function getCollectiblePedestalPosition(idx: number): { x: number; z: number } {
  const isLeftWing = idx % 2 === 0;
  const wingRank = Math.floor(idx / 2);
  const col = Math.floor(wingRank / 2);
  const row = wingRank % 2;
  const x = (isLeftWing ? -1 : 1) * (4.95 + col * 1.55);
  const z = -0.65 + row * 2.15;
  return { x, z };
}

export function isPointOnBuildingPlatform(x: number, z: number): boolean {
  return Math.abs(x - PLATFORM_CENTER_X) <= 3.2 && Math.abs(z) <= 2.1;
}

export function isCubePlacedInSpatialMap(
  spatialMap: Map<string, PlacedSpatialCube>,
  blockId: string
): boolean {
  for (const entry of spatialMap.values()) {
    if (entry.blockId === blockId) return true;
  }
  return false;
}

function findPlacedCubeById(
  spatialMap: Map<string, PlacedSpatialCube>,
  blockId: string
): PlacedSpatialCube | undefined {
  for (const entry of spatialMap.values()) {
    if (entry.blockId === blockId) return entry;
  }
  return undefined;
}

export function commitPlacementTarget({
  actionState,
  carriedBlockId,
  candidate,
  spatialMap,
}: {
  actionState: ByteActionState;
  carriedBlockId: string | null;
  candidate: PlacementCandidate | null;
  spatialMap: Map<string, PlacedSpatialCube>;
}): { accepted: true; targetCoord: GridCoordinate } | { accepted: false } {
  if (actionState !== 'WAITING_FOR_PLACEMENT') {
    return { accepted: false };
  }
  if (!carriedBlockId || isCubePlacedInSpatialMap(spatialMap, carriedBlockId)) {
    return { accepted: false };
  }
  if (!candidate || !candidate.valid) {
    return { accepted: false };
  }
  const revalidated = validateGridPlacement(candidate.coord, spatialMap);
  if (!revalidated.valid) {
    return { accepted: false };
  }
  return {
    accepted: true,
    targetCoord: {
      x: revalidated.coord.x,
      y: revalidated.coord.y,
      z: revalidated.coord.z,
    },
  };
}

function computeConnectionsForCoord(
  coord: GridCoordinate,
  spatialMap: Map<string, PlacedSpatialCube>
): CubeConnectionInfo {
  return {
    px: spatialMap.has(toGridKey(coord.x + 1, coord.y, coord.z)),
    nx: spatialMap.has(toGridKey(coord.x - 1, coord.y, coord.z)),
    py: spatialMap.has(toGridKey(coord.x, coord.y + 1, coord.z)),
    ny: spatialMap.has(toGridKey(coord.x, coord.y - 1, coord.z)),
    pz: spatialMap.has(toGridKey(coord.x, coord.y, coord.z + 1)),
    nz: spatialMap.has(toGridKey(coord.x, coord.y, coord.z - 1)),
  };
}

function refreshSpatialConnections(
  spatialMap: Map<string, PlacedSpatialCube>
): Map<string, PlacedSpatialCube> {
  const updated = new Map<string, PlacedSpatialCube>();
  for (const [key, entry] of spatialMap.entries()) {
    updated.set(key, {
      ...entry,
      connections: computeConnectionsForCoord(
        { x: entry.x, y: entry.y, z: entry.z },
        spatialMap
      ),
    });
  }
  return updated;
}

export function registerPlacedCubeInSpatialState({
  spatialMap,
  logicalOrder,
  blockData,
  coord,
}: {
  spatialMap: Map<string, PlacedSpatialCube>;
  logicalOrder: string[];
  blockData: CodeBlockItem;
  coord: GridCoordinate;
}): {
  registered: boolean;
  nextSpatialMap: Map<string, PlacedSpatialCube>;
  nextLogicalOrder: string[];
} {
  const gridKey = toGridKey(coord.x, coord.y, coord.z);
  if (
    spatialMap.has(gridKey) ||
    isCubePlacedInSpatialMap(spatialMap, blockData.id) ||
    !validateGridPlacement(coord, spatialMap).valid
  ) {
    return {
      registered: false,
      nextSpatialMap: spatialMap,
      nextLogicalOrder: logicalOrder,
    };
  }

  const nextSpatialMap = new Map(spatialMap);
  nextSpatialMap.set(gridKey, {
    blockId: blockData.id,
    x: coord.x,
    y: coord.y,
    z: coord.z,
    worldPosition: gridToWorldPosition(coord),
    instructionData: blockData,
    connections: { px: false, nx: false, py: false, ny: false, pz: false, nz: false },
  });

  const connectedSpatialMap = refreshSpatialConnections(nextSpatialMap);

  const nextLogicalOrder = logicalOrder.includes(blockData.id)
    ? logicalOrder
    : [...logicalOrder, blockData.id];

  return {
    registered: true,
    nextSpatialMap: connectedSpatialMap,
    nextLogicalOrder,
  };
}

export function computeArenaDetourWaypoints(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number
): Array<{ x: number; z: number }> {
  const crossesX =
    (fromX < -3.35 && toX > 3.35) ||
    (fromX > 3.35 && toX < -3.35) ||
    (Math.min(fromX, toX) < -3.2 && Math.max(fromX, toX) > -3.2 && Math.min(fromZ, toZ) < 2.25 && Math.max(fromZ, toZ) > -2.25 && Math.abs(fromX - toX) > 4.2);

  if (crossesX) {
    const frontZ = 2.85;
    return [
      { x: fromX < 0 ? -3.65 : 3.65, z: frontZ },
      { x: toX < 0 ? -3.65 : 3.65, z: frontZ },
      { x: toX, z: toZ },
    ];
  }
  return [{ x: toX, z: toZ }];
}

export function resolveApproachPath(
  startPos: { x: number; z: number },
  targetCoord: GridCoordinate,
  spatialMap: Map<string, PlacedSpatialCube>
): Array<{ x: number; z: number }> {
  const MIN_LX = -3;
  const MAX_LX = 3;
  const MIN_LZ = -2;
  const MAX_LZ = 2;

  const toWorld = (gx: number, gz: number) => ({
    x: PLATFORM_CENTER_X + gx * GRID_PITCH_X,
    z: gz * GRID_PITCH_Z,
  });

  const startGx = THREE.MathUtils.clamp(
    Math.round((startPos.x - PLATFORM_CENTER_X) / GRID_PITCH_X),
    MIN_LX,
    MAX_LX
  );
  const startGz = THREE.MathUtils.clamp(Math.round(startPos.z / GRID_PITCH_Z), MIN_LZ, MAX_LZ);

  const isBlocked = (gx: number, gz: number) =>
    spatialMap.has(toGridKey(gx, 0, gz)) || (gx === targetCoord.x && gz === targetCoord.z);

  const rawGoals: Array<{ gx: number; gz: number }> = [
    { gx: targetCoord.x - 1, gz: targetCoord.z },
    { gx: targetCoord.x, gz: targetCoord.z + 1 },
    { gx: targetCoord.x, gz: targetCoord.z - 1 },
    { gx: targetCoord.x + 1, gz: targetCoord.z },
  ].filter(
    (g) =>
      g.gx >= MIN_LX &&
      g.gx <= MAX_LX &&
      g.gz >= MIN_LZ &&
      g.gz <= MAX_LZ &&
      !isBlocked(g.gx, g.gz)
  );

  const targetWorld = gridToWorldPosition(targetCoord);
  const goalSet = new Set(rawGoals.map((g) => `${g.gx},${g.gz}`));

  const bfsToGoals = (goals: Set<string>): Array<{ gx: number; gz: number }> | null => {
    const startKey = `${startGx},${startGz}`;
    const queue: Array<{ gx: number; gz: number }> = [{ gx: startGx, gz: startGz }];
    const parent = new Map<string, string | null>([[startKey, null]]);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let foundKey: string | null = null;
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const currKey = `${curr.gx},${curr.gz}`;
      if (goals.has(currKey)) {
        foundKey = currKey;
        break;
      }
      for (const [dx, dz] of dirs) {
        const nx = curr.gx + dx;
        const nz = curr.gz + dz;
        if (nx < MIN_LX || nx > MAX_LX || nz < MIN_LZ || nz > MAX_LZ) continue;
        const nKey = `${nx},${nz}`;
        if (parent.has(nKey) || isBlocked(nx, nz)) continue;
        parent.set(nKey, currKey);
        queue.push({ gx: nx, gz: nz });
      }
    }

    if (!foundKey) return null;
    const cells: Array<{ gx: number; gz: number }> = [];
    let cur: string | null = foundKey;
    while (cur) {
      const [gxStr, gzStr] = cur.split(',');
      cells.push({ gx: Number(gxStr), gz: Number(gzStr) });
      cur = parent.get(cur) ?? null;
    }
    cells.reverse();
    return cells;
  };

  let cellPath = goalSet.size > 0 ? bfsToGoals(goalSet) : null;

  if (!cellPath) {
    let bestCell: { gx: number; gz: number } | null = null;
    let bestDist = Infinity;
    for (let gx = MIN_LX; gx <= MAX_LX; gx++) {
      for (let gz = MIN_LZ; gz <= MAX_LZ; gz++) {
        if (isBlocked(gx, gz)) continue;
        const w = toWorld(gx, gz);
        const d = Math.hypot(w.x - targetWorld.x, w.z - targetWorld.z);
        if (d < bestDist) {
          bestDist = d;
          bestCell = { gx, gz };
        }
      }
    }
    if (bestCell) {
      cellPath = bfsToGoals(new Set([`${bestCell.gx},${bestCell.gz}`]));
    }
  }

  if (!cellPath || cellPath.length === 0) {
    return [{ x: Math.max(-3.6, targetWorld.x - 1.35), z: targetWorld.z }];
  }

  const waypoints = cellPath.slice(1).map((c) => toWorld(c.gx, c.gz));
  if (waypoints.length === 0) {
    const only = toWorld(cellPath[0].gx, cellPath[0].gz);
    waypoints.push(only);
  }

  const last = waypoints[waypoints.length - 1];
  const dx = targetWorld.x - last.x;
  const dz = targetWorld.z - last.z;
  const dist = Math.hypot(dx, dz);
  if (dist > 1.04) {
    const nudge = Math.min(0.22, dist - 1.0);
    waypoints[waypoints.length - 1] = {
      x: last.x + (dx / dist) * nudge,
      z: last.z + (dz / dist) * nudge,
    };
  }

  return waypoints;
}

export function resolveReturnPath(
  startPos: { x: number; z: number },
  spatialMap: Map<string, PlacedSpatialCube>
): Array<{ x: number; z: number }> {
  const MIN_LX = -3;
  const MAX_LX = 3;
  const MIN_LZ = -2;
  const MAX_LZ = 2;

  const toWorld = (gx: number, gz: number) => ({
    x: PLATFORM_CENTER_X + gx * GRID_PITCH_X,
    z: gz * GRID_PITCH_Z,
  });

  const startGx = THREE.MathUtils.clamp(
    Math.round((startPos.x - PLATFORM_CENTER_X) / GRID_PITCH_X),
    MIN_LX,
    MAX_LX
  );
  const startGz = THREE.MathUtils.clamp(Math.round(startPos.z / GRID_PITCH_Z), MIN_LZ, MAX_LZ);

  const isBlocked = (gx: number, gz: number) => spatialMap.has(toGridKey(gx, 0, gz));
  const goalKey = '-3,1';

  const startKey = `${startGx},${startGz}`;
  const queue: Array<{ gx: number; gz: number }> = [{ gx: startGx, gz: startGz }];
  const parent = new Map<string, string | null>([[startKey, null]]);
  const dirs = [
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 0],
  ];

  let found = false;
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currKey = `${curr.gx},${curr.gz}`;
    if (currKey === goalKey) {
      found = true;
      break;
    }
    for (const [dx, dz] of dirs) {
      const nx = curr.gx + dx;
      const nz = curr.gz + dz;
      if (nx < MIN_LX || nx > MAX_LX || nz < MIN_LZ || nz > MAX_LZ) continue;
      const nKey = `${nx},${nz}`;
      if (parent.has(nKey) || isBlocked(nx, nz)) continue;
      parent.set(nKey, currKey);
      queue.push({ gx: nx, gz: nz });
    }
  }

  const waypoints: Array<{ x: number; z: number }> = [];
  if (found) {
    const cells: Array<{ gx: number; gz: number }> = [];
    let cur: string | null = goalKey;
    while (cur) {
      const [gxStr, gzStr] = cur.split(',');
      cells.push({ gx: Number(gxStr), gz: Number(gzStr) });
      cur = parent.get(cur) ?? null;
    }
    cells.reverse();
    cells.slice(1).forEach((c) => waypoints.push(toWorld(c.gx, c.gz)));
  }

  waypoints.push({ x: RETURN_IDLE_X, z: RETURN_IDLE_Z });
  return waypoints;
}

interface Challenge3DAdventureProps {
  levelId: number;
  challenge: AdaptiveChallenge;
  worldMeta: { code: string; name: string; topic: string; id: number };
  levelMeta: { title: string; summary: string };
  studentState: StudentState;
  reducedMotion: boolean;
  screenReaderSupport?: boolean;
  simplifiedInstructions: boolean;
  stepByStepMode: boolean;
  repeatableExplanations: boolean;
  ambientGlow: boolean;
  nonEssentialMotion: boolean;
  loadingHint?: boolean;
  usedHintsCount?: number;
  attemptResetEpoch?: number;
  onSuccess: () => void;
  onAttemptRecorded: (isCorrect: boolean, submitted: string, errorCategory?: string) => void;
  onRequestHint: (currentCode?: string) => void;
  onBackToMaze: () => void;
  onSwitchToClassic?: () => void;
}

const isSoftwareGl = isSoftwareWebGL();

// Byte autonomous movement and action state machine
export type ByteActionState =
  | 'IDLE'
  | 'LOOKING_AT_TARGET'
  | 'WALKING_TO_CUBE'
  | 'STOPPING'
  | 'PICKING_UP'
  | 'TURNING_TO_PLATFORM'
  | 'WALKING_TO_PLATFORM'
  | 'WAITING_FOR_PLACEMENT'
  | 'WALKING_TO_SELECTED_POSITION'
  | 'PLACING_CUBE'
  | 'RETURNING_TO_IDLE';

export function Challenge3DAdventure({
  levelId,
  challenge,
  worldMeta,
  levelMeta,
  studentState: _studentState,
  reducedMotion,
  screenReaderSupport = false,
  simplifiedInstructions,
  stepByStepMode: _stepByStepMode,
  repeatableExplanations: _repeatableExplanations,
  ambientGlow,
  nonEssentialMotion,
  loadingHint = false,
  usedHintsCount = 0,
  attemptResetEpoch = 0,
  onSuccess,
  onAttemptRecorded,
  onRequestHint,
  onBackToMaze,
  onSwitchToClassic,
}: Challenge3DAdventureProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const { emotion, triggerEmotion } = useByteEmotion();

  const correctLines = useMemo(
    () =>
      challenge.codeSnippet
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0 && !l.startsWith('//')),
    [challenge.codeSnippet]
  );

  const availableBlocks = useMemo(() => {
    const correctItems = correctLines.map((line, idx) => ({
      id: `correct-${challenge.id}-${idx}`,
      text: line,
      isCorrect: true,
      category: getBlockStyleMeta(line, true, false).category,
    }));

    const fallbackDistractors = [
      challenge.concept === 'variables'
        ? 'let errorVal = "invalid";'
        : challenge.concept === 'conditions'
        ? 'if (false)'
        : challenge.concept === 'loops'
        ? 'let loopCount = 999;'
        : 'return undefined;',
      challenge.concept === 'variables'
        ? 'x = x + unknown;'
        : challenge.concept === 'conditions'
        ? 'else { return null; }'
        : challenge.concept === 'loops'
        ? 'break;'
        : 'let localScope = 0;',
    ];

    const distractorTexts =
      challenge.distractors && challenge.distractors.length > 0
        ? challenge.distractors
        : fallbackDistractors;

    const distractors = distractorTexts.map((text, idx) => ({
      id: `dist-${challenge.id}-${idx + 1}`,
      text,
      isCorrect: false,
      category: 'distractor',
    }));

    const combined = [...correctItems, ...distractors];
    const shift = (levelId + challenge.id.length) % combined.length;
    const rotated = [...combined.slice(shift), ...combined.slice(0, shift)];
    return rotated.map((item, colorIdx) => ({
      ...item,
      colorIndex: colorIdx,
    }));
  }, [challenge, correctLines, levelId]);

  // Physical 3D Spatial Placement Map (keyed by "x,y,z" grid coordinate)
  const [spatialPlacedCubes, setSpatialPlacedCubes] = useState<Map<string, PlacedSpatialCube>>(
    () => new Map()
  );
  // Separate Logical Execution Order (independent of physical 3D grid coordinates)
  const [logicalExecutionOrder, setLogicalExecutionOrder] = useState<string[]>([]);
  const [selectedPlacedCubeId, setSelectedPlacedCubeId] = useState<string | null>(null);
  const [selectedTargetCoord, setSelectedTargetCoord] = useState<GridCoordinate | null>(null);
  const [hoveredPlacement, setHoveredPlacement] = useState<PlacementCandidate | null>(null);
  const [showInstructionsModal, setShowInstructionsModal] = useState<boolean>(false);
  const [executionResult, setExecutionResult] = useState<{
    success: boolean;
    message: string;
    output?: string;
    incorrectBlockIds?: string[];
  } | null>(null);
  const [worldActivated, setWorldActivated] = useState(false);
  const [selectedBlockNearby, setSelectedBlockNearby] = useState<CodeBlockItem | null>(null);
  const [byteActionState, setByteActionState] = useState<ByteActionState>('IDLE');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showAccessibleDrawer, setShowAccessibleDrawer] = useState(screenReaderSupport);
  const [cameraMode, setCameraMode] = useState<CameraMode>('OVERVIEW');
  const [hudSoundOn, setHudSoundOn] = useState<boolean>(() => soundEngine.isSoundEnabled());
  const [readerMuted, setReaderMuted] = useState<boolean>(() => voiceReader.isMuted());

  const emotionRef = useRef<ByteEmotion>(emotion);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const ambientGlowRef = useRef<boolean>(ambientGlow);
  const nonEssentialMotionRef = useRef<boolean>(nonEssentialMotion);
  const cameraModeRef = useRef<CameraMode>(cameraMode);
  const screenReaderRef = useRef<boolean>(screenReaderSupport);
  emotionRef.current = emotion;
  reducedMotionRef.current = reducedMotion;
  ambientGlowRef.current = ambientGlow;
  nonEssentialMotionRef.current = nonEssentialMotion;
  cameraModeRef.current = cameraMode;
  screenReaderRef.current = screenReaderSupport;

  const spatialPlacedCubesRef = useRef<Map<string, PlacedSpatialCube>>(spatialPlacedCubes);
  spatialPlacedCubesRef.current = spatialPlacedCubes;

  const logicalExecutionOrderRef = useRef<string[]>(logicalExecutionOrder);
  logicalExecutionOrderRef.current = logicalExecutionOrder;

  const worldActivatedRef = useRef<boolean>(worldActivated);
  worldActivatedRef.current = worldActivated;

  const executionResultRef = useRef(executionResult);
  executionResultRef.current = executionResult;

  const selectedPlacedCubeIdRef = useRef<string | null>(selectedPlacedCubeId);
  selectedPlacedCubeIdRef.current = selectedPlacedCubeId;

  const selectedTargetCoordRef = useRef<GridCoordinate | null>(selectedTargetCoord);
  selectedTargetCoordRef.current = selectedTargetCoord;

  const hasCompletedRef = useRef<boolean>(false);
  const successTimerRef = useRef<number | null>(null);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const keysPressedRef = useRef<{ [key: string]: boolean }>({});
  const commandTargetCubeRef = useRef<string | null>(null);
  const resetEpochRef = useRef<number>(0);
  const byteActionStateRef = useRef<ByteActionState>(byteActionState);
  byteActionStateRef.current = byteActionState;

  const speakIfScreenReaderEnabled = useCallback((key: string, text: string) => {
    if (!screenReaderRef.current) return;
    voiceReader.announce(key, text, { dedupeWindowMs: 1100 });
  }, []);

  useEffect(() => {
    return voiceReader.subscribeMuted((m) => setReaderMuted(m));
  }, []);

  const handleCommandPickCube = useCallback(
    (blockId: string) => {
      if (worldActivatedRef.current || hasCompletedRef.current) return;
      if (isCubePlacedInSpatialMap(spatialPlacedCubesRef.current, blockId)) return;
      if (byteActionStateRef.current !== 'IDLE' || commandTargetCubeRef.current) return;
      commandTargetCubeRef.current = blockId;
      soundEngine.play('selectCube');
      const block = availableBlocks.find((b) => b.id === blockId);
      if (block) {
        speakIfScreenReaderEnabled(
          `pick:${blockId}`,
          `Byte is picking up cube: ${block.text}.`
        );
      }
    },
    [availableBlocks, speakIfScreenReaderEnabled]
  );

  const handleRemovePlacedCube = useCallback(
    (blockId: string) => {
      soundEngine.play('remove');
      setExecutionResult(null);
      const removedBlock = availableBlocks.find((b) => b.id === blockId);
      setSpatialPlacedCubes((prev) => {
        const next = new Map(prev);
        for (const [key, entry] of next.entries()) {
          if (entry.blockId === blockId) {
            next.delete(key);
          }
        }
        return refreshSpatialConnections(next);
      });
      setLogicalExecutionOrder((prev) => prev.filter((id) => id !== blockId));
      setSelectedPlacedCubeId((curr) => (curr === blockId ? null : curr));
      if (removedBlock) {
        speakIfScreenReaderEnabled(
          `remove:${blockId}`,
          `Removed cube ${removedBlock.text} from the platform.`
        );
      }
    },
    [availableBlocks, speakIfScreenReaderEnabled]
  );

  const handleMoveLogicalStep = useCallback((blockId: string, direction: 'up' | 'down') => {
    soundEngine.play('click');
    setExecutionResult(null);
    // Reorders only logicalExecutionOrder; physical (x, y, z) coordinates in spatialPlacedCubes remain unchanged.
    setLogicalExecutionOrder((prev) => {
      const index = prev.indexOf(blockId);
      if (index === -1) return prev;
      const targetIdx = direction === 'up' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    });
    setSelectedPlacedCubeId(blockId);
  }, []);

  const handleClearPlatform = useCallback(() => {
    soundEngine.play('reset');
    resetEpochRef.current += 1;
    commandTargetCubeRef.current = null;
    setExecutionResult(null);
    setSpatialPlacedCubes(new Map());
    setLogicalExecutionOrder([]);
    setSelectedPlacedCubeId(null);
    setSelectedTargetCoord(null);
    setHoveredPlacement(null);
  }, []);

  const handleExecuteCode = useCallback(() => {
    if (worldActivatedRef.current || hasCompletedRef.current) return;
    soundEngine.play('execute');

    // Program execution evaluates logicalExecutionOrder independently of physical (x, y, z) coordinates.
    const constructedBlocks = logicalExecutionOrderRef.current
      .map((id) => {
        const spatialEntry = findPlacedCubeById(spatialPlacedCubesRef.current, id);
        return spatialEntry?.instructionData ?? availableBlocks.find((b) => b.id === id);
      })
      .filter((b): b is CodeBlockItem => Boolean(b));

    const constructedLines = constructedBlocks.map((b) => b.text);

    const incorrectBlockIds: string[] = [];
    constructedBlocks.forEach((b, idx) => {
      if (!b.isCorrect || correctLines[idx] !== b.text) {
        incorrectBlockIds.push(b.id);
      }
    });

    const isOrderCorrect =
      correctLines.length === constructedLines.length && incorrectBlockIds.length === 0;

    if (isOrderCorrect) {
      hasCompletedRef.current = true;
      soundEngine.play('levelComplete');
      triggerEmotion('CELEBRATING', {
        message: 'MISSION CLEAR! World reactor activated successfully!',
        durationMs: 4000,
      });
      const successMsg = challenge.expectedBehavior
        ? `Verified! ${challenge.expectedBehavior}`
        : 'Verified! All statements executed in exact logical sequence.';
      setExecutionResult({
        success: true,
        message: successMsg,
        output: `Executed successfully for ${challenge.title}.`,
        incorrectBlockIds: [],
      });
      setWorldActivated(true);
      onAttemptRecorded(true, constructedLines.join('\n'));
      speakIfScreenReaderEnabled('exec-success', `Execution succeeded! ${successMsg}`);
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = window.setTimeout(
        () => {
          successTimerRef.current = null;
          soundEngine.play('levelUnlock');
          onSuccessRef.current();
        },
        reducedMotionRef.current ? 180 : 900
      );
    } else {
      soundEngine.play('gentleHint', { category: 'incorrect', text: 'Not quite. Check cube arrangement.' });
      triggerEmotion('THINKING', {
        message: 'Let’s check the logical instruction sequence and remove any distractors.',
        durationMs: 3000,
      });
      const hasDistractor = constructedBlocks.some((b) => !b.isCorrect);
      const countMismatch = constructedLines.length !== correctLines.length;
      const hintMsg = hasDistractor
        ? 'Distractor cube detected (highlighted in red). Click the cube on the platform to remove it.'
        : countMismatch
        ? `Assembly incomplete: Expected ${correctLines.length} programming cubes, currently placed ${constructedLines.length}.`
        : 'Statement sequence is incorrect. Adjust the logical execution order or inspect placed cubes.';
      setExecutionResult({
        success: false,
        message: hintMsg,
        incorrectBlockIds,
      });
      speakIfScreenReaderEnabled('exec-fail', `Not quite right. ${hintMsg}`);
      onAttemptRecorded(false, constructedLines.join('\n'), challenge.defaultErrorCategory);
    }
  }, [availableBlocks, challenge, correctLines, onAttemptRecorded, speakIfScreenReaderEnabled, triggerEmotion]);

  useEffect(() => {
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
      successTimerRef.current = null;
    }
    hasCompletedRef.current = false;
    resetEpochRef.current += 1;
    setSpatialPlacedCubes(new Map());
    setLogicalExecutionOrder([]);
    setSelectedPlacedCubeId(null);
    setSelectedTargetCoord(null);
    setHoveredPlacement(null);
    setExecutionResult(null);
    setWorldActivated(false);
    setSelectedBlockNearby(null);
    commandTargetCubeRef.current = null;
  }, [levelId, challenge.id, attemptResetEpoch]);

  useEffect(() => {
    if (selectedTargetCoord && !validateGridPlacement(selectedTargetCoord, spatialPlacedCubes).valid) {
      setSelectedTargetCoord(null);
    }
  }, [selectedTargetCoord, spatialPlacedCubes]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
        successTimerRef.current = null;
      }
      voiceReader.stop();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      keysPressedRef.current[e.key.toLowerCase()] = true;
      keysPressedRef.current[e.key] = true;

      if (e.key === 'Enter' && selectedBlockNearby && byteActionStateRef.current === 'IDLE') {
        e.preventDefault();
        handleCommandPickCube(selectedBlockNearby.id);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.key.toLowerCase()] = false;
      keysPressedRef.current[e.key] = false;
    };

    const handleBlur = () => {
      keysPressedRef.current = {};
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [handleCommandPickCube, selectedBlockNearby]);

  useEffect(() => {
    if (!showInstructionsModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowInstructionsModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showInstructionsModal]);

  // Main 3D Scene Initialization
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let timeoutId = 0;

    let viewportWidth = container.clientWidth || 960;
    let viewportHeight = container.clientHeight || 640;
    const width = viewportWidth;
    const height = viewportHeight;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#171A20');
    scene.fog = new THREE.FogExp2('#171A20', 0.026);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const initialPose = computeCameraPose({
      mode: cameraModeRef.current,
      viewportWidth,
      viewportHeight,
      platformX: PLATFORM_CENTER_X,
      bytePos: { x: 0, y: 0, z: 2.3 },
      stackMaxY: 0,
    });
    const camera = new THREE.PerspectiveCamera(initialPose.fov, width / height, 0.1, 75);
    camera.position.set(initialPose.position.x, initialPose.position.y, initialPose.position.z);
    const cameraLookTarget = new THREE.Vector3(
      initialPose.target.x,
      initialPose.target.y,
      initialPose.target.z
    );
    camera.lookAt(cameraLookTarget);

    const worldColor =
      worldMeta.id === 1
        ? '#0076AD'
        : worldMeta.id === 2
        ? '#8064C9'
        : worldMeta.id === 3
        ? '#0EA5E9'
        : '#6366F1';

    // 3-Point Studio + World Rig
    const hemiLight = new THREE.HemisphereLight('#F1F5F9', '#171A20', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.45);
    keyLight.position.set(6, 12, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const worldFillLight = new THREE.DirectionalLight(worldColor, 1.2);
    worldFillLight.position.set(-8, 9, -6);
    scene.add(worldFillLight);

    const disposables: {
      geometries: THREE.BufferGeometry[];
      materials: THREE.Material[];
      textures: THREE.Texture[];
    } = { geometries: [], materials: [], textures: [] };

    // Arena Floor
    const floorGeo = new THREE.BoxGeometry(26, 0.6, 26);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#1A1E26',
      roughness: 0.5,
      metalness: 0.35,
    });
    disposables.geometries.push(floorGeo);
    disposables.materials.push(floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.3;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const grid = new THREE.GridHelper(26, 26, worldColor, '#252B37');
    grid.position.y = 0.005;
    scene.add(grid);

    // Perimeter Barriers
    const barrierMat = new THREE.MeshStandardMaterial({
      color: worldColor,
      emissive: worldColor,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.7,
    });
    disposables.materials.push(barrierMat);
    const barrierGeo = new THREE.BoxGeometry(26, 0.25, 0.15);
    disposables.geometries.push(barrierGeo);
    const northBarrier = new THREE.Mesh(barrierGeo, barrierMat);
    northBarrier.position.set(0, 0.12, -13);
    const southBarrier = new THREE.Mesh(barrierGeo, barrierMat);
    southBarrier.position.set(0, 0.12, 13);
    const sideBarrierGeo = new THREE.BoxGeometry(0.15, 0.25, 26);
    disposables.geometries.push(sideBarrierGeo);
    const eastBarrier = new THREE.Mesh(sideBarrierGeo, barrierMat);
    eastBarrier.position.set(13, 0.12, 0);
    const westBarrier = new THREE.Mesh(sideBarrierGeo, barrierMat);
    westBarrier.position.set(-13, 0.12, 0);
    scene.add(northBarrier, southBarrier, eastBarrier, westBarrier);

    // 3D Physical Spatial Building Platform (FRONT & CENTER of main gameplay stage)
    const platformX = PLATFORM_CENTER_X;
    const platformWidth = 6.4;
    const platformLength = 4.2;

    const assemblyBaseGeo = new THREE.BoxGeometry(platformWidth, PLATFORM_SURFACE_Y, platformLength);
    const assemblyBaseMat = new THREE.MeshPhysicalMaterial({
      color: '#1C222E',
      roughness: 0.45,
      metalness: 0.4,
      clearcoat: 0.3,
    });
    disposables.geometries.push(assemblyBaseGeo);
    disposables.materials.push(assemblyBaseMat);
    const assemblyBase = new THREE.Mesh(assemblyBaseGeo, assemblyBaseMat);
    assemblyBase.position.set(platformX, PLATFORM_SURFACE_Y * 0.5, 0);
    assemblyBase.receiveShadow = !isSoftwareGl;
    assemblyBase.castShadow = !isSoftwareGl;
    scene.add(assemblyBase);

    // Platform Edge Trim
    const trimGeo = new THREE.BoxGeometry(platformWidth + 0.16, 0.08, platformLength + 0.16);
    const trimMat = new THREE.MeshStandardMaterial({
      color: worldColor,
      emissive: worldColor,
      emissiveIntensity: 0.55,
      roughness: 0.3,
    });
    disposables.geometries.push(trimGeo);
    disposables.materials.push(trimMat);
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.position.set(platformX, 0.04, 0);
    scene.add(trimMesh);

    // Spatial Grid Overlay on Building Platform (aligned 1:1 with GRID_PITCH_X/Z = 1.18)
    const platformGrid = new THREE.GridHelper(GRID_PITCH_X * 5, 5, '#38BDF8', '#253044');
    platformGrid.position.set(platformX, PLATFORM_SURFACE_Y + 0.006, 0);
    platformGrid.scale.z = 3 / 5;
    scene.add(platformGrid);

    // World Execution Reactor directly behind the center structure
    const reactorZ = -platformLength * 0.5 - 1.35;
    const reactorBaseGeo = new THREE.CylinderGeometry(1.5, 1.8, 0.48, 32);
    const reactorMat = new THREE.MeshPhysicalMaterial({
      color: worldColor,
      emissive: worldColor,
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.6,
      clearcoat: 0.4,
    });
    disposables.geometries.push(reactorBaseGeo);
    disposables.materials.push(reactorMat);
    const reactorBase = new THREE.Mesh(reactorBaseGeo, reactorMat);
    reactorBase.position.set(platformX, 0.24, reactorZ);
    reactorBase.receiveShadow = !isSoftwareGl;
    reactorBase.castShadow = !isSoftwareGl;
    scene.add(reactorBase);

    const crystalGeo = new THREE.OctahedronGeometry(0.68, 1);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      emissive: worldColor,
      emissiveIntensity: 1.0,
      roughness: 0.15,
      metalness: 0.2,
    });
    disposables.geometries.push(crystalGeo);
    disposables.materials.push(crystalMat);
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
    crystalMesh.position.set(platformX, 1.15, reactorZ);
    scene.add(crystalMesh);

    const ringGeo = new THREE.TorusGeometry(1.1, 0.075, 16, 32);
    disposables.geometries.push(ringGeo);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    disposables.materials.push(ringMat);
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.set(platformX, 1.15, reactorZ);
    ringMesh.rotation.x = Math.PI * 0.5;
    scene.add(ringMesh);

    const conduitGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.4, 12);
    conduitGeo.rotateX(Math.PI * 0.5);
    disposables.geometries.push(conduitGeo);
    const conduitMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.7,
      roughness: 0.3,
    });
    disposables.materials.push(conduitMat);
    const conduit = new THREE.Mesh(conduitGeo, conduitMat);
    conduit.position.set(platformX, 0.42, -platformLength * 0.5 - 0.55);
    scene.add(conduit);

    // Glowing World Reactor Energy Beam (activates on successful execution)
    const beamGeo = new THREE.CylinderGeometry(0.55, 0.95, 16, 24, 1, true);
    beamGeo.translate(0, 8, 0);
    disposables.geometries.push(beamGeo);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#4ADE80',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    disposables.materials.push(beamMat);
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.set(platformX, 1.2, reactorZ);
    scene.add(beamMesh);

    // Byte Robot
    const byteRobot: ByteRobotController = createByteRobot();
    const bytePos = { x: RETURN_IDLE_X, y: 0, z: RETURN_IDLE_Z };
    const byteVel = { x: 0, z: 0 };
    let byteHeading = 0;
    byteRobot.group.position.set(bytePos.x, bytePos.y, bytePos.z);
    scene.add(byteRobot.group);

    // 3D Interlocking Puzzle Cubes on Flanking Wing Pedestals (distinct color per cube, front faces aimed at camera)
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const cubeRecords = new Map<string, PuzzleCubeMeshRecord>();
    const pedestalRecords: THREE.Mesh[] = [];

    const pedestalGeo = new THREE.CylinderGeometry(0.76, 0.84, 0.22, 24);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#1A202C',
      roughness: 0.5,
      metalness: 0.3,
    });
    disposables.geometries.push(pedestalGeo);
    disposables.materials.push(pedestalMat);

    availableBlocks.forEach((block, idx) => {
      const { x: px, z: pz } = getCollectiblePedestalPosition(idx);

      const ped = new THREE.Mesh(pedestalGeo, pedestalMat);
      ped.position.set(px, 0.11, pz);
      ped.receiveShadow = !isSoftwareGl;
      scene.add(ped);
      pedestalRecords.push(ped);

      const cube = createPuzzleCubeMesh({
        blockId: block.id,
        text: block.text,
        isCorrect: block.isCorrect,
        maxAnisotropy: maxAniso,
        colorIndex: block.colorIndex,
      });

      cube.group.position.set(px, 0.72, pz);
      cube.group.rotation.set(0, 0, 0);
      scene.add(cube.group);
      cubeRecords.set(block.id, cube);
    });

    // Translucent 3D Ghost Preview Cube (never added to spatialPlacedCubes and non-raycastable)
    const ghostCube = createPuzzleCubeMesh({
      blockId: '__ghost_preview__',
      text: 'GRID PREVIEW',
      isCorrect: true,
      maxAnisotropy: maxAniso,
    });
    ghostCube.group.visible = false;
    ghostCube.group.traverse((obj) => {
      obj.raycast = () => {};
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.45;
          m.depthWrite = false;
        });
      }
    });
    scene.add(ghostCube.group);

    const updateGhostVisual = (valid: boolean, glow: boolean) => {
      const haloMat = ghostCube.haloMesh.material as THREE.MeshBasicMaterial;
      ghostCube.haloMesh.visible = true;
      if (valid) {
        ghostCube.bodyMaterial.color.set('#38BDF8');
        ghostCube.bodyMaterial.emissive.set('#4ADE80');
        ghostCube.bodyMaterial.emissiveIntensity = glow ? 0.75 : 0.45;
        ghostCube.bodyMaterial.opacity = 0.48;
        haloMat.color.set('#4ADE80');
        haloMat.opacity = 0.28;
      } else {
        ghostCube.bodyMaterial.color.set('#EF4444');
        ghostCube.bodyMaterial.emissive.set('#C65F68');
        ghostCube.bodyMaterial.emissiveIntensity = glow ? 0.85 : 0.55;
        ghostCube.bodyMaterial.opacity = 0.42;
        haloMat.color.set('#EF4444');
        haloMat.opacity = 0.36;
      }
    };

    const selectedMarkerGeo = new THREE.RingGeometry(0.44, 0.56, 24);
    selectedMarkerGeo.rotateX(-Math.PI * 0.5);
    disposables.geometries.push(selectedMarkerGeo);
    const selectedMarkerMat = new THREE.MeshBasicMaterial({
      color: '#4ADE80',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    disposables.materials.push(selectedMarkerMat);
    const selectedMarkerMesh = new THREE.Mesh(selectedMarkerGeo, selectedMarkerMat);
    selectedMarkerMesh.raycast = () => {};
    selectedMarkerMesh.visible = false;
    scene.add(selectedMarkerMesh);

    const tempGhostVec = new THREE.Vector3();
    const placeStartPos = new THREE.Vector3();
    const placeTargetVec = new THREE.Vector3();

    let currentActionState: ByteActionState = 'IDLE';
    let targetCubeId: string | null = null;
    let committedTargetCoord: GridCoordinate | null = null;
    let committedApproachPath: Array<{ x: number; z: number }> = [];
    let transitWaypoints: Array<{ x: number; z: number }> = [];
    let currentHoveredCandidate: PlacementCandidate | null = null;
    let lastHoverSignature = '';
    let carriedCubeRecord: PuzzleCubeMeshRecord | null = null;
    let stateTimer = 0;
    let localResetEpoch = resetEpochRef.current;

    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();

    const syncHoveredCandidate = (nextCandidate: PlacementCandidate | null) => {
      currentHoveredCandidate = nextCandidate;
      const sig = nextCandidate
        ? `${nextCandidate.coord.x},${nextCandidate.coord.y},${nextCandidate.coord.z}:${nextCandidate.valid}:${nextCandidate.reason ?? ''}`
        : '';
      if (sig !== lastHoverSignature) {
        lastHoverSignature = sig;
        setHoveredPlacement(nextCandidate);
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      if (disposed || e.button !== 0 || worldActivatedRef.current || hasCompletedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouseNdc, camera);
      const currentSpatialMap = spatialPlacedCubesRef.current;

      // Only initiate cube pickup when Byte is IDLE and not carrying a cube
      if (currentActionState === 'IDLE' && !carriedCubeRecord) {
        for (const [id, rec] of cubeRecords.entries()) {
          if (isCubePlacedInSpatialMap(currentSpatialMap, id)) {
            continue;
          }
          const intersects = raycaster.intersectObject(rec.bodyMesh, false);
          if (intersects.length > 0) {
            handleCommandPickCube(id);
            return;
          }
        }
      }

      const rayResult = resolveGridCandidateFromRaycast(
        raycaster,
        currentSpatialMap,
        cubeRecords,
        assemblyBase
      );

      if (rayResult) {
        syncHoveredCandidate(rayResult.candidate);

        if (currentActionState === 'WAITING_FOR_PLACEMENT' && carriedCubeRecord) {
          const decision = commitPlacementTarget({
            actionState: currentActionState,
            carriedBlockId: carriedCubeRecord.blockId,
            candidate: rayResult.candidate,
            spatialMap: currentSpatialMap,
          });

          if (decision.accepted) {
            committedTargetCoord = decision.targetCoord;
            committedApproachPath = resolveApproachPath(
              { x: bytePos.x, z: bytePos.z },
              decision.targetCoord,
              currentSpatialMap
            );
            selectedTargetCoordRef.current = decision.targetCoord;
            setSelectedTargetCoord(decision.targetCoord);
            currentActionState = 'WALKING_TO_SELECTED_POSITION';
            stateTimer = 0;
            setByteActionState('WALKING_TO_SELECTED_POSITION');
            soundEngine.play('click');
          } else if (rayResult.hitPlacedBlockId) {
            setSelectedPlacedCubeId(rayResult.hitPlacedBlockId);
          }
        } else if (currentActionState === 'IDLE' && rayResult.hitPlacedBlockId) {
          // Clicking an existing placed cube while IDLE selects it for inspection without starting placement
          soundEngine.play('click');
          setSelectedPlacedCubeId(rayResult.hitPlacedBlockId);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onPointerMove = (e: MouseEvent) => {
      if (disposed) return;
      const rect = renderer.domElement.getBoundingClientRect();
      mouseNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);
      const currentSpatialMap = spatialPlacedCubesRef.current;

      for (const [id, rec] of cubeRecords.entries()) {
        if (isCubePlacedInSpatialMap(currentSpatialMap, id) || carriedCubeRecord?.blockId === id) {
          continue;
        }
        if (raycaster.intersectObject(rec.bodyMesh, false).length > 0) {
          syncHoveredCandidate(null);
          renderer.domElement.style.cursor = 'pointer';
          return;
        }
      }

      const rayResult = resolveGridCandidateFromRaycast(
        raycaster,
        currentSpatialMap,
        cubeRecords,
        assemblyBase
      );

      if (rayResult) {
        syncHoveredCandidate(rayResult.candidate);
        renderer.domElement.style.cursor = rayResult.candidate.valid ? 'pointer' : 'not-allowed';
      } else {
        syncHoveredCandidate(null);
        renderer.domElement.style.cursor = 'default';
      }
    };

    const onPointerLeave = () => {
      if (disposed) return;
      syncHoveredCandidate(null);
      renderer.domElement.style.cursor = 'default';
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    const onContextLost = (e: Event) => e.preventDefault();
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

    const stepFrame = (now: number) => {
      timer.update(now);
      const delta = Math.min(Math.max(timer.getDelta(), 0.001), 0.05);
      const elapsed = timer.getElapsed();
      const isReduced = reducedMotionRef.current;
      const glowOn = ambientGlowRef.current;

      const currentSpatialMap = spatialPlacedCubesRef.current;

      for (const [id, rec] of cubeRecords.entries()) {
        const isPlaced = isCubePlacedInSpatialMap(currentSpatialMap, id);
        const isCarried = carriedCubeRecord?.blockId === id;

        if (!isPlaced && !isCarried) {
          const idx = availableBlocks.findIndex((b) => b.id === id);
          if (idx !== -1) {
            const { x: px, z: pz } = getCollectiblePedestalPosition(idx);
            rec.group.position.x = px;
            rec.group.position.y = 0.72 + (isReduced ? 0 : Math.sin(elapsed * 2.0 + idx) * 0.05);
            rec.group.position.z = pz;
            // Keep collectible cubes oriented straight toward main gameplay camera so front statements stay legible
            rec.group.rotation.y = 0;
            rec.group.visible = true;
          }
        }
      }

      const execRes = executionResultRef.current;
      const currentSelectedId = selectedPlacedCubeIdRef.current;

      for (const placed of currentSpatialMap.values()) {
        const rec = cubeRecords.get(placed.blockId);
        if (rec) {
          rec.group.position.x = placed.worldPosition.x;
          rec.group.position.y = placed.worldPosition.y;
          rec.group.position.z = placed.worldPosition.z;
          rec.group.rotation.set(0, 0, 0);
          rec.group.visible = true;

          const isCubeSelected = currentSelectedId === placed.blockId;
          rec.setSelected(isCubeSelected, glowOn);

          if (execRes) {
            if (execRes.success) {
              rec.setSuccess(true, glowOn);
            } else if (!rec.isCorrect || execRes.incorrectBlockIds?.includes(placed.blockId)) {
              rec.setError(true, glowOn);
              if (!isReduced) {
                rec.group.position.x += Math.sin(elapsed * 34 + placed.x + placed.z) * 0.035;
              }
            } else {
              rec.setError(false, glowOn);
              rec.setSuccess(false, glowOn);
            }
          } else {
            rec.setError(false, glowOn);
            rec.setSuccess(false, glowOn);
          }
        }
      }

      // Update Ghost Preview Cube at snapped hovered coordinate
      if (currentHoveredCandidate) {
        const ghostPos = gridToWorldPosition(currentHoveredCandidate.coord);
        const wasHidden = !ghostCube.group.visible;
        ghostCube.group.visible = true;
        if (wasHidden || isReduced) {
          ghostCube.group.position.set(ghostPos.x, ghostPos.y, ghostPos.z);
        } else {
          ghostCube.group.position.lerp(
            tempGhostVec.set(ghostPos.x, ghostPos.y, ghostPos.z),
            0.35
          );
        }
        updateGhostVisual(currentHoveredCandidate.valid, glowOn);
      } else {
        ghostCube.group.visible = false;
      }

      // Update Target Selection Marker at player-selected grid coordinate
      const activeSelectedCoord = selectedTargetCoordRef.current;
      if (activeSelectedCoord) {
        const markerPos = gridToWorldPosition(activeSelectedCoord);
        selectedMarkerMesh.position.set(
          markerPos.x,
          markerPos.y - CUBE_HALF_HEIGHT + 0.02,
          markerPos.z
        );
        selectedMarkerMesh.visible = true;
      } else {
        selectedMarkerMesh.visible = false;
      }

      if (localResetEpoch !== resetEpochRef.current) {
        localResetEpoch = resetEpochRef.current;
        carriedCubeRecord = null;
        targetCubeId = null;
        committedTargetCoord = null;
        committedApproachPath = [];
        transitWaypoints = [];
        currentActionState = 'IDLE';
        stateTimer = 0;
        byteVel.x = 0;
        byteVel.z = 0;
        setByteActionState('IDLE');
      }

      if (commandTargetCubeRef.current && currentActionState === 'IDLE' && !carriedCubeRecord) {
        const targetId = commandTargetCubeRef.current;
        commandTargetCubeRef.current = null;
        const cubeToPick = cubeRecords.get(targetId);
        if (cubeToPick && !isCubePlacedInSpatialMap(currentSpatialMap, targetId)) {
          targetCubeId = targetId;
          committedTargetCoord = null;
          committedApproachPath = [];
          const pickDestX =
            cubeToPick.group.position.x < 0
              ? cubeToPick.group.position.x + 0.92
              : cubeToPick.group.position.x - 0.92;
          const pickDestZ = cubeToPick.group.position.z + 0.45;
          transitWaypoints = computeArenaDetourWaypoints(bytePos.x, bytePos.z, pickDestX, pickDestZ);
          selectedTargetCoordRef.current = null;
          setSelectedTargetCoord(null);
          currentActionState = 'LOOKING_AT_TARGET';
          stateTimer = 0;
          setByteActionState('LOOKING_AT_TARGET');
        }
      }

      const keys = keysPressedRef.current;
      let manualX = 0;
      let manualZ = 0;
      if (keys['arrowup'] || keys['w']) manualZ -= 1;
      if (keys['arrowdown'] || keys['s']) manualZ += 1;
      if (keys['arrowleft'] || keys['a']) manualX -= 1;
      if (keys['arrowright'] || keys['d']) manualX += 1;

      const isManualMoving = (manualX !== 0 || manualZ !== 0) && currentActionState === 'IDLE';

      stateTimer += delta;

      let desiredHeading = byteHeading;
      let armAction: 'none' | 'reach' | 'carry' | 'place' = 'none';
      let isMoving = false;
      const walkSpeed = 3.8;

      if (isManualMoving) {
        if (manualX !== 0 && manualZ !== 0) {
          manualX *= 0.7071;
          manualZ *= 0.7071;
        }
        byteVel.x = manualX * walkSpeed;
        byteVel.z = manualZ * walkSpeed;
        desiredHeading = Math.atan2(byteVel.x, byteVel.z);
        isMoving = true;
      } else if (currentActionState === 'LOOKING_AT_TARGET') {
        const targetCube = targetCubeId ? cubeRecords.get(targetCubeId) : null;
        if (targetCube) {
          const dx = targetCube.group.position.x - bytePos.x;
          const dz = targetCube.group.position.z - bytePos.z;
          desiredHeading = Math.atan2(dx, dz);
          byteVel.x = 0;
          byteVel.z = 0;
          if (stateTimer > (isReduced ? 0.05 : 0.32)) {
            currentActionState = 'WALKING_TO_CUBE';
            stateTimer = 0;
            setByteActionState('WALKING_TO_CUBE');
          }
        } else {
          currentActionState = 'IDLE';
          setByteActionState('IDLE');
        }
      } else if (currentActionState === 'WALKING_TO_CUBE') {
        const targetCube = targetCubeId ? cubeRecords.get(targetCubeId) : null;
        if (targetCube) {
          const fallbackX =
            targetCube.group.position.x < 0
              ? targetCube.group.position.x + 0.92
              : targetCube.group.position.x - 0.92;
          const fallbackZ = targetCube.group.position.z + 0.45;
          const nextPt = transitWaypoints[0] ?? { x: fallbackX, z: fallbackZ };
          const dist = Math.hypot(nextPt.x - bytePos.x, nextPt.z - bytePos.z);
          desiredHeading = Math.atan2(nextPt.x - bytePos.x, nextPt.z - bytePos.z);

          if (dist > 0.14) {
            const dirX = (nextPt.x - bytePos.x) / dist;
            const dirZ = (nextPt.z - bytePos.z) / dist;
            byteVel.x = dirX * walkSpeed;
            byteVel.z = dirZ * walkSpeed;
            isMoving = true;
          } else if (transitWaypoints.length > 1) {
            transitWaypoints.shift();
          } else {
            byteVel.x = 0;
            byteVel.z = 0;
            transitWaypoints = [];
            desiredHeading = Math.atan2(
              targetCube.group.position.x - bytePos.x,
              targetCube.group.position.z - bytePos.z
            );
            currentActionState = 'STOPPING';
            stateTimer = 0;
            setByteActionState('STOPPING');
          }
        } else {
          currentActionState = 'IDLE';
          setByteActionState('IDLE');
        }
      } else if (currentActionState === 'STOPPING') {
        byteVel.x = 0;
        byteVel.z = 0;
        if (stateTimer > (isReduced ? 0.05 : 0.18)) {
          currentActionState = 'PICKING_UP';
          stateTimer = 0;
          setByteActionState('PICKING_UP');
        }
      } else if (currentActionState === 'PICKING_UP') {
        armAction = 'reach';
        byteVel.x = 0;
        byteVel.z = 0;
        const targetCube = targetCubeId ? cubeRecords.get(targetCubeId) : null;

        if (targetCube) {
          const pickProgress = Math.min(1, stateTimer / (isReduced ? 0.15 : 0.58));
          if (pickProgress >= 0.48 && !carriedCubeRecord) {
            carriedCubeRecord = targetCube;
            soundEngine.play('pickupCube');
          }

          if (carriedCubeRecord) {
            const handPos = byteRobot.getCarrySocketWorldPosition();
            carriedCubeRecord.group.position.lerp(handPos, 0.25);
            carriedCubeRecord.group.rotation.y = byteHeading;
          }

          if (pickProgress >= 1) {
            transitWaypoints = computeArenaDetourWaypoints(
              bytePos.x,
              bytePos.z,
              PLATFORM_WAIT_X,
              PLATFORM_WAIT_Z
            );
            currentActionState = 'TURNING_TO_PLATFORM';
            stateTimer = 0;
            setByteActionState('TURNING_TO_PLATFORM');
          }
        } else {
          currentActionState = 'IDLE';
          setByteActionState('IDLE');
        }
      } else if (currentActionState === 'TURNING_TO_PLATFORM') {
        armAction = 'carry';
        byteVel.x = 0;
        byteVel.z = 0;
        const nextPt = transitWaypoints[0] ?? { x: PLATFORM_WAIT_X, z: PLATFORM_WAIT_Z };
        desiredHeading = Math.atan2(nextPt.x - bytePos.x, nextPt.z - bytePos.z);

        if (stateTimer > (isReduced ? 0.05 : 0.3)) {
          currentActionState = 'WALKING_TO_PLATFORM';
          stateTimer = 0;
          setByteActionState('WALKING_TO_PLATFORM');
        }
      } else if (currentActionState === 'WALKING_TO_PLATFORM') {
        armAction = 'carry';
        const nextPt = transitWaypoints[0] ?? { x: PLATFORM_WAIT_X, z: PLATFORM_WAIT_Z };
        const dist = Math.hypot(nextPt.x - bytePos.x, nextPt.z - bytePos.z);
        desiredHeading = Math.atan2(nextPt.x - bytePos.x, nextPt.z - bytePos.z);

        if (dist > 0.16) {
          const dirX = (nextPt.x - bytePos.x) / dist;
          const dirZ = (nextPt.z - bytePos.z) / dist;
          byteVel.x = dirX * walkSpeed;
          byteVel.z = dirZ * walkSpeed;
          isMoving = true;
        } else if (transitWaypoints.length > 1) {
          transitWaypoints.shift();
        } else {
          byteVel.x = 0;
          byteVel.z = 0;
          transitWaypoints = [];
          committedTargetCoord = null;
          committedApproachPath = [];
          selectedTargetCoordRef.current = null;
          setSelectedTargetCoord(null);
          currentActionState = 'WAITING_FOR_PLACEMENT';
          stateTimer = 0;
          setByteActionState('WAITING_FOR_PLACEMENT');
        }
      } else if (currentActionState === 'WAITING_FOR_PLACEMENT') {
        // Byte stops stationary at the platform holding the cube until player clicks a valid grid cell
        armAction = 'carry';
        byteVel.x = 0;
        byteVel.z = 0;
        isMoving = false;
        desiredHeading = Math.PI * 0.5;
        if (!carriedCubeRecord) {
          currentActionState = 'IDLE';
          setByteActionState('IDLE');
        }
      } else if (currentActionState === 'WALKING_TO_SELECTED_POSITION') {
        armAction = 'carry';
        if (
          !carriedCubeRecord ||
          !committedTargetCoord ||
          !validateGridPlacement(committedTargetCoord, currentSpatialMap).valid
        ) {
          byteVel.x = 0;
          byteVel.z = 0;
          committedTargetCoord = null;
          committedApproachPath = [];
          selectedTargetCoordRef.current = null;
          setSelectedTargetCoord(null);
          currentActionState = carriedCubeRecord ? 'WAITING_FOR_PLACEMENT' : 'IDLE';
          setByteActionState(currentActionState);
        } else {
          const targetWorldPos = gridToWorldPosition(committedTargetCoord);
          const nextWaypoint =
            committedApproachPath[0] ?? {
              x: Math.min(1.65, targetWorldPos.x - 1.45),
              z: targetWorldPos.z,
            };
          const dist = Math.hypot(nextWaypoint.x - bytePos.x, nextWaypoint.z - bytePos.z);

          if (dist > 0.15) {
            const dirX = (nextWaypoint.x - bytePos.x) / dist;
            const dirZ = (nextWaypoint.z - bytePos.z) / dist;
            byteVel.x = dirX * walkSpeed;
            byteVel.z = dirZ * walkSpeed;
            desiredHeading = Math.atan2(dirX, dirZ);
            isMoving = true;
          } else if (committedApproachPath.length > 1) {
            committedApproachPath.shift();
            const upcoming = committedApproachPath[0];
            desiredHeading = Math.atan2(upcoming.x - bytePos.x, upcoming.z - bytePos.z);
          } else {
            byteVel.x = 0;
            byteVel.z = 0;
            desiredHeading = Math.atan2(
              targetWorldPos.x - bytePos.x,
              targetWorldPos.z - bytePos.z
            );
            placeStartPos.copy(byteRobot.getCarrySocketWorldPosition());
            currentActionState = 'PLACING_CUBE';
            stateTimer = 0;
            setByteActionState('PLACING_CUBE');
          }
        }
      } else if (currentActionState === 'PLACING_CUBE') {
        armAction = 'place';
        byteVel.x = 0;
        byteVel.z = 0;

        if (!committedTargetCoord || !carriedCubeRecord) {
          currentActionState = carriedCubeRecord ? 'WAITING_FOR_PLACEMENT' : 'IDLE';
          stateTimer = 0;
          setByteActionState(currentActionState);
        } else {
          const targetWorldPos = gridToWorldPosition(committedTargetCoord);
          desiredHeading = Math.atan2(
            targetWorldPos.x - bytePos.x,
            targetWorldPos.z - bytePos.z
          );
          const placeDuration = isReduced ? 0.15 : 0.55;
          const placeProgress = Math.min(1, stateTimer / placeDuration);
          const eased = 1 - Math.pow(1 - placeProgress, 3);

          placeTargetVec.set(targetWorldPos.x, targetWorldPos.y, targetWorldPos.z);
          carriedCubeRecord.group.position.lerpVectors(placeStartPos, placeTargetVec, eased);
          const currentYaw = carriedCubeRecord.group.rotation.y;
          const shortestYawDiff = Math.atan2(Math.sin(0 - currentYaw), Math.cos(0 - currentYaw));
          carriedCubeRecord.group.rotation.y = currentYaw + shortestYawDiff * eased;

          if (placeProgress >= 1) {
            const willInterlock = hasAdjacentPlacedCube(
              committedTargetCoord,
              spatialPlacedCubesRef.current
            );
            soundEngine.play(willInterlock ? 'interlock' : 'placeCube');
            const placedId = carriedCubeRecord.blockId;
            const placedBlockData = availableBlocks.find((b) => b.id === placedId);
            const resolvedCoord = committedTargetCoord;

            carriedCubeRecord.group.position.set(
              targetWorldPos.x,
              targetWorldPos.y,
              targetWorldPos.z
            );
            carriedCubeRecord.group.rotation.set(0, 0, 0);

            if (placedBlockData) {
              const syncResult = registerPlacedCubeInSpatialState({
                spatialMap: spatialPlacedCubesRef.current,
                logicalOrder: logicalExecutionOrderRef.current,
                blockData: placedBlockData,
                coord: resolvedCoord,
              });
              if (syncResult.registered) {
                spatialPlacedCubesRef.current = syncResult.nextSpatialMap;
                logicalExecutionOrderRef.current = syncResult.nextLogicalOrder;
                setSpatialPlacedCubes((curr) =>
                  registerPlacedCubeInSpatialState({
                    spatialMap: curr,
                    logicalOrder: logicalExecutionOrderRef.current,
                    blockData: placedBlockData,
                    coord: resolvedCoord,
                  }).nextSpatialMap
                );
                setLogicalExecutionOrder((curr) =>
                  curr.includes(placedId) ? curr : [...curr, placedId]
                );
              }
            }

            carriedCubeRecord = null;
            targetCubeId = null;
            committedTargetCoord = null;
            committedApproachPath = resolveReturnPath(
              { x: bytePos.x, z: bytePos.z },
              spatialPlacedCubesRef.current
            );
            selectedTargetCoordRef.current = null;
            setSelectedTargetCoord(null);

            currentActionState = 'RETURNING_TO_IDLE';
            stateTimer = 0;
            setByteActionState('RETURNING_TO_IDLE');
          }
        }
      } else if (currentActionState === 'RETURNING_TO_IDLE') {
        const nextReturnPt = committedApproachPath[0] ?? {
          x: RETURN_IDLE_X,
          z: RETURN_IDLE_Z,
        };
        const dist = Math.hypot(nextReturnPt.x - bytePos.x, nextReturnPt.z - bytePos.z);

        if (stateTimer >= 3.2) {
          byteVel.x = 0;
          byteVel.z = 0;
          committedApproachPath = [];
          currentActionState = 'IDLE';
          stateTimer = 0;
          setByteActionState('IDLE');
        } else if (dist > 0.18) {
          const dirX = (nextReturnPt.x - bytePos.x) / dist;
          const dirZ = (nextReturnPt.z - bytePos.z) / dist;
          byteVel.x = dirX * walkSpeed;
          byteVel.z = dirZ * walkSpeed;
          desiredHeading = Math.atan2(dirX, dirZ);
          isMoving = true;
        } else if (committedApproachPath.length > 1) {
          committedApproachPath.shift();
        } else {
          byteVel.x = 0;
          byteVel.z = 0;
          committedApproachPath = [];
          currentActionState = 'IDLE';
          stateTimer = 0;
          setByteActionState('IDLE');
        }
      } else {
        byteVel.x *= 0.8;
        byteVel.z *= 0.8;
      }

      bytePos.x += byteVel.x * delta;
      bytePos.z += byteVel.z * delta;
      bytePos.x = THREE.MathUtils.clamp(bytePos.x, -11.5, 11.5);
      bytePos.z = THREE.MathUtils.clamp(bytePos.z, -10.5, 10.5);
      const targetFloorY = isPointOnBuildingPlatform(bytePos.x, bytePos.z)
        ? PLATFORM_SURFACE_Y
        : 0;
      bytePos.y = isReduced
        ? targetFloorY
        : THREE.MathUtils.damp(bytePos.y, targetFloorY, 16, delta);

      const angleDiff = Math.atan2(
        Math.sin(desiredHeading - byteHeading),
        Math.cos(desiredHeading - byteHeading)
      );
      const turnAlpha = isReduced ? 1 : 1 - Math.exp(-14 * delta);
      byteHeading += angleDiff * turnAlpha;

      byteRobot.group.position.set(bytePos.x, bytePos.y, bytePos.z);
      byteRobot.group.rotation.y = byteHeading;

      byteRobot.update(delta, elapsed, emotionRef.current, isReduced, undefined, {
        speed: Math.hypot(byteVel.x, byteVel.z),
        maxSpeed: walkSpeed,
        isMoving,
        vx: byteVel.x,
        vz: byteVel.z,
        isCarrying: Boolean(carriedCubeRecord),
        armAction,
      });

      if (
        carriedCubeRecord &&
        currentActionState !== 'PICKING_UP' &&
        currentActionState !== 'PLACING_CUBE'
      ) {
        const handPos = byteRobot.getCarrySocketWorldPosition();
        carriedCubeRecord.group.position.copy(handPos);
        carriedCubeRecord.group.rotation.y = byteHeading;
      }

      let closestBlock: CodeBlockItem | null = null;
      let closestDist = Infinity;
      if (currentActionState === 'IDLE' && !carriedCubeRecord) {
        for (const block of availableBlocks) {
          if (isCubePlacedInSpatialMap(currentSpatialMap, block.id)) continue;
          const rec = cubeRecords.get(block.id);
          if (rec) {
            const d = Math.hypot(rec.group.position.x - bytePos.x, rec.group.position.z - bytePos.z);
            if (d < 1.95 && d < closestDist) {
              closestDist = d;
              closestBlock = block;
            }
          }
        }
      }
      setSelectedBlockNearby(closestBlock);

      for (const [id, rec] of cubeRecords.entries()) {
        if (isCubePlacedInSpatialMap(currentSpatialMap, id) || carriedCubeRecord?.blockId === id) {
          continue;
        }
        const isSelected = closestBlock?.id === id;
        rec.setSelected(isSelected, glowOn);
      }

      // Camera views read live cameraModeRef + container aspect ratio with smooth damped transitions
      let stackMaxY = 0;
      for (const cube of currentSpatialMap.values()) {
        if (cube.y > stackMaxY) stackMaxY = cube.y;
      }
      const targetPose = computeCameraPose({
        mode: cameraModeRef.current,
        viewportWidth,
        viewportHeight,
        platformX,
        bytePos,
        stackMaxY,
      });
      const camDamp = isReduced ? 22 : 7.5;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetPose.position.x, camDamp, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetPose.position.y, camDamp, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetPose.position.z, camDamp, delta);
      cameraLookTarget.x = THREE.MathUtils.damp(cameraLookTarget.x, targetPose.target.x, camDamp, delta);
      cameraLookTarget.y = THREE.MathUtils.damp(cameraLookTarget.y, targetPose.target.y, camDamp, delta);
      cameraLookTarget.z = THREE.MathUtils.damp(cameraLookTarget.z, targetPose.target.z, camDamp, delta);
      if (Math.abs(camera.fov - targetPose.fov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetPose.fov, camDamp, delta);
        camera.updateProjectionMatrix();
      }
      camera.lookAt(cameraLookTarget);

      // Reactor Animation
      if (worldActivatedRef.current) {
        reactorMat.color.set('#4ADE80');
        reactorMat.emissive.set('#4ADE80');
        reactorMat.emissiveIntensity = glowOn ? 1.5 : 0.9;
        crystalMat.emissive.set('#4ADE80');
        crystalMat.emissiveIntensity = glowOn ? 2.0 : 1.2;
        ringMesh.rotation.z += delta * 4.5;
        crystalMesh.rotation.y += delta * 2.8;
        beamMat.opacity = glowOn ? 0.65 + Math.sin(elapsed * 4.0) * 0.15 : 0.45;
        beamMesh.rotation.y += delta * 1.5;
      } else {
        reactorMat.color.set(worldColor);
        reactorMat.emissive.set(worldColor);
        reactorMat.emissiveIntensity = glowOn ? 0.6 : 0.3;
        crystalMat.emissive.set(worldColor);
        crystalMat.emissiveIntensity = glowOn ? 1.0 : 0.5;
        ringMesh.rotation.z += delta * 0.8;
        crystalMesh.rotation.y += delta * 0.5;
        beamMat.opacity = 0;
      }

      renderer.render(scene, camera);
    };

    const scheduleLoop = () => {
      if (disposed) return;
      frameId = requestAnimationFrame((now) => {
        if (disposed) return;
        stepFrame(now);
        if (isSoftwareGl) {
          afterDraw(scheduleLoop);
        } else {
          scheduleLoop();
        }
      });
    };

    scheduleLoop();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 960;
      const h = container.clientHeight || 640;
      viewportWidth = w;
      viewportHeight = h;
      const resizePose = computeCameraPose({
        mode: cameraModeRef.current,
        viewportWidth: w,
        viewportHeight: h,
        platformX,
        bytePos,
      });
      camera.aspect = w / h;
      camera.fov = resizePose.fov;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.render(scene, camera);
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    } else {
      window.addEventListener('resize', handleResize);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(timeoutId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);

      scene.remove(ghostCube.group, selectedMarkerMesh);
      ghostCube.disposables.geometries.forEach((g) => g.dispose());
      ghostCube.disposables.materials.forEach((m) => m.dispose());
      ghostCube.disposables.textures.forEach((t) => t.dispose());

      for (const rec of cubeRecords.values()) {
        scene.remove(rec.group);
        rec.disposables.geometries.forEach((g) => g.dispose());
        rec.disposables.materials.forEach((m) => m.dispose());
        rec.disposables.textures.forEach((t) => t.dispose());
      }
      cubeRecords.clear();

      pedestalRecords.forEach((p) => scene.remove(p));

      disposables.geometries.forEach((g) => g.dispose());
      disposables.materials.forEach((m) => m.dispose());
      disposables.textures.forEach((t) => t.dispose());

      timer.dispose();
      byteRobot.dispose();
      envTarget.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [availableBlocks, correctLines, worldMeta.id]);

  const activeTask = simplifiedInstructions
    ? challenge.simplifiedTaskDescription ??
      challenge.taskDescription ??
      challenge.simplifiedPrompt ??
      challenge.prompt
    : challenge.taskDescription ?? challenge.prompt;
  const activePromptQuestion = simplifiedInstructions
    ? challenge.simplifiedPrompt ?? challenge.prompt
    : challenge.prompt;
  const currentConstructedCode = logicalExecutionOrder
    .map((id) => availableBlocks.find((b) => b.id === id)?.text ?? '')
    .filter(Boolean)
    .join('\n');

  const simplifiedBriefData = useMemo(
    () => buildSimplifiedMissionSummary(levelId, challenge, simplifiedInstructions),
    [levelId, challenge, simplifiedInstructions]
  );

  // Automatic Screen Reader activation & gameplay state announcements when enabled in Accessibility Settings
  const prevPlacedSizeRef = useRef(0);
  useEffect(() => {
    if (!screenReaderSupport) {
      prevPlacedSizeRef.current = spatialPlacedCubes.size;
      return;
    }
    const text = `Level ${levelId}: ${challenge.title}. Concept: ${challenge.concept}. Objective: ${activeTask}. ${availableBlocks.length} cubes available. Click a cube to collect, click the building platform to place, then select Execute Code.`;
    voiceReader.announce(`3d-level:${levelId}:${challenge.id}`, text, {
      dedupeWindowMs: 2500,
    });
  }, [screenReaderSupport, levelId, challenge.id, challenge.title, challenge.concept, activeTask, availableBlocks.length]);

  useEffect(() => {
    if (!screenReaderSupport) return;
    if (byteActionState === 'WAITING_FOR_PLACEMENT') {
      speakIfScreenReaderEnabled(
        `waiting:${logicalExecutionOrder.length}`,
        'Byte arrived at the platform holding the cube. Click any highlighted position on the grid to place it.'
      );
    }
  }, [screenReaderSupport, byteActionState, logicalExecutionOrder.length, speakIfScreenReaderEnabled]);

  useEffect(() => {
    if (!screenReaderSupport) {
      prevPlacedSizeRef.current = spatialPlacedCubes.size;
      return;
    }
    if (spatialPlacedCubes.size > prevPlacedSizeRef.current) {
      const latestId = logicalExecutionOrder[logicalExecutionOrder.length - 1];
      const placed = latestId ? findPlacedCubeById(spatialPlacedCubes, latestId) : null;
      if (placed) {
        speakIfScreenReaderEnabled(
          `placed:${placed.blockId}:${placed.x},${placed.y},${placed.z}`,
          `Placed cube ${placed.instructionData.text} at position ${placed.x}, ${placed.y}, ${placed.z}. ${spatialPlacedCubes.size} of ${correctLines.length} cubes placed.`
        );
      }
    }
    prevPlacedSizeRef.current = spatialPlacedCubes.size;
  }, [screenReaderSupport, spatialPlacedCubes, logicalExecutionOrder, correctLines.length, speakIfScreenReaderEnabled]);

  const activeCameraMeta =
    CAMERA_MODE_OPTIONS.find((opt) => opt.mode === cameraMode) ?? CAMERA_MODE_OPTIONS[0];

  const byteGuidanceText =
    byteActionState === 'WAITING_FOR_PLACEMENT'
      ? 'Byte is holding the cube — click a valid position on the center platform to interlock it.'
      : byteActionState === 'WALKING_TO_CUBE' || byteActionState === 'LOOKING_AT_TARGET' || byteActionState === 'PICKING_UP'
      ? 'Byte is fetching your selected 3D programming cube...'
      : byteActionState === 'WALKING_TO_PLATFORM' || byteActionState === 'TURNING_TO_PLATFORM'
      ? 'Byte is carrying the cube to the central assembly platform...'
      : byteActionState === 'WALKING_TO_SELECTED_POSITION' || byteActionState === 'PLACING_CUBE'
      ? 'Byte is locking your cube onto the chosen 3D coordinate...'
      : spatialPlacedCubes.size === 0
      ? 'Click any 3D cube on the left or right wings so Byte picks it up.'
      : 'Add more cubes horizontally or vertically, adjust execution order below if needed, then press Execute Code.';

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative z-10 flex h-screen min-h-[100dvh] w-full flex-col justify-between focus:outline-none overflow-hidden"
    >
      {/* 1. RESPONSIVE TOP HUD HEADER + CAMERA CONTROLS + OBJECTIVE BAR */}
      <header className="relative z-20 mx-auto w-full max-w-7xl px-3 pt-2.5 sm:px-5 sm:pt-3 space-y-2">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center justify-between gap-2.5 min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  voiceReader.stop();
                  onBackToMaze();
                }}
                aria-label="Back to Coding Maze"
                className="inline-flex min-h-11 sm:min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 px-3 py-2 text-xs font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
              >
                <ArrowUp className="h-4 w-4 rotate-[-90deg] text-[#0076AD]" aria-hidden="true" />
                <span className="hidden sm:inline">Coding Maze</span>
                <span className="sm:hidden">Maze</span>
              </button>
              <div className="min-w-0">
                <span className="block truncate font-mono text-[10px] sm:text-xs font-bold tracking-wider text-[#38BDF8]">
                  {worldMeta.code} · LVL {levelId} · {challenge.concept.toUpperCase()}
                </span>
                <h1 className="truncate font-display text-sm font-bold text-[#FFFFFF] sm:text-lg">
                  {challenge.title}
                </h1>
              </div>
            </div>

            {/* Mobile-only compact utility cluster on row 1 */}
            <div className="flex items-center gap-1.5 lg:hidden shrink-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.ensureMusicOnGesture();
                  const next = !hudSoundOn;
                  soundEngine.setSoundEnabled(next);
                  setHudSoundOn(next);
                  if (next) soundEngine.play('toggle');
                }}
                aria-label={hudSoundOn ? 'Mute sound effects' : 'Unmute sound effects'}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 px-2.5 py-2 text-xs font-medium text-[#C5C8CE] hover:border-[#0076AD] cursor-pointer"
              >
                {hudSoundOn ? (
                  <Volume2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#C5C8CE]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                disabled={loadingHint}
                onClick={() => onRequestHint(currentConstructedCode || undefined)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#0076AD]/50 bg-[#0076AD]/25 px-3 py-2 text-xs font-bold text-[#38BDF8] hover:bg-[#0076AD]/40 disabled:opacity-50 cursor-pointer"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                <span>{loadingHint ? '...' : usedHintsCount > 0 ? `Hint (${usedHintsCount}/3)` : 'Hint'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
            {/* Upgraded Camera View Switcher with clear active highlight + tooltips */}
            <div
              role="group"
              aria-label="3D Camera View Modes"
              className="grid w-full grid-cols-3 sm:w-auto sm:inline-grid rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 p-1 text-xs"
            >
              {CAMERA_MODE_OPTIONS.map((opt) => {
                const isActive = cameraMode === opt.mode;
                return (
                  <button
                    key={opt.mode}
                    type="button"
                    aria-pressed={isActive}
                    title={opt.description}
                    aria-label={`${opt.label}: ${opt.description}`}
                    onClick={() => {
                      soundEngine.play('click');
                      setCameraMode(opt.mode);
                      speakIfScreenReaderEnabled(
                        `cam:${opt.mode}`,
                        `Camera changed to ${opt.label}. ${opt.description}`
                      );
                    }}
                    className={`min-h-10 sm:min-h-8 rounded-lg px-2 sm:px-2.5 py-1.5 sm:py-1 font-semibold transition-all cursor-pointer truncate ${
                      isActive
                        ? 'bg-[#0076AD] text-[#FFFFFF] shadow-[0_0_12px_rgba(0,118,173,0.45)] ring-1 ring-[#38BDF8]/65'
                        : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <span className="hidden sm:inline">{opt.label}</span>
                    <span className="sm:hidden">{opt.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.ensureMusicOnGesture();
                  const next = !hudSoundOn;
                  soundEngine.setSoundEnabled(next);
                  setHudSoundOn(next);
                  if (next) soundEngine.play('toggle');
                }}
                aria-label={hudSoundOn ? 'Mute sound effects' : 'Unmute sound effects'}
                className="hidden lg:inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 px-3 py-2 text-xs font-medium text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
              >
                {hudSoundOn ? (
                  <Volume2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#C5C8CE]" aria-hidden="true" />
                )}
                <span>{hudSoundOn ? 'Sound On' : 'Muted'}</span>
              </button>

              {screenReaderSupport && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    voiceReader.setMuted(!readerMuted);
                  }}
                  aria-label={readerMuted ? 'Unmute Screen Reader speech' : 'Stop or mute Screen Reader speech'}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    readerMuted
                      ? 'border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FDE68A]'
                      : 'border-[#38BDF8]/40 bg-[#171A20]/95 text-[#7DD3FC] hover:border-[#38BDF8]'
                  }`}
                >
                  {readerMuted ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{readerMuted ? 'Unmute Speech' : 'Mute Speech'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setShowInstructionsModal(true);
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#38BDF8]/40 bg-[#171A20]/95 px-3 py-2 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] hover:text-[#FFFFFF] cursor-pointer"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Brief</span>
              </button>

              <button
                type="button"
                disabled={loadingHint}
                onClick={() => onRequestHint(currentConstructedCode || undefined)}
                className="hidden lg:inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#0076AD]/50 bg-[#0076AD]/25 px-3.5 py-2 text-xs font-bold text-[#38BDF8] hover:bg-[#0076AD]/40 disabled:opacity-50 cursor-pointer"
              >
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                <span>
                  {loadingHint
                    ? 'Thinking...'
                    : usedHintsCount > 0
                    ? `Byte Tutor Hint (${usedHintsCount}/3)`
                    : 'Byte Tutor Hint'}
                </span>
              </button>

              {onSwitchToClassic && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onSwitchToClassic();
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 px-2.5 py-2 text-xs font-medium text-[#C5C8CE] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <span>2D View</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Concise Non-blocking Level Objective + Active Camera Mode description */}
        <section
          aria-label="Level Objective and Camera Status"
          className="flex flex-col gap-1 rounded-xl border border-[#0076AD]/45 bg-[#171A20]/94 px-3.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)] sm:flex-row sm:items-center sm:justify-between sm:gap-4"
        >
          <div className="flex items-start gap-2 min-w-0">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#FFFFFF] leading-snug line-clamp-2 sm:line-clamp-none">
                <span className="font-mono text-[#38BDF8] mr-1.5">OBJECTIVE:</span>
                {activeTask}
              </p>
              {activePromptQuestion && activePromptQuestion !== activeTask && (
                <p className="hidden sm:block mt-0.5 text-[11px] text-[#C5C8CE] leading-snug">
                  <span className="font-mono text-[#7DD3FC] mr-1.5">QUESTION:</span>
                  {activePromptQuestion}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 shrink-0 font-mono text-[11px] font-semibold text-[#7DD3FC]">
            <span className="hidden md:inline text-[#9CA3AF]" title={activeCameraMeta.description}>
              Cam: {activeCameraMeta.label}
            </span>
            <span>
              Goal: {correctLines.length} cube{correctLines.length === 1 ? '' : 's'}
            </span>
          </div>
        </section>
      </header>

      {/* 2. ONE CONTINUOUS FULL-VIEWPORT 3D CANVAS */}
      <div className="absolute inset-0 z-0 h-full w-full">
        <div ref={mountRef} className="h-full w-full" />
      </div>

      {/* 3. NON-OVERLAPPING MIDDLE VIEWPORT LAYER FOR STATUS & PROXIMITY PROMPTS */}
      <div className="pointer-events-none relative z-20 flex-1 flex flex-col justify-between px-3 py-2 sm:px-6 min-h-0">
        <div className="flex justify-end">
          {byteActionState !== 'IDLE' && !worldActivated && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#0076AD]/50 bg-[#171A20]/94 px-3.5 py-2 text-[11px] sm:text-xs font-mono font-semibold text-[#7DD3FC] shadow-lg max-w-[92vw] sm:max-w-md"
            >
              {byteActionState === 'LOOKING_AT_TARGET' && 'Byte: Targeting Cube...'}
              {byteActionState === 'WALKING_TO_CUBE' && 'Byte: Walking to Cube...'}
              {byteActionState === 'STOPPING' && 'Byte: Approaching...'}
              {byteActionState === 'PICKING_UP' && 'Byte: Picking Up 3D Cube...'}
              {byteActionState === 'TURNING_TO_PLATFORM' && 'Byte: Turning toward Center Platform...'}
              {byteActionState === 'WALKING_TO_PLATFORM' && 'Byte: Carrying Cube to Platform...'}
              {byteActionState === 'WAITING_FOR_PLACEMENT' &&
                'Byte: Waiting — Click any highlighted position on the center platform'}
              {byteActionState === 'WALKING_TO_SELECTED_POSITION' &&
                'Byte: Walking to Selected Position...'}
              {byteActionState === 'PLACING_CUBE' && 'Byte: Interlocking Cube onto Structure...'}
              {byteActionState === 'RETURNING_TO_IDLE' && 'Byte: Returning to Staging Area...'}
            </div>
          )}
        </div>

        <div className="flex flex-col items-center justify-end gap-2">
          {worldActivated && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              role="status"
              aria-live="polite"
              className="flex w-full max-w-lg items-center gap-3.5 rounded-2xl border border-[#4ADE80] bg-[#171A20]/96 px-5 py-3.5 shadow-[0_20px_50px_rgba(74,222,128,0.35)]"
            >
              <CheckCircle2 className="h-8 w-8 shrink-0 text-[#4ADE80]" aria-hidden="true" />
              <div className="text-left">
                <h2 className="font-display text-base sm:text-lg font-bold text-[#FFFFFF]">
                  WORLD REACTOR ACTIVATED!
                </h2>
                <p className="text-xs text-[#C5C8CE]">
                  Structure verified! Preparing completion summary...
                </p>
              </div>
            </motion.div>
          )}

          <AnimatePresence>
            {selectedBlockNearby && byteActionState === 'IDLE' && !worldActivated && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="pointer-events-auto max-w-md w-full rounded-2xl border border-[#0076AD] bg-[#171A20]/96 p-3.5 shadow-[0_12px_36px_rgba(0,118,173,0.35)] text-center"
              >
                <div className="flex items-center justify-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#38BDF8]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D Cube Nearby: {selectedBlockNearby.category.toUpperCase()}</span>
                </div>
                <p className="mt-1.5 rounded-xl border border-[#C5C8CE]/15 bg-[#121620] px-3 py-1.5 font-mono text-xs sm:text-sm font-semibold text-[#FFFFFF] truncate">
                  {selectedBlockNearby.text}
                </p>
                <button
                  type="button"
                  onClick={() => handleCommandPickCube(selectedBlockNearby.id)}
                  className="mt-2.5 inline-flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-5 py-2 font-display text-xs font-bold text-[#FFFFFF] shadow-lg hover:bg-[#0088C7] cursor-pointer"
                >
                  <span>Press ENTER or Click to Pick Up</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* 6. COLLAPSIBLE RESPONSIVE BOTTOM HUD DOCK */}
      <footer className="relative z-20 mx-auto w-full max-w-5xl px-3 pb-2.5 sm:px-4 sm:pb-3">
        <div className="rounded-2xl border border-[#0076AD]/50 bg-[#171A20]/96 p-2.5 sm:p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.85)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setDockCollapsed((prev) => !prev);
                }}
                aria-label={dockCollapsed ? 'Expand Control Dock' : 'Collapse Control Dock'}
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/25 bg-[#1D2129] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                    <span>Show Dock</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                    <span>Hide Dock</span>
                  </>
                )}
              </button>
              <span className="font-mono text-xs font-bold text-[#FFFFFF]">
                Structure: {spatialPlacedCubes.size} / {correctLines.length}
              </span>
              <span className="hidden md:inline text-xs text-[#7DD3FC]">
                · {byteGuidanceText}
              </span>
              {selectedTargetCoord && (
                <span className="rounded-md border border-[#4ADE80]/40 bg-[#4ADE80]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#86EFAC]">
                  Target ({selectedTargetCoord.x}, {selectedTargetCoord.y}, {selectedTargetCoord.z})
                </span>
              )}
              {hoveredPlacement && !hoveredPlacement.valid && (
                <span className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#FCA5A5]">
                  Invalid: {hoveredPlacement.reason}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {spatialPlacedCubes.size > 0 && !worldActivated && (
                <button
                  type="button"
                  onClick={handleClearPlatform}
                  className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-3 py-1.5 text-xs font-medium text-[#C5C8CE] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}

              {screenReaderSupport && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setShowAccessibleDrawer((prev) => !prev);
                  }}
                  className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-lg border border-[#0076AD]/40 bg-[#1D2129] px-3 py-1.5 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>2D List</span>
                </button>
              )}

              <button
                type="button"
                disabled={logicalExecutionOrder.length === 0 || worldActivated}
                onClick={handleExecuteCode}
                className="inline-flex min-h-11 sm:min-h-10 flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-5 py-2 font-display text-xs font-bold text-[#FFFFFF] shadow-lg hover:bg-[#0088C7] disabled:opacity-40 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Execute Code</span>
              </button>
            </div>
          </div>

          {executionResult && (
            <div
              role="alert"
              className={`mt-2.5 flex items-center gap-2.5 rounded-xl border p-2.5 text-xs font-medium ${
                executionResult.success
                  ? 'border-[#4ADE80]/50 bg-[#4ADE80]/15 text-[#86EFAC]'
                  : 'border-[#C65F68]/50 bg-[#C65F68]/15 text-[#FDA4AF]'
              }`}
            >
              {executionResult.success ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-[#C65F68]" aria-hidden="true" />
              )}
              <span>{executionResult.message}</span>
            </div>
          )}

          {!dockCollapsed && (
            <div className="mt-2.5 pt-2.5 border-t border-[#C5C8CE]/12 grid grid-cols-1 gap-3 lg:grid-cols-2 max-h-[30vh] sm:max-h-[36vh] overflow-y-auto pr-0.5">
              <div>
                <p className="text-[11px] font-semibold text-[#C5C8CE]">
                  Available Cubes (Click to command Byte to collect):
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {availableBlocks.map((block) => {
                    const isPlaced = isCubePlacedInSpatialMap(spatialPlacedCubes, block.id);
                    const style = getBlockStyleMeta(block.text, block.isCorrect, false, block.colorIndex);
                    return (
                      <button
                        key={block.id}
                        type="button"
                        disabled={isPlaced || byteActionState !== 'IDLE' || worldActivated}
                        onClick={() => handleCommandPickCube(block.id)}
                        style={{
                          borderColor: isPlaced ? '#C5C8CE33' : style.color,
                          backgroundColor: isPlaced ? '#1D212955' : `${style.color}22`,
                        }}
                        className={`inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs transition-colors max-w-full ${
                          isPlaced
                            ? 'opacity-40 cursor-default line-through'
                            : 'text-[#FFFFFF] hover:brightness-125 cursor-pointer'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: style.color }}
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                        />
                        <span style={{ color: style.accent }} className="font-bold text-[10px] shrink-0">
                          [{style.shortTag}]
                        </span>
                        <span className="truncate">{block.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold text-[#C5C8CE]">
                  Execution Order (Independent of 3D position — click step to reorder/remove):
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {logicalExecutionOrder.length === 0 ? (
                    <p className="text-xs text-[#C5C8CE]/60 italic py-1">
                      Place interlocking cubes anywhere on the center platform to build your 3D program.
                    </p>
                  ) : (
                    logicalExecutionOrder.map((id, idx) => {
                      const placed = findPlacedCubeById(spatialPlacedCubes, id);
                      const block = placed?.instructionData ?? availableBlocks.find((b) => b.id === id);
                      if (!block) return null;
                      const isSelected = selectedPlacedCubeId === id;
                      const style = getBlockStyleMeta(block.text, block.isCorrect, false, block.colorIndex);
                      const isError =
                        executionResult &&
                        !executionResult.success &&
                        (!block.isCorrect || executionResult.incorrectBlockIds?.includes(id));

                      return (
                        <div
                          key={id}
                          onClick={() => setSelectedPlacedCubeId(isSelected ? null : id)}
                          style={{
                            borderColor: isError ? '#E11D48' : isSelected ? '#FFFFFF' : style.color,
                            backgroundColor: isError ? '#E11D4822' : `${style.color}22`,
                          }}
                          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 sm:py-1 font-mono text-xs cursor-pointer transition-all max-w-full ${
                            isSelected ? 'ring-2 ring-[#FFFFFF]' : ''
                          }`}
                        >
                          <span className="font-bold text-[#7DD3FC]">#{idx + 1}</span>
                          {placed && (
                            <span className="text-[10px] text-[#C5C8CE]">
                              ({placed.x},{placed.y},{placed.z})
                            </span>
                          )}
                          <code className="text-[#FFFFFF] truncate">{block.text}</code>
                          {isSelected && (
                            <div className="flex items-center gap-1 ml-1">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveLogicalStep(id, 'up');
                                }}
                                aria-label="Move execution step earlier"
                                className="rounded p-1.5 sm:p-1 text-[#C5C8CE] hover:text-[#FFFFFF] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === logicalExecutionOrder.length - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleMoveLogicalStep(id, 'down');
                                }}
                                aria-label="Move execution step later"
                                className="rounded p-1.5 sm:p-1 text-[#C5C8CE] hover:text-[#FFFFFF] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemovePlacedCube(id);
                                }}
                                aria-label="Remove cube from platform"
                                className="rounded p-1.5 sm:p-1 text-[#FDA4AF] hover:bg-[#E11D48]/30 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </footer>

      {/* 7. SIMPLIFIED MISSION BRIEF MODAL */}
      <AnimatePresence>
        {showInstructionsModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="brief-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="relative w-full max-w-xl max-h-[90vh] overflow-y-auto"
            >
              <div className="mb-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowInstructionsModal(false)}
                  aria-label="Close Mission Summary"
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] p-2 text-[#C5C8CE] hover:text-[#FFFFFF] cursor-pointer"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <SimplifiedMissionCard
                data={simplifiedBriefData}
                headingId="brief-title"
                reducedMotion={reducedMotion}
                ambientGlow={ambientGlow}
                nonEssentialMotion={nonEssentialMotion}
                primaryLabel="Return to 3D World"
                onPrimaryAction={() => setShowInstructionsModal(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 8. 2D ACCESSIBLE DRAWER (For screen-readers or keyboard-only accessibility) */}
      <AnimatePresence>
        {showAccessibleDrawer && (
          <aside
            role="region"
            aria-label="2D Accessible Sequence View"
            className="fixed left-4 bottom-24 z-40 w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-[#0076AD]/60 bg-[#171A20]/98 p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#C5C8CE]/15 pb-2">
              <span className="font-display text-xs font-bold text-[#38BDF8]">2D ACCESSIBLE CODE LIST</span>
              <button
                type="button"
                onClick={() => setShowAccessibleDrawer(false)}
                className="rounded p-1 text-[#C5C8CE] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 max-h-60 overflow-y-auto space-y-1.5 text-xs font-mono">
              {logicalExecutionOrder.length === 0 ? (
                <p className="text-[#C5C8CE]/60 italic py-2">No blocks on platform yet.</p>
              ) : (
                logicalExecutionOrder.map((id, i) => {
                  const placed = findPlacedCubeById(spatialPlacedCubes, id);
                  const b = placed?.instructionData ?? availableBlocks.find((item) => item.id === id);
                  if (!b) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-2.5 py-1.5"
                    >
                      <span className="text-[#38BDF8] font-bold">#{i + 1}</span>
                      {placed && (
                        <span className="text-[10px] text-[#C5C8CE]">
                          ({placed.x},{placed.y},{placed.z})
                        </span>
                      )}
                      <span className="flex-1 truncate text-[#FFFFFF]">{b.text}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePlacedCube(id)}
                        className="text-[#FDA4AF] hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}
      </AnimatePresence>
    </motion.main>
  );
}
