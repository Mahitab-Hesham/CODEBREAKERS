import * as THREE from 'three';

export type CodeBlockCategory =
  | 'variables'
  | 'conditions'
  | 'actions'
  | 'functions'
  | 'distractor';

export interface BlockStyleMeta {
  category: CodeBlockCategory;
  color: string;
  emissive: string;
  accent: string;
  label: string;
  shortTag: string;
  glyph: string;
  heightScale: number;
  depthScale: number;
}

export interface DistinctCubePaletteEntry {
  color: string;
  emissive: string;
  accent: string;
}

/**
 * Distinct high-contrast color palette so every cube in a challenge has its own
 * unmistakable color while harmonizing with CODEBREAKERS' dark slate & cyan aesthetic.
 */
export const DISTINCT_CUBE_PALETTE: DistinctCubePaletteEntry[] = [
  { color: '#0284C7', emissive: '#075985', accent: '#BAE6FD' }, // Ocean Cobalt
  { color: '#7C3AED', emissive: '#4C1D95', accent: '#DDD6FE' }, // Electric Violet
  { color: '#0D9488', emissive: '#115E59', accent: '#99F6E4' }, // Jade Teal
  { color: '#D97706', emissive: '#92400E', accent: '#FDE68A' }, // Warm Amber
  { color: '#E11D48', emissive: '#881337', accent: '#FECDD3' }, // Ruby Coral
  { color: '#2563EB', emissive: '#1E3A8A', accent: '#BFDBFE' }, // Royal Blue
  { color: '#059669', emissive: '#064E3B', accent: '#A7F3D0' }, // Emerald Mint
  { color: '#C026D3', emissive: '#701A75', accent: '#F5D0FE' }, // Neon Magenta
  { color: '#0891B2', emissive: '#164E63', accent: '#A5F3FC' }, // Arctic Cyan
  { color: '#4F46E5', emissive: '#312E81', accent: '#C7D2FE' }, // Deep Indigo
];

export const CUBE_DIMENSIONS = {
  width: 1.18,
  height: 0.96,
  depth: 1.18,
} as const;

export const BLOCK_CATEGORY_STYLES: Record<CodeBlockCategory, BlockStyleMeta> = {
  variables: {
    category: 'variables',
    color: '#0284C7',
    emissive: '#075985',
    accent: '#BAE6FD',
    label: 'Variable',
    shortTag: 'VAR',
    glyph: '=',
    heightScale: 1.0,
    depthScale: 1.0,
  },
  conditions: {
    category: 'conditions',
    color: '#7C3AED',
    emissive: '#4C1D95',
    accent: '#DDD6FE',
    label: 'Condition',
    shortTag: 'IF',
    glyph: '?',
    heightScale: 1.0,
    depthScale: 1.0,
  },
  actions: {
    category: 'actions',
    color: '#0EA5E9',
    emissive: '#0369A1',
    accent: '#E0F2FE',
    label: 'Action',
    shortTag: 'ACT',
    glyph: '>',
    heightScale: 1.0,
    depthScale: 1.0,
  },
  functions: {
    category: 'functions',
    color: '#0D9488',
    emissive: '#115E59',
    accent: '#99F6E4',
    label: 'Function',
    shortTag: 'FN',
    glyph: 'ƒ',
    heightScale: 1.0,
    depthScale: 1.0,
  },
  distractor: {
    category: 'distractor',
    color: '#E11D48',
    emissive: '#881337',
    accent: '#FECDD3',
    label: 'Distractor',
    shortTag: 'CHK',
    glyph: '!',
    heightScale: 1.0,
    depthScale: 1.0,
  },
};

export function classifySyntaxCategory(text: string): Exclude<CodeBlockCategory, 'distractor'> {
  const trimmed = text.trim();
  if (/^(if|else|\}\s*else)\b/.test(trimmed)) {
    return 'conditions';
  }
  if (
    /^(function|return)\b/.test(trimmed) ||
    (/^[a-zA-Z_]\w*\s*\(/.test(trimmed) && !/^(print|if|for|while)\b/.test(trimmed))
  ) {
    return 'functions';
  }
  if (
    /^(let|const|var)\b/.test(trimmed) ||
    /^[a-zA-Z_]\w*\s*=(?!=)/.test(trimmed)
  ) {
    return 'variables';
  }
  return 'actions';
}

export function getBlockStyleMeta(
  text: string,
  isCorrect: boolean,
  revealDistractor = true,
  colorIndex?: number
): BlockStyleMeta {
  const base =
    !isCorrect && revealDistractor
      ? BLOCK_CATEGORY_STYLES.distractor
      : BLOCK_CATEGORY_STYLES[classifySyntaxCategory(text)];

  if (typeof colorIndex === 'number' && colorIndex >= 0) {
    const palette =
      DISTINCT_CUBE_PALETTE[colorIndex % DISTINCT_CUBE_PALETTE.length];
    return {
      ...base,
      color: palette.color,
      emissive: palette.emissive,
      accent: palette.accent,
    };
  }

  return base;
}

export function createRoundedRectShape(
  width: number,
  height: number,
  radius: number
): THREE.Shape {
  const shape = new THREE.Shape();
  const r = Math.min(radius, width * 0.45, height * 0.45);
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + height - r);
  shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  shape.lineTo(x + r, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

export function createRoundedBlockGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.08,
  bevel = 0.032
): THREE.ExtrudeGeometry {
  const innerW = Math.max(0.2, width - bevel * 2);
  const innerH = Math.max(0.16, height - bevel * 2);
  const innerD = Math.max(0.12, depth - bevel * 2);
  const shape = createRoundedRectShape(innerW, innerH, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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
}

function wrapCodeLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const trimmed = text.trim();
  if (ctx.measureText(trimmed).width <= maxWidth || trimmed.length <= 16) {
    return [trimmed];
  }
  // Split cleanly around operators or spaces into at most 2 centered lines
  const tokens = trimmed.split(/(\s+)/).filter(Boolean);
  if (tokens.length > 1) {
    const mid = Math.ceil(trimmed.length / 2);
    let bestSplit = -1;
    let bestDelta = Infinity;
    let cursor = 0;
    for (let i = 0; i < tokens.length - 1; i++) {
      cursor += tokens[i].length;
      if (/^\s+$/.test(tokens[i])) {
        const delta = Math.abs(cursor - mid);
        if (delta < bestDelta) {
          bestDelta = delta;
          bestSplit = i;
        }
      }
    }
    if (bestSplit > 0) {
      const line1 = tokens.slice(0, bestSplit).join('').trim();
      const line2 = tokens.slice(bestSplit + 1).join('').trim();
      if (line1 && line2) return [line1, line2];
    }
  }
  const half = Math.ceil(trimmed.length / 2);
  return [trimmed.slice(0, half), trimmed.slice(half)];
}

export interface BlockFaceTextureOptions {
  text: string;
  style: BlockStyleMeta;
  stepNumber?: number;
  selected?: boolean;
  flaggedIncorrect?: boolean;
  maxAnisotropy?: number;
  showCategoryBadge?: boolean;
}

/**
 * Generates a crisp, centered front-face monospace plaque texture for 3D cubes.
 * The programming statement is centered horizontally and vertically on the front face.
 */
export function createCodeFaceTexture({
  text,
  style,
  stepNumber,
  selected = false,
  flaggedIncorrect = false,
  maxAnisotropy = 2,
  showCategoryBadge = true,
}: BlockFaceTextureOptions): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 448;
  const ctx = canvas.getContext('2d');

  const activeBorder = flaggedIncorrect
    ? '#E11D48'
    : selected
    ? '#FFFFFF'
    : style.accent;

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark recessed screen plate with high contrast against vibrant cube body
    ctx.fillStyle = '#0B1018';
    fillRoundedRect(ctx, 14, 14, canvas.width - 28, canvas.height - 28, 36);
    ctx.fill();

    // Inner color-matched accent rim
    ctx.strokeStyle = activeBorder;
    ctx.lineWidth = selected ? 14 : 10;
    fillRoundedRect(ctx, 18, 18, canvas.width - 36, canvas.height - 36, 32);
    ctx.stroke();

    // Subtle colored header bar at top edge for category/step context (keeps statement dead-center)
    if (showCategoryBadge || typeof stepNumber === 'number') {
      const tagText =
        typeof stepNumber === 'number'
          ? `#${stepNumber} · ${style.label.toUpperCase()}`
          : style.label.toUpperCase();

      ctx.fillStyle = `${style.color}44`;
      fillRoundedRect(ctx, canvas.width / 2 - 132, 34, 264, 48, 14);
      ctx.fill();
      ctx.strokeStyle = style.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = style.accent;
      ctx.font = 'bold 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagText, canvas.width / 2, 59);
    }

    // Centered programming statement (horizontally & vertically centered)
    const maxTextWidth = canvas.width - 84;
    const baseFontSize =
      text.length > 26 ? 44 : text.length > 18 ? 50 : text.length > 12 ? 56 : 64;
    ctx.font = `bold ${baseFontSize}px "JetBrains Mono", "Fira Code", monospace`;

    const lines = wrapCodeLines(ctx, text, maxTextWidth);
    const activeFontSize = lines.length > 1 ? Math.min(baseFontSize, 46) : baseFontSize;
    ctx.font = `bold ${activeFontSize}px "JetBrains Mono", "Fira Code", monospace`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const centerY = showCategoryBadge || typeof stepNumber === 'number'
      ? canvas.height * 0.56
      : canvas.height * 0.5;

    if (lines.length === 1) {
      ctx.fillText(lines[0], canvas.width / 2, centerY, maxTextWidth);
    } else {
      const lineGap = activeFontSize * 1.24;
      ctx.fillText(lines[0], canvas.width / 2, centerY - lineGap * 0.5, maxTextWidth);
      ctx.fillText(lines[1], canvas.width / 2, centerY + lineGap * 0.5, maxTextWidth);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export interface PuzzleCubeMeshRecord {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  pegs: THREE.Mesh[];
  sideConnectors: THREE.Mesh[];
  faceMesh: THREE.Mesh;
  topBadgeMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  baseColor: string;
  baseEmissive: string;
  categoryLabel: string;
  blockId: string;
  text: string;
  isCorrect: boolean;
  category: CodeBlockCategory;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
  setSelected: (selected: boolean, glow: boolean) => void;
  setError: (isError: boolean, glow: boolean) => void;
  setSuccess: (isSuccess: boolean, glow: boolean) => void;
}

export function createTopGlyphTexture(
  glyph: string,
  color: string,
  maxAnisotropy = 2
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#0F141E';
    ctx.beginPath();
    ctx.arc(128, 128, 116, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.fillStyle = `${color}44`;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 110px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, 128, 132);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createPuzzleCubeMesh({
  blockId,
  text,
  isCorrect,
  maxAnisotropy = 2,
  revealDistractor = false,
  stepNumber,
  colorIndex,
}: {
  blockId: string;
  text: string;
  isCorrect: boolean;
  maxAnisotropy?: number;
  revealDistractor?: boolean;
  stepNumber?: number;
  colorIndex?: number;
}): PuzzleCubeMeshRecord {
  const group = new THREE.Group();
  const style = getBlockStyleMeta(text, isCorrect, revealDistractor, colorIndex);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const cubeW = CUBE_DIMENSIONS.width;
  const cubeH = CUBE_DIMENSIONS.height;
  const cubeD = CUBE_DIMENSIONS.depth;

  const bodyGeo = createRoundedBlockGeometry(cubeW, cubeH, cubeD, 0.1, 0.036);
  geometries.push(bodyGeo);

  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: style.color,
    emissive: style.emissive,
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.16,
    clearcoat: 0.48,
    clearcoatRoughness: 0.2,
  });
  materials.push(bodyMaterial);

  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMaterial);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  const connectorMat = new THREE.MeshStandardMaterial({
    color: style.accent,
    emissive: style.color,
    emissiveIntensity: 0.42,
    roughness: 0.24,
    metalness: 0.32,
  });
  materials.push(connectorMat);

  const socketMat = new THREE.MeshStandardMaterial({
    color: '#0A0E16',
    roughness: 0.72,
    metalness: 0.18,
  });
  materials.push(socketMat);

  const socketRimMat = new THREE.MeshStandardMaterial({
    color: style.accent,
    emissive: style.color,
    emissiveIntensity: 0.3,
    roughness: 0.32,
    metalness: 0.4,
  });
  materials.push(socketRimMat);

  // 1. VERTICAL INTERLOCK: Dual top male pegs (+Y) and matching bottom female sockets (-Y)
  const pegGeo = new THREE.CylinderGeometry(0.13, 0.14, 0.15, 22);
  const pegCapGeo = new THREE.SphereGeometry(0.13, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const socketGeo = new THREE.CylinderGeometry(0.16, 0.145, 0.085, 22);
  const socketRimGeo = new THREE.TorusGeometry(0.165, 0.022, 10, 24);
  socketRimGeo.rotateX(Math.PI * 0.5);
  geometries.push(pegGeo, pegCapGeo, socketGeo, socketRimGeo);

  const pegs: THREE.Mesh[] = [];
  const pegXOffsets = [-0.31, 0.31];
  pegXOffsets.forEach((px) => {
    const peg = new THREE.Mesh(pegGeo, connectorMat);
    peg.position.set(px, cubeH * 0.5 + 0.068, 0);
    peg.castShadow = true;
    const cap = new THREE.Mesh(pegCapGeo, connectorMat);
    cap.position.set(0, 0.074, 0);
    peg.add(cap);
    group.add(peg);
    pegs.push(peg);

    const socket = new THREE.Mesh(socketGeo, socketMat);
    socket.position.set(px, -(cubeH * 0.5 - 0.032), 0);
    const rim = new THREE.Mesh(socketRimGeo, socketRimMat);
    rim.position.set(px, -(cubeH * 0.5 + 0.004), 0);
    group.add(socket, rim);
  });

  // Top center glyph disc
  const topBadgeTex = createTopGlyphTexture(style.glyph, style.color, maxAnisotropy);
  textures.push(topBadgeTex);

  const topBadgeGeo = new THREE.CylinderGeometry(0.175, 0.175, 0.014, 24);
  geometries.push(topBadgeGeo);

  const topBadgeMat = new THREE.MeshStandardMaterial({
    map: topBadgeTex,
    roughness: 0.25,
    metalness: 0.2,
    emissive: '#FFFFFF',
    emissiveMap: topBadgeTex,
    emissiveIntensity: 0.32,
  });
  materials.push(topBadgeMat);

  const topBadgeMesh = new THREE.Mesh(topBadgeGeo, topBadgeMat);
  topBadgeMesh.position.set(0, cubeH * 0.5 + 0.008, 0);
  group.add(topBadgeMesh);

  // 2. HORIZONTAL X-AXIS INTERLOCK: Right (+X) male puzzle pin + Left (-X) female socket
  const sideConnectors: THREE.Mesh[] = [];

  const rightNeckGeo = new THREE.CylinderGeometry(0.095, 0.11, 0.11, 20);
  rightNeckGeo.rotateZ(-Math.PI * 0.5);
  const rightHeadGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.09, 20);
  rightHeadGeo.rotateZ(-Math.PI * 0.5);
  const leftSocketBoreGeo = new THREE.CylinderGeometry(0.165, 0.15, 0.09, 20);
  leftSocketBoreGeo.rotateZ(Math.PI * 0.5);
  const leftSocketRimGeo = new THREE.TorusGeometry(0.17, 0.024, 10, 24);
  leftSocketRimGeo.rotateY(Math.PI * 0.5);
  geometries.push(rightNeckGeo, rightHeadGeo, leftSocketBoreGeo, leftSocketRimGeo);

  const rightNeck = new THREE.Mesh(rightNeckGeo, connectorMat);
  rightNeck.position.set(cubeW * 0.5 + 0.048, 0, 0);
  rightNeck.castShadow = true;
  const rightHead = new THREE.Mesh(rightHeadGeo, connectorMat);
  rightHead.position.set(0.055, 0, 0);
  rightNeck.add(rightHead);
  group.add(rightNeck);
  sideConnectors.push(rightNeck);

  const leftSocketBore = new THREE.Mesh(leftSocketBoreGeo, socketMat);
  leftSocketBore.position.set(-(cubeW * 0.5 - 0.036), 0, 0);
  const leftSocketRim = new THREE.Mesh(leftSocketRimGeo, socketRimMat);
  leftSocketRim.position.set(-(cubeW * 0.5 + 0.004), 0, 0);
  group.add(leftSocketBore, leftSocketRim);

  // 3. HORIZONTAL Z-AXIS INTERLOCK (below the front statement plate so text stays 100% unobstructed)
  const zTabY = -cubeH * 0.37;
  const backPegGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.12, 18);
  backPegGeo.rotateX(-Math.PI * 0.5);
  const backHeadGeo = new THREE.SphereGeometry(0.105, 14, 12);
  const frontSocketBoreGeo = new THREE.CylinderGeometry(0.12, 0.105, 0.07, 18);
  frontSocketBoreGeo.rotateX(Math.PI * 0.5);
  const frontSocketRimGeo = new THREE.TorusGeometry(0.125, 0.018, 8, 20);
  geometries.push(backPegGeo, backHeadGeo, frontSocketBoreGeo, frontSocketRimGeo);

  const backPeg = new THREE.Mesh(backPegGeo, connectorMat);
  backPeg.position.set(0, zTabY, -(cubeD * 0.5 + 0.055));
  const backHead = new THREE.Mesh(backHeadGeo, connectorMat);
  backHead.position.set(0, 0, -0.055);
  backPeg.add(backHead);
  group.add(backPeg);
  sideConnectors.push(backPeg);

  const frontSocket = new THREE.Mesh(frontSocketBoreGeo, socketMat);
  frontSocket.position.set(0, zTabY, cubeD * 0.5 - 0.025);
  const frontSocketRim = new THREE.Mesh(frontSocketRimGeo, socketRimMat);
  frontSocketRim.position.set(0, zTabY, cubeD * 0.5 + 0.006);
  group.add(frontSocket, frontSocketRim);

  // 4. CENTERED FRONT-FACE PROGRAMMING STATEMENT (ONLY on +Z front face facing main camera)
  const faceTexture = createCodeFaceTexture({
    text,
    style,
    stepNumber,
    maxAnisotropy,
    showCategoryBadge: true,
  });
  textures.push(faceTexture);

  const faceGeo = new THREE.PlaneGeometry(cubeW * 0.88, cubeH * 0.62);
  geometries.push(faceGeo);

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: 0.26,
    metalness: 0.06,
    emissive: '#FFFFFF',
    emissiveMap: faceTexture,
    emissiveIntensity: 0.34,
  });
  materials.push(faceMat);

  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0, 0.09, cubeD * 0.5 + 0.008);
  group.add(faceMesh);

  // Clean decorative circuit bezel on back (-Z), never code text on sides
  const haloGeo = createRoundedBlockGeometry(cubeW + 0.08, cubeH + 0.08, cubeD + 0.08, 0.12, 0.02);
  geometries.push(haloGeo);
  const haloMat = new THREE.MeshBasicMaterial({
    color: '#38BDF8',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  materials.push(haloMat);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  group.add(haloMesh);

  const setSelected = (selected: boolean, glow: boolean) => {
    haloMesh.visible = selected;
    haloMat.opacity = selected ? 0.35 : 0;
    haloMat.color.set(selected ? '#FFFFFF' : '#38BDF8');
    bodyMaterial.emissive.set(selected ? '#38BDF8' : style.emissive);
    bodyMaterial.emissiveIntensity = selected ? (glow ? 0.6 : 0.38) : (glow ? 0.22 : 0.12);
  };

  const setError = (isError: boolean, glow: boolean) => {
    if (isError) {
      bodyMaterial.color.set('#E11D48');
      bodyMaterial.emissive.set('#E11D48');
      bodyMaterial.emissiveIntensity = glow ? 0.78 : 0.48;
      haloMesh.visible = true;
      haloMat.color.set('#FDA4AF');
      haloMat.opacity = 0.45;
    } else {
      bodyMaterial.color.set(style.color);
      bodyMaterial.emissive.set(style.emissive);
      bodyMaterial.emissiveIntensity = glow ? 0.22 : 0.12;
      haloMesh.visible = false;
      haloMat.opacity = 0;
    }
  };

  const setSuccess = (isSuccess: boolean, glow: boolean) => {
    if (isSuccess) {
      bodyMaterial.color.set('#22C55E');
      bodyMaterial.emissive.set('#22C55E');
      bodyMaterial.emissiveIntensity = glow ? 0.92 : 0.55;
      haloMesh.visible = true;
      haloMat.color.set('#86EFAC');
      haloMat.opacity = 0.5;
    } else {
      bodyMaterial.color.set(style.color);
      bodyMaterial.emissive.set(style.emissive);
      bodyMaterial.emissiveIntensity = glow ? 0.22 : 0.12;
      haloMesh.visible = false;
      haloMat.opacity = 0;
    }
  };

  return {
    group,
    bodyMesh,
    bodyMaterial,
    pegs,
    sideConnectors,
    faceMesh,
    topBadgeMesh,
    haloMesh,
    baseColor: style.color,
    baseEmissive: style.emissive,
    categoryLabel: style.label,
    blockId,
    text,
    isCorrect,
    category: style.category,
    disposables: {
      geometries,
      materials,
      textures,
    },
    setSelected,
    setError,
    setSuccess,
  };
}
