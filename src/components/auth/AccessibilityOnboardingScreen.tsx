import { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Eye, Focus, Headphones, Keyboard, Sparkles } from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { AccessibleListbox, type ListboxOption } from '../common/AccessibleListbox';
import { syncAccessibilityPreferences } from '../../engine/accessibilityPreferences';
import { soundEngine } from '../../audio/soundEngine';
import type { AccessibilityPreferences, LearningPace } from '../../types/game';

const ONBOARDING_FONT_SIZE_OPTIONS: ReadonlyArray<
  ListboxOption<AccessibilityPreferences['fontSize']>
> = [
  { value: 'normal', label: 'Normal (100%)' },
  { value: 'large', label: 'Large (115%)' },
  { value: 'xlarge', label: 'Extra Large (130%)' },
];

const ONBOARDING_LEARNING_PACE_OPTIONS: ReadonlyArray<ListboxOption<LearningPace>> = [
  { value: 'standard', label: 'Standard Pace' },
  { value: 'extended', label: 'Extended Pace (2x timing)' },
  { value: 'untimed', label: 'Self-Paced (Untimed)' },
];

interface AccessibilityOnboardingScreenProps {
  reducedMotion: boolean;
  initialPreferences: AccessibilityPreferences;
  onComplete: (preferences: AccessibilityPreferences) => void;
}

export function AccessibilityOnboardingScreen({
  reducedMotion,
  initialPreferences,
  onComplete,
}: AccessibilityOnboardingScreenProps) {
  const [prefs, setPrefs] = useState<AccessibilityPreferences>(initialPreferences);
  const [saving, setSaving] = useState(false);

  const toggle = (key: keyof AccessibilityPreferences) => {
    soundEngine.play('toggle');
    setPrefs((prev) => ({
      ...prev,
      [key]: typeof prev[key] === 'boolean' ? !prev[key] : prev[key],
    }));
  };

  const handleSave = async () => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('start');
    setSaving(true);
    let finalPrefs = prefs;
    try {
      const token =
        typeof window !== 'undefined'
          ? window.localStorage.getItem('codebreakers_token')
          : null;
      finalPrefs = await syncAccessibilityPreferences(prefs, token);
    } catch {
      // Graceful fallback
    } finally {
      setSaving(false);
      onComplete(finalPrefs);
    }
  };

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
      className="relative z-10 flex min-h-screen w-full items-center justify-center px-4 py-10 focus:outline-none"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/95 p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
        <div className="flex items-center gap-4 border-b border-[#C5C8CE]/12 pb-5">
          <ByteMascot size="sm" floating={!reducedMotion} reducedMotion={reducedMotion} showHalo={false} />
          <div>
            <p className="font-mono text-xs font-semibold tracking-wider text-[#0076AD]">
              ONBOARDING STEP 02
            </p>
            <h1 className="font-display text-2xl font-bold text-[#FFFFFF]">
              Customize Your Experience
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#C5C8CE]">
          Choose the accessibility options that make learning comfortable for you. You can update these settings anytime from the Settings menu.
        </p>

        <div className="mt-6 space-y-6">
          {/* Visual Accessibility */}
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#0076AD]">
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>Visual Accessibility</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">High Contrast Mode</span>
                  <p className="text-xs text-[#C5C8CE]">Enhanced UI contrast and borders</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.highContrast}
                  onChange={() => toggle('highContrast')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Screen Reader &amp; 2D Mode</span>
                  <p className="text-xs text-[#C5C8CE]">Semantic labels &amp; unlocks 2D Challenge Mode</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.screenReaderSupport}
                  onChange={() => toggle('screenReaderSupport')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>
            </div>

            <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
              <div>
                <span id="onboarding-font-size-label" className="text-sm font-semibold text-[#FFFFFF]">
                  Font Size Scale
                </span>
                <p className="text-xs text-[#C5C8CE]">Adjust interface typography scaling</p>
              </div>
              <AccessibleListbox
                id="onboarding-font-size"
                labelId="onboarding-font-size-label"
                value={prefs.fontSize}
                options={ONBOARDING_FONT_SIZE_OPTIONS}
                onChange={(nextSize) => setPrefs({ ...prefs, fontSize: nextSize })}
              />
            </div>
          </div>

          {/* Hearing Accessibility */}
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#0076AD]">
              <Headphones className="h-4 w-4" aria-hidden="true" />
              <span>Hearing & Audio Accessibility</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Audio Captions</span>
                  <p className="text-xs text-[#C5C8CE]">Visual descriptions for sound cues</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.captions}
                  onChange={() => toggle('captions')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>
            </div>
          </div>

          {/* Motor Accessibility */}
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#0076AD]">
              <Keyboard className="h-4 w-4" aria-hidden="true" />
              <span>Motor Accessibility</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Keyboard Navigation</span>
                  <p className="text-xs text-[#C5C8CE]">Visible focus rings & hotkeys</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.keyboardNavigation}
                  onChange={() => toggle('keyboardNavigation')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>
            </div>
          </div>

          {/* Sensory & Focus */}
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#0076AD]">
              <Focus className="h-4 w-4" aria-hidden="true" />
              <span>Sensory &amp; Focus</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Focus Mode</span>
                  <p className="text-xs text-[#C5C8CE]">Quiet backdrop without distracting effects</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.focusMode}
                  onChange={() => toggle('focusMode')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Reduced Animations</span>
                  <p className="text-xs text-[#C5C8CE]">Calm motion and minimal scaling</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.reducedAnimations}
                  onChange={() => toggle('reducedAnimations')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>
            </div>
          </div>

          {/* Reading & Cognitive Accessibility */}
          <div>
            <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#0076AD]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Reading &amp; Cognitive Accessibility</span>
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Dyslexia-Friendly Font</span>
                  <p className="text-xs text-[#C5C8CE]">Optimized character legibility</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.dyslexiaFriendlyFont}
                  onChange={() => toggle('dyslexiaFriendlyFont')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Wide Text Spacing</span>
                  <p className="text-xs text-[#C5C8CE]">Enhanced line and letter tracking</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.textSpacing}
                  onChange={() => toggle('textSpacing')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Simplified Instructions</span>
                  <p className="text-xs text-[#C5C8CE]">Direct step-by-step guidance</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.simplifiedInstructions}
                  onChange={() => toggle('simplifiedInstructions')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Step-by-Step Mode</span>
                  <p className="text-xs text-[#C5C8CE]">One focused learning chunk at a time</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs.stepByStepMode}
                  onChange={() => toggle('stepByStepMode')}
                  className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
              <div>
                <span id="onboarding-learning-pace-label" className="text-sm font-semibold text-[#FFFFFF]">
                  Learning Pace
                </span>
                <p className="text-xs text-[#C5C8CE]">Choose standard, extended, or self-paced prompts</p>
              </div>
              <AccessibleListbox
                id="onboarding-learning-pace"
                labelId="onboarding-learning-pace-label"
                value={prefs.learningPace}
                options={ONBOARDING_LEARNING_PACE_OPTIONS}
                onChange={(nextPace) => setPrefs({ ...prefs, learningPace: nextPace })}
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-end">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#0076AD] px-8 py-3.5 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] disabled:opacity-50 cursor-pointer"
          >
            <Check className="h-5 w-5" aria-hidden="true" />
            <span>{saving ? 'Saving Preferences...' : 'Save & Enter Game'}</span>
          </button>
        </div>
      </div>
    </motion.main>
  );
}
