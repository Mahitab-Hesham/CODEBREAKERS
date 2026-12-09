export type CameraMode = 'OVERVIEW' | 'PLATFORM' | 'FOLLOW';

export type ViewportCategory = 'mobile' | 'tablet' | 'desktop';

export interface CameraVector3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraPose {
  position: CameraVector3;
  target: CameraVector3;
  fov: number;
  viewportCategory: ViewportCategory;
}

export interface CameraModeMeta {
  mode: CameraMode;
  label: string;
  shortLabel: string;
  description: string;
}

export const CAMERA_MODE_OPTIONS: CameraModeMeta[] = [
  {
    mode: 'OVERVIEW',
    label: 'Center Stage',
    shortLabel: 'Overview',
    description: 'Balanced overview of the 3D arena, collectible wings, and building platform.',
  },
  {
    mode: 'PLATFORM',
    label: 'Structure Close-Up',
    shortLabel: 'Close-Up',
    description: 'Zoom in closely on placed cubes, code statements, and interlocking connectors.',
  },
  {
    mode: 'FOLLOW',
    label: 'Follow Byte',
    shortLabel: 'Follow',
    description: 'Smoothly track Byte across the arena as he picks up and carries cubes.',
  },
];

export function getViewportCategory(width: number): ViewportCategory {
  if (width < 640) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
}

export function computeResponsiveCameraSettings(
  viewportWidth: number,
  viewportHeight: number
): {
  aspect: number;
  viewportCategory: ViewportCategory;
  fov: number;
  distanceMultiplier: number;
} {
  const safeW = Math.max(240, viewportWidth || 960);
  const safeH = Math.max(240, viewportHeight || 640);
  const aspect = Math.max(0.45, safeW / safeH);
  const viewportCategory = getViewportCategory(safeW);

  // Portrait mobile or narrow tablets need a wider FOV + gentle camera pullback
  // so both collectible wings and the central building platform remain unclipped.
  let fov = 46;
  if (viewportCategory === 'tablet') {
    fov = aspect < 1.0 ? 54 : 49;
  } else if (viewportCategory === 'mobile') {
    fov = aspect < 0.75 ? 58 : 54;
  } else if (aspect < 1.15) {
    fov = 52;
  }

  let distanceMultiplier = 1.0;
  if (aspect < 1.0) {
    distanceMultiplier = Math.min(1.42, 1.0 + (1.0 - aspect) * 0.58);
  } else if (aspect < 1.35) {
    distanceMultiplier = 1.0 + (1.35 - aspect) * 0.22;
  }

  return {
    aspect,
    viewportCategory,
    fov,
    distanceMultiplier,
  };
}

export function computeCameraPose({
  mode,
  viewportWidth,
  viewportHeight,
  platformX,
  bytePos,
  stackMaxY = 0,
}: {
  mode: CameraMode;
  viewportWidth: number;
  viewportHeight: number;
  platformX: number;
  bytePos: { x: number; y: number; z: number };
  stackMaxY?: number;
}): CameraPose {
  const { aspect, viewportCategory, fov, distanceMultiplier } =
    computeResponsiveCameraSettings(viewportWidth, viewportHeight);

  if (mode === 'PLATFORM') {
    // Tight close-up framing the assembled cubes front-and-center so code labels & pegs/sockets are sharp.
    const heightLift = Math.max(0, stackMaxY) * 0.34;
    const closePullback = aspect < 0.85 ? 1.24 : aspect < 1.15 ? 1.12 : 1.0;
    return {
      position: {
        x: platformX,
        y: (2.3 + heightLift * 0.85) * (viewportCategory === 'mobile' ? 1.08 : 1.0),
        z: 4.55 * closePullback,
      },
      target: {
        x: platformX,
        y: 1.02 + heightLift,
        z: 0.12,
      },
      fov: Math.max(42, fov - 3),
      viewportCategory,
    };
  }

  if (mode === 'FOLLOW') {
    // Active chase camera locked closely on Byte as he walks between wings and platform.
    const chasePullback = aspect < 0.85 ? 1.22 : aspect < 1.15 ? 1.1 : 1.0;
    return {
      position: {
        x: bytePos.x * 0.88 + 0.55,
        y: (3.25 + Math.max(0, bytePos.y) * 0.5) * (viewportCategory === 'mobile' ? 1.12 : 1.0),
        z: bytePos.z + 4.85 * chasePullback,
      },
      target: {
        x: bytePos.x,
        y: 0.92 + Math.max(0, bytePos.y) * 0.65,
        z: bytePos.z - 0.15,
      },
      fov: Math.min(60, fov + 1),
      viewportCategory,
    };
  }

  // Default OVERVIEW ("Center Stage"): balanced arena overview showing wings, platform, and reactor.
  return {
    position: {
      x: 0,
      y: 5.75 * Math.min(1.26, distanceMultiplier),
      z: 10.1 * distanceMultiplier,
    },
    target: {
      x: 0,
      y: 0.9,
      z: -0.35,
    },
    fov,
    viewportCategory,
  };
}
