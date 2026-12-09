import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  type AccessibilityPreferences,
  type AnimationPreference,
  type LearningPace,
} from '../types/game';

export const ACCESSIBILITY_STORAGE_KEY = 'codebreakers_accessibility';

export interface ResolvedVisualPreferences {
  effectiveReducedMotion: boolean;
  focusModeActive: boolean;
  enableBackgroundAnimations: boolean;
  enableDecorativeParticles: boolean;
  enableAmbientGlow: boolean;
  enableNonEssentialMotion: boolean;
}

export function normalizeAccessibilityPreferences(
  raw: unknown
): AccessibilityPreferences {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
  const src = raw as Partial<Record<keyof AccessibilityPreferences, unknown>>;
  const fontSize =
    src.fontSize === 'large' || src.fontSize === 'xlarge' || src.fontSize === 'normal'
      ? src.fontSize
      : DEFAULT_ACCESSIBILITY_PREFERENCES.fontSize;

  const learningPace: LearningPace =
    src.learningPace === 'standard' ||
    src.learningPace === 'extended' ||
    src.learningPace === 'untimed'
      ? src.learningPace
      : DEFAULT_ACCESSIBILITY_PREFERENCES.learningPace;

  return {
    highContrast:
      src.highContrast !== undefined
        ? Boolean(src.highContrast)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.highContrast,
    fontSize,
    screenReaderSupport:
      src.screenReaderSupport !== undefined
        ? Boolean(src.screenReaderSupport)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.screenReaderSupport,
    captions:
      src.captions !== undefined
        ? Boolean(src.captions)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.captions,
    keyboardNavigation:
      src.keyboardNavigation !== undefined
        ? Boolean(src.keyboardNavigation)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.keyboardNavigation,
    dyslexiaFriendlyFont:
      src.dyslexiaFriendlyFont !== undefined
        ? Boolean(src.dyslexiaFriendlyFont)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.dyslexiaFriendlyFont,
    textSpacing:
      src.textSpacing !== undefined
        ? Boolean(src.textSpacing)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.textSpacing,
    simplifiedInstructions:
      src.simplifiedInstructions !== undefined
        ? Boolean(src.simplifiedInstructions)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.simplifiedInstructions,
    reducedAnimations:
      src.reducedAnimations !== undefined
        ? Boolean(src.reducedAnimations)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.reducedAnimations,
    focusMode:
      src.focusMode !== undefined
        ? Boolean(src.focusMode)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.focusMode,
    backgroundAnimations:
      src.backgroundAnimations !== undefined
        ? Boolean(src.backgroundAnimations)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.backgroundAnimations,
    decorativeParticles:
      src.decorativeParticles !== undefined
        ? Boolean(src.decorativeParticles)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.decorativeParticles,
    ambientGlow:
      src.ambientGlow !== undefined
        ? Boolean(src.ambientGlow)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.ambientGlow,
    nonEssentialMotion:
      src.nonEssentialMotion !== undefined
        ? Boolean(src.nonEssentialMotion)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.nonEssentialMotion,
    stepByStepMode:
      src.stepByStepMode !== undefined
        ? Boolean(src.stepByStepMode)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.stepByStepMode,
    repeatableExplanations:
      src.repeatableExplanations !== undefined
        ? Boolean(src.repeatableExplanations)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.repeatableExplanations,
    learningPace,
    voiceReaderEnabled:
      src.voiceReaderEnabled !== undefined
        ? Boolean(src.voiceReaderEnabled)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.voiceReaderEnabled,
    voiceReaderAutoAnnounce:
      src.voiceReaderAutoAnnounce !== undefined
        ? Boolean(src.voiceReaderAutoAnnounce)
        : DEFAULT_ACCESSIBILITY_PREFERENCES.voiceReaderAutoAnnounce,
    voiceReaderLang:
      typeof src.voiceReaderLang === 'string'
        ? src.voiceReaderLang
        : DEFAULT_ACCESSIBILITY_PREFERENCES.voiceReaderLang,
    voiceReaderRate:
      typeof src.voiceReaderRate === 'number'
        ? src.voiceReaderRate
        : DEFAULT_ACCESSIBILITY_PREFERENCES.voiceReaderRate,
    voiceReaderVoiceName:
      typeof src.voiceReaderVoiceName === 'string'
        ? src.voiceReaderVoiceName
        : DEFAULT_ACCESSIBILITY_PREFERENCES.voiceReaderVoiceName,
  };
}

export function loadLocalAccessibility(): AccessibilityPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
    return normalizeAccessibilityPreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_ACCESSIBILITY_PREFERENCES };
  }
}

export function saveLocalAccessibility(prefs: AccessibilityPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ACCESSIBILITY_STORAGE_KEY,
      JSON.stringify(normalizeAccessibilityPreferences(prefs))
    );
  } catch {
    // Ignore storage quota
  }
}

function mergeExtendedFallback(
  serverData: Record<string, unknown>,
  fallback: AccessibilityPreferences
): AccessibilityPreferences {
  const hasExtendedFields =
    'focusMode' in serverData ||
    'stepByStepMode' in serverData ||
    'learningPace' in serverData;

  if (hasExtendedFields && serverData.extendedStoragePending !== true) {
    return normalizeAccessibilityPreferences(serverData);
  }

  return normalizeAccessibilityPreferences({
    ...fallback,
    ...serverData,
    focusMode:
      'focusMode' in serverData ? serverData.focusMode : fallback.focusMode,
    backgroundAnimations:
      'backgroundAnimations' in serverData
        ? serverData.backgroundAnimations
        : fallback.backgroundAnimations,
    decorativeParticles:
      'decorativeParticles' in serverData
        ? serverData.decorativeParticles
        : fallback.decorativeParticles,
    ambientGlow:
      'ambientGlow' in serverData ? serverData.ambientGlow : fallback.ambientGlow,
    nonEssentialMotion:
      'nonEssentialMotion' in serverData
        ? serverData.nonEssentialMotion
        : fallback.nonEssentialMotion,
    stepByStepMode:
      'stepByStepMode' in serverData
        ? serverData.stepByStepMode
        : fallback.stepByStepMode,
    repeatableExplanations:
      'repeatableExplanations' in serverData
        ? serverData.repeatableExplanations
        : fallback.repeatableExplanations,
    learningPace:
      'learningPace' in serverData ? serverData.learningPace : fallback.learningPace,
  });
}

export async function syncAccessibilityPreferences(
  prefs: AccessibilityPreferences,
  authToken: string | null,
  fetcher: typeof fetch = fetch
): Promise<AccessibilityPreferences> {
  const normalized = normalizeAccessibilityPreferences(prefs);
  saveLocalAccessibility(normalized);

  if (!authToken) {
    return normalized;
  }

  try {
    const response = await fetcher('/api/accessibility', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(normalized),
    });
    if (response.ok) {
      const serverData = (await response.json()) as Record<string, unknown>;
      const synced = mergeExtendedFallback(serverData, normalized);
      saveLocalAccessibility(synced);
      return synced;
    }
  } catch {
    // Graceful offline/network fallback: localStorage remains updated
  }

  return normalized;
}

/**
 * Resolves clear, non-contradictory visual effect flags:
 * - Reduced Motion (user toggle, settings toggle, or OS prefers-reduced-motion) suppresses all motion.
 * - Focus Mode suppresses distracting background animations, particles, ambient glow, and non-essential motion
 *   without overwriting the user's individually stored preferences.
 * - Individual visual toggles apply independently whenever Focus Mode and Reduced Motion allow them.
 */
export function resolveVisualPreferences(
  accessibility: AccessibilityPreferences,
  animationPreference: AnimationPreference = 'full',
  systemPrefersReducedMotion = false
): ResolvedVisualPreferences {
  const effectiveReducedMotion =
    Boolean(accessibility.reducedAnimations) ||
    animationPreference === 'reduced' ||
    systemPrefersReducedMotion;

  const focusModeActive = Boolean(accessibility.focusMode);

  return {
    effectiveReducedMotion,
    focusModeActive,
    enableBackgroundAnimations:
      !effectiveReducedMotion &&
      !focusModeActive &&
      Boolean(accessibility.backgroundAnimations),
    enableDecorativeParticles:
      !effectiveReducedMotion &&
      !focusModeActive &&
      Boolean(accessibility.decorativeParticles),
    enableAmbientGlow: !focusModeActive && Boolean(accessibility.ambientGlow),
    enableNonEssentialMotion:
      !effectiveReducedMotion &&
      !focusModeActive &&
      Boolean(accessibility.nonEssentialMotion),
  };
}

/**
 * Computes self-paced / extended timing in milliseconds.
 * Returns null when automatic dismissal or progression should wait indefinitely ('untimed').
 */
export function resolvePaceTiming(
  baseDurationMs: number | null | undefined,
  learningPace: LearningPace = 'standard'
): number | null {
  if (baseDurationMs === null || baseDurationMs === undefined || baseDurationMs <= 0) {
    return null;
  }
  if (learningPace === 'untimed') {
    return null;
  }
  if (learningPace === 'extended') {
    return Math.round(baseDurationMs * 2);
  }
  return baseDurationMs;
}

export function getLearningPaceLabel(pace: LearningPace): string {
  switch (pace) {
    case 'extended':
      return 'Extended Pace (2x timing)';
    case 'untimed':
      return 'Self-Paced (Untimed)';
    case 'standard':
    default:
      return 'Standard Pace';
  }
}
