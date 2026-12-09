import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Byte3DViewer } from './Byte3DViewer';
import {
  BYTE_EMOTION_LABELS,
  useByteEmotionSafe,
} from '../../context/ByteEmotionContext';
import type { ByteEmotion } from '../../types/game';

export const BYTE_ASSET_PATH = '/assets/aistudio/Byte_7f75e521.jpg';

interface ByteMascotProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  floating?: boolean;
  reducedMotion?: boolean;
  showHalo?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  emotion?: ByteEmotion;
  className?: string;
}

const SIZE_MAP: Record<NonNullable<ByteMascotProps['size']>, string> = {
  sm: 'w-20 h-24',
  md: 'w-32 h-40',
  lg: 'w-44 h-56 sm:w-52 sm:h-64',
  xl: 'w-52 h-64 sm:w-64 sm:h-80',
};

let cachedStyledUrl: string | null = null;
let extractionPromise: Promise<string> | null = null;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleColorRamp(
  lumNorm: number,
  stops: ReadonlyArray<readonly [number, number, number, number]>
): [number, number, number] {
  if (lumNorm <= stops[0][0]) {
    return [stops[0][1], stops[0][2], stops[0][3]];
  }
  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1];
    const curr = stops[i];
    if (lumNorm <= curr[0]) {
      const localT = (lumNorm - prev[0]) / (curr[0] - prev[0]);
      return [
        lerp(prev[1], curr[1], localT),
        lerp(prev[2], curr[2], localT),
        lerp(prev[3], curr[3], localT),
      ];
    }
  }
  const last = stops[stops.length - 1];
  return [last[1], last[2], last[3]];
}

const METALLIC_CHASSIS_RAMP: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0.0, 15, 18, 24],
  [0.35, 58, 67, 82],
  [0.72, 146, 154, 166],
  [0.9, 197, 200, 206],
  [1.0, 232, 236, 242],
];

const BLUE_ACCENT_RAMP: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0.0, 15, 18, 24],
  [0.5, 0, 82, 124],
  [0.82, 0, 118, 173],
  [1.0, 102, 192, 235],
];

export function preloadByteMascot(): Promise<string> {
  return getStyledByteUrl();
}

function getStyledByteUrl(): Promise<string> {
  if (cachedStyledUrl) return Promise.resolve(cachedStyledUrl);
  if (extractionPromise) return extractionPromise;

  extractionPromise = new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }

        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const total = w * h;

        const lum = new Uint8Array(total);
        for (let i = 0; i < total; i++) {
          const p = i * 4;
          lum[i] = Math.round(
            data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114
          );
        }

        const bgMask = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const seedIfWhite = (idx: number, threshold = 232) => {
          if (idx >= 0 && idx < total && !bgMask[idx] && lum[idx] >= threshold) {
            bgMask[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          seedIfWhite(x);
          seedIfWhite((h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          seedIfWhite(y * w);
          seedIfWhite(y * w + (w - 1));
        }

        seedIfWhite(Math.round(h * 0.775) * w + Math.round(w * 0.508), 232);
        seedIfWhite(Math.round(h * 0.719) * w + Math.round(w * 0.351), 232);

        const bgThreshold = 212;
        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;

          if (x > 0 && !bgMask[idx - 1] && lum[idx - 1] >= bgThreshold) {
            bgMask[idx - 1] = 1;
            queue[tail++] = idx - 1;
          }
          if (x < w - 1 && !bgMask[idx + 1] && lum[idx + 1] >= bgThreshold) {
            bgMask[idx + 1] = 1;
            queue[tail++] = idx + 1;
          }
          if (y > 0 && !bgMask[idx - w] && lum[idx - w] >= bgThreshold) {
            bgMask[idx - w] = 1;
            queue[tail++] = idx - w;
          }
          if (y < h - 1 && !bgMask[idx + w] && lum[idx + w] >= bgThreshold) {
            bgMask[idx + w] = 1;
            queue[tail++] = idx + w;
          }
        }

        const accentMask = new Uint8Array(total);
        const regionVisited = new Uint8Array(total);
        const regionIndices = new Int32Array(2000);

        const markBlueRegion = (normX: number, normY: number) => {
          const sx = Math.round(w * normX);
          const sy = Math.round(h * normY);
          const startIdx = sy * w + sx;
          if (
            startIdx < 0 ||
            startIdx >= total ||
            bgMask[startIdx] ||
            lum[startIdx] < 190 ||
            regionVisited[startIdx]
          ) {
            return;
          }

          let rHead = 0;
          let rTail = 0;
          regionVisited[startIdx] = 1;
          regionIndices[rTail++] = startIdx;

          while (rHead < rTail) {
            const idx = regionIndices[rHead++];
            if (rTail >= 1800) {
              return;
            }
            const x = idx % w;
            const y = (idx - x) / w;

            const neighbors = [
              x > 0 ? idx - 1 : -1,
              x < w - 1 ? idx + 1 : -1,
              y > 0 ? idx - w : -1,
              y < h - 1 ? idx + w : -1,
            ];

            for (let n = 0; n < 4; n++) {
              const ni = neighbors[n];
              if (
                ni >= 0 &&
                !bgMask[ni] &&
                !regionVisited[ni] &&
                lum[ni] >= 185
              ) {
                regionVisited[ni] = 1;
                regionIndices[rTail++] = ni;
              }
            }
          }

          for (let k = 0; k < rTail; k++) {
            accentMask[regionIndices[k]] = 1;
          }
        };

        markBlueRegion(349 / 992, 74 / 1056);
        markBlueRegion(616 / 992, 76 / 1056);
        markBlueRegion(524 / 992, 585 / 1056);
        markBlueRegion(604 / 992, 582 / 1056);
        markBlueRegion(515 / 992, 681 / 1056);
        markBlueRegion(563 / 992, 679 / 1056);
        markBlueRegion(612 / 992, 676 / 1056);
        markBlueRegion(274 / 992, 341 / 1056);

        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;

        for (let i = 0; i < total; i++) {
          const p = i * 4;
          if (bgMask[i]) {
            data[p + 3] = 0;
            continue;
          }

          const x = i % w;
          const y = (i - x) / w;

          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;

          const lumNorm = lum[i] / 255;
          let [r, g, b] = accentMask[i]
            ? sampleColorRamp(lumNorm, BLUE_ACCENT_RAMP)
            : sampleColorRamp(lumNorm, METALLIC_CHASSIS_RAMP);

          const inEyeRegion =
            y > h * 0.22 &&
            y < h * 0.39 &&
            x > w * 0.4 &&
            x < w * 0.73 &&
            !accentMask[i];

          if (inEyeRegion && lum[i] > 230) {
            const eyeT = (lum[i] - 230) / 25;
            r = lerp(r, 255, eyeT * 0.85);
            g = lerp(g, 255, eyeT * 0.85);
            b = lerp(b, 255, eyeT * 0.85);
          }

          if (!accentMask[i] && lum[i] > 95 && x < w * 0.44) {
            const rimStrength = (1 - x / (w * 0.44)) * 0.14;
            r = lerp(r, 0, rimStrength);
            g = lerp(g, 118, rimStrength);
            b = lerp(b, 173, rimStrength);
          }

          data[p] = Math.round(r);
          data[p + 1] = Math.round(g);
          data[p + 2] = Math.round(b);

          const touchesBg =
            (x > 0 && bgMask[i - 1]) ||
            (x < w - 1 && bgMask[i + 1]) ||
            (y > 0 && bgMask[i - w]) ||
            (y < h - 1 && bgMask[i + w]);

          if (touchesBg && lum[i] > 140) {
            const t = Math.max(0, Math.min(1, (220 - lum[i]) / 80));
            data[p + 3] = Math.round(t * 255);
            data[p] = Math.round(data[p] * t);
            data[p + 1] = Math.round(data[p + 1] * t);
            data[p + 2] = Math.round(data[p + 2] * t);
          }
        }

        ctx.putImageData(imgData, 0, 0);

        const pad = 16;
        const cx = Math.max(0, minX - pad);
        const cy = Math.max(0, minY - pad);
        const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
        const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cw;
        outCanvas.height = ch;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          reject(new Error('Output canvas context unavailable'));
          return;
        }
        outCtx.drawImage(canvas, cx, cy, cw, ch, 0, 0, cw, ch);

        outCanvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('Failed to encode styled Byte PNG'));
            return;
          }
          const url = URL.createObjectURL(blob);
          cachedStyledUrl = url;
          resolve(url);
        }, 'image/png');
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Failed to load Byte image'));
    img.src = BYTE_ASSET_PATH;
  });

  return extractionPromise;
}

function getEmotionHaloGradient(emotion: ByteEmotion): string {
  switch (emotion) {
    case 'EXCITED':
    case 'CELEBRATING':
      return 'radial-gradient(circle, rgba(0, 148, 214, 0.48) 0%, rgba(255, 255, 255, 0.16) 44%, rgba(23, 26, 32, 0) 74%)';
    case 'PROUD':
      return 'radial-gradient(circle, rgba(56, 189, 248, 0.44) 0%, rgba(0, 118, 173, 0.18) 48%, rgba(23, 26, 32, 0) 74%)';
    case 'HAPPY':
      return 'radial-gradient(circle, rgba(0, 136, 199, 0.42) 0%, rgba(0, 118, 173, 0.14) 48%, rgba(23, 26, 32, 0) 74%)';
    case 'SAD':
      return 'radial-gradient(circle, rgba(148, 163, 184, 0.24) 0%, rgba(0, 118, 173, 0.08) 48%, rgba(23, 26, 32, 0) 74%)';
    case 'THINKING':
    case 'CURIOUS':
      return 'radial-gradient(circle, rgba(0, 118, 173, 0.4) 0%, rgba(197, 200, 206, 0.14) 48%, rgba(23, 26, 32, 0) 74%)';
    case 'IDLE':
    default:
      return 'radial-gradient(circle, rgba(0, 118, 173, 0.34) 0%, rgba(0, 118, 173, 0.10) 48%, rgba(23, 26, 32, 0) 74%)';
  }
}

/**
 * Renders Byte as a real 3D Three.js character with articulated facial expressions,
 * falling back to the reference asset sprite only if WebGL is unavailable.
 */
export function ByteMascot({
  size = 'lg',
  floating = true,
  reducedMotion = false,
  showHalo = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  emotion,
  className = '',
}: ByteMascotProps) {
  const byteContext = useByteEmotionSafe();
  const activeEmotion: ByteEmotion = emotion ?? byteContext?.emotion ?? 'IDLE';

  const [useFallback2D, setUseFallback2D] = useState(false);
  const [spriteUrl, setSpriteUrl] = useState<string | null>(cachedStyledUrl);
  const [imgError, setImgError] = useState(false);

  const handleWebGLUnavailable = useCallback(() => {
    setUseFallback2D(true);
  }, []);

  useEffect(() => {
    if (!useFallback2D) return;
    let active = true;
    if (!cachedStyledUrl) {
      getStyledByteUrl()
        .then((url) => {
          if (active) setSpriteUrl(url);
        })
        .catch(() => {
          if (active) setImgError(true);
        });
    }
    return () => {
      active = false;
    };
  }, [useFallback2D]);

  return (
    <div
      role="img"
      data-byte-emotion={activeEmotion}
      aria-label={BYTE_EMOTION_LABELS[activeEmotion]}
      className={`relative flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
    >
      {showHalo && ambientGlow && (
        <motion.div
          aria-hidden="true"
          className="cb-ambient-glow pointer-events-none absolute inset-0 rounded-full"
          animate={
            reducedMotion || !nonEssentialMotion
              ? { opacity: 1, scale: 1.22 }
              : activeEmotion === 'CELEBRATING' || activeEmotion === 'EXCITED'
              ? { opacity: [0.82, 1, 0.82], scale: [1.18, 1.32, 1.18] }
              : { opacity: [0.75, 0.95, 0.75], scale: [1.2, 1.26, 1.2] }
          }
          transition={
            reducedMotion || !nonEssentialMotion
              ? { duration: 0.2 }
              : { duration: 2.8, repeat: Infinity, ease: 'easeInOut' }
          }
          style={{
            background: getEmotionHaloGradient(activeEmotion),
          }}
        />
      )}

      {!useFallback2D ? (
        <div aria-hidden="true" className="relative z-10 h-full w-full">
          <Byte3DViewer
            emotion={activeEmotion}
            floating={floating && nonEssentialMotion}
            reducedMotion={reducedMotion}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
            onWebGLUnavailable={handleWebGLUnavailable}
          />
        </div>
      ) : spriteUrl && !imgError ? (
        <img
          src={spriteUrl}
          alt={BYTE_EMOTION_LABELS[activeEmotion]}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="pointer-events-none relative z-10 h-full w-full object-contain drop-shadow-[0_14px_28px_rgba(0,0,0,0.6)] select-none"
        />
      ) : (
        <div className="relative z-10 flex h-full w-full flex-col items-center justify-center rounded-2xl border border-[#0076AD]/40 bg-[#1D2129] text-center">
          <span className="font-display text-sm font-bold tracking-wider text-[#FFFFFF]">
            BYTE
          </span>
          <span className="text-xs text-[#C5C8CE]">3D Robot</span>
        </div>
      )}
    </div>
  );
}
