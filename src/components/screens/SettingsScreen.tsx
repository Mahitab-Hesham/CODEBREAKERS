import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Eye,
  Focus,
  Headphones,
  LogOut,
  Mic,
  Music,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { voiceReader } from '../../services/voiceReader';
import { AccessibleListbox, type ListboxOption } from '../common/AccessibleListbox';
import {
  deriveLegacyEducationLevel,
  EDUCATIONAL_BACKGROUND_OPTIONS,
  PREVIOUS_TOPIC_OPTIONS,
  PROGRAMMING_EXPERIENCE_OPTIONS,
  resolveEducationalBackground,
  saveLocalProfileContext,
  toggleStudiedTopicSelection,
} from '../../data/registrationOptions';
import type {
  AccessibilityPreferences,
  AnimationPreference,
  EducationalBackground,
  GameSettings,
  LearningPace,
  ProgrammingExperience,
  StudiedTopic,
  UserProfile,
} from '../../types/game';

const FONT_SIZE_OPTIONS: ReadonlyArray<ListboxOption<AccessibilityPreferences['fontSize']>> = [
  { value: 'normal', label: 'Normal (100%)' },
  { value: 'large', label: 'Large (115%)' },
  { value: 'xlarge', label: 'Extra Large (130%)' },
];

const LEARNING_PACE_OPTIONS: ReadonlyArray<ListboxOption<LearningPace>> = [
  { value: 'standard', label: 'Standard Pace' },
  { value: 'extended', label: 'Extended Pace (2x timing)' },
  { value: 'untimed', label: 'Self-Paced (Untimed)' },
];

const ANIMATION_PREF_OPTIONS: ReadonlyArray<{ value: AnimationPreference; label: string }> = [
  { value: 'full', label: 'Full Motion' },
  { value: 'reduced', label: 'Reduced' },
];

interface SettingsScreenProps {
  settings: GameSettings;
  userProfile: UserProfile | null;
  accessibilityPrefs: AccessibilityPreferences;
  onUpdateSettings: (next: GameSettings) => void;
  onUpdateAccessibility: (next: AccessibilityPreferences) => void;
  onUpdateProfile: (next: UserProfile) => void;
  onReplayIntro: () => void;
  onLogout: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  userProfile,
  accessibilityPrefs,
  onUpdateSettings,
  onUpdateAccessibility,
  onUpdateProfile,
  onReplayIntro,
  onLogout,
  onBack,
}: SettingsScreenProps) {
  const reducedMotion =
    settings.animationPreference === 'reduced' || accessibilityPrefs.reducedAnimations;
  const [activeTab, setActiveTab] = useState<'AUDIO_VISUAL' | 'ACCESSIBILITY' | 'PROFILE'>('AUDIO_VISUAL');

  // Profile editable state
  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [educationalBackground, setEducationalBackground] = useState<EducationalBackground>(
    resolveEducationalBackground(userProfile)
  );
  const [otherBackground, setOtherBackground] = useState(
    userProfile?.otherBackground || ''
  );
  const [programmingExperience, setProgrammingExperience] = useState<
    ProgrammingExperience | ''
  >(userProfile?.programmingExperience || '');
  const [previouslyStudiedTopics, setPreviouslyStudiedTopics] = useState<
    StudiedTopic[]
  >(userProfile?.previouslyStudiedTopics || []);
  const [schoolGrade, setSchoolGrade] = useState(userProfile?.schoolGrade || '');
  const [universityName, setUniversityName] = useState(userProfile?.universityName || '');
  const [faculty, setFaculty] = useState(userProfile?.faculty || '');
  const [savedProfile, setSavedProfile] = useState(false);

  // Sync profile inputs when userProfile hydrates from backend
  useEffect(() => {
    if (!userProfile) return;
    setFullName(userProfile.fullName || '');
    setEducationalBackground(resolveEducationalBackground(userProfile));
    setOtherBackground(userProfile.otherBackground || '');
    setProgrammingExperience(userProfile.programmingExperience || '');
    setPreviouslyStudiedTopics(userProfile.previouslyStudiedTopics || []);
    setSchoolGrade(userProfile.schoolGrade || '');
    setUniversityName(userProfile.universityName || '');
    setFaculty(userProfile.faculty || '');
  }, [userProfile]);

  // Accessibility local state synchronized with parent/remote updates
  const [localPrefs, setLocalPrefs] = useState<AccessibilityPreferences>(accessibilityPrefs);

  useEffect(() => {
    setLocalPrefs(accessibilityPrefs);
  }, [accessibilityPrefs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        soundEngine.play('click');
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const toggleSound = () => {
    soundEngine.ensureMusicOnGesture();
    const nextEnabled = !settings.soundEnabled;
    soundEngine.setSoundEnabled(nextEnabled);
    onUpdateSettings({ ...settings, soundEnabled: nextEnabled });
    if (nextEnabled) soundEngine.play('toggle');
  };

  const handleSfxVolumeChange = (value: number) => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.setSfxVolume(value);
    const nextEnabled = value > 0 ? settings.soundEnabled : false;
    soundEngine.setSoundEnabled(nextEnabled || value > 0);
    onUpdateSettings({
      ...settings,
      sfxVolume: value,
      soundEnabled: value > 0 ? true : settings.soundEnabled,
    });
  };

  const toggleMusic = () => {
    soundEngine.ensureMusicOnGesture();
    const nextMusic = !settings.musicEnabled;
    soundEngine.setMusicEnabled(nextMusic);
    onUpdateSettings({ ...settings, musicEnabled: nextMusic });
    soundEngine.play('toggle');
  };

  const handleMasterVolumeChange = (value: number) => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.setMasterVolume(value);
    onUpdateSettings({
      ...settings,
      masterVolume: value,
    });
  };

  const handleMusicVolumeChange = (value: number) => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.setMusicVolume(value);
    if (value > 0 && !settings.musicEnabled) {
      soundEngine.setMusicEnabled(true);
    }
    onUpdateSettings({
      ...settings,
      musicVolume: value,
      musicEnabled: value > 0 ? true : settings.musicEnabled,
    });
  };

  const setAnimationPref = (pref: AnimationPreference) => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('toggle');
    onUpdateSettings({ ...settings, animationPreference: pref });
  };

  const handleTogglePref = (key: keyof AccessibilityPreferences) => {
    soundEngine.play('toggle');
    const nextValue = !localPrefs[key];
    const updated = {
      ...localPrefs,
      [key]: nextValue,
    };
    setLocalPrefs(updated);
    onUpdateAccessibility(updated);
    if (key === 'captions' && nextValue) {
      soundEngine.emitCaption('notification', 'Audio captions enabled.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.play('click');
    if (!userProfile) return;
    const derivedEducationLevel = deriveLegacyEducationLevel(educationalBackground);
    const updatedUser: UserProfile = {
      ...userProfile,
      fullName: fullName.trim() || userProfile.fullName,
      educationLevel: derivedEducationLevel,
      educationalBackground,
      otherBackground:
        educationalBackground === 'other'
          ? otherBackground.trim() || undefined
          : undefined,
      programmingExperience: programmingExperience || undefined,
      previouslyStudiedTopics,
      schoolGrade: schoolGrade.trim() || undefined,
      universityName: universityName.trim() || undefined,
      faculty: faculty.trim() || undefined,
    };
    saveLocalProfileContext(updatedUser);
    onUpdateProfile(updatedUser);
    setSavedProfile(true);
    setTimeout(() => setSavedProfile(false), 2500);

    try {
      const token = localStorage.getItem('codebreakers_token');
      if (token) {
        await fetch('/api/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updatedUser),
        });
      }
    } catch {
      // Ignored
    }
  };

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -14 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-10 sm:px-10 focus:outline-none"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onBack();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-4 py-2 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Back to Main Menu</span>
        </button>

        <span className="font-display text-sm font-bold tracking-[0.14em] text-[#0076AD]">
          SETTINGS &amp; PREFERENCES
        </span>
      </div>

      <div className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        {/* Navigation Tabs */}
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-1 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setActiveTab('AUDIO_VISUAL');
            }}
            className={`min-h-10 rounded-lg text-xs font-bold tracking-wider transition-colors cursor-pointer ${
              activeTab === 'AUDIO_VISUAL' ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            Audio &amp; Motion
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setActiveTab('ACCESSIBILITY');
            }}
            className={`min-h-10 rounded-lg text-xs font-bold tracking-wider transition-colors cursor-pointer ${
              activeTab === 'ACCESSIBILITY' ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            Accessibility
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setActiveTab('PROFILE');
            }}
            className={`min-h-10 rounded-lg text-xs font-bold tracking-wider transition-colors cursor-pointer ${
              activeTab === 'PROFILE' ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            Profile &amp; Account
          </button>
        </div>

        {activeTab === 'AUDIO_VISUAL' && (
          <div className="mt-8 divide-y divide-[#C5C8CE]/12">
            {/* Master Volume */}
            <div className="flex flex-col gap-3 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-base font-semibold text-[#FFFFFF]">Master Audio Level</p>
                  <p className="mt-0.5 text-sm text-[#C5C8CE]">
                    Calm, balanced volume across cube interactions, Byte cues, and ambient soundscape.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 pl-13">
                <label
                  htmlFor="master-volume-slider"
                  className="text-xs font-medium text-[#C5C8CE] whitespace-nowrap"
                >
                  Master Volume
                </label>
                <input
                  id="master-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((settings.masterVolume ?? 0.85) * 100)}
                  onChange={(e) => handleMasterVolumeChange(Number(e.target.value) / 100)}
                  onMouseUp={() => {
                    if (settings.soundEnabled) soundEngine.play('toggle');
                  }}
                  className="h-2 w-full cursor-pointer accent-[#0076AD]"
                />
                <span className="w-10 text-right font-mono text-xs tabular-nums text-[#FFFFFF]">
                  {Math.round((settings.masterVolume ?? 0.85) * 100)}%
                </span>
              </div>
            </div>

            {/* Sound Effects Toggle & Volume */}
            <div className="flex flex-col gap-4 py-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                    <Volume2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p id="sound-label" className="text-base font-semibold text-[#FFFFFF]">
                      Sound Effects
                    </p>
                    <p className="mt-0.5 text-sm text-[#C5C8CE]">
                      Answer chimes, Byte hint cues, level completions, and UI feedback.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEnabled}
                  aria-labelledby="sound-label"
                  onClick={toggleSound}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    settings.soundEnabled ? 'border-[#0076AD] bg-[#0076AD]' : 'border-[#C5C8CE]/25 bg-[#171A20]'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-[#FFFFFF] transition-transform duration-150 ${
                      settings.soundEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-4 pl-13">
                <label
                  htmlFor="sfx-volume-slider"
                  className="text-xs font-medium text-[#C5C8CE] whitespace-nowrap"
                >
                  SFX Volume
                </label>
                <input
                  id="sfx-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((settings.sfxVolume ?? 0.85) * 100)}
                  onChange={(e) => handleSfxVolumeChange(Number(e.target.value) / 100)}
                  onMouseUp={() => {
                    if (settings.soundEnabled) soundEngine.play('toggle');
                  }}
                  onKeyUp={() => {
                    if (settings.soundEnabled) soundEngine.play('toggle');
                  }}
                  className="h-2 w-full cursor-pointer accent-[#0076AD]"
                />
                <span className="w-10 text-right font-mono text-xs tabular-nums text-[#FFFFFF]">
                  {Math.round((settings.sfxVolume ?? 0.85) * 100)}%
                </span>
              </div>
            </div>

            {/* Music Toggle & Volume */}
            <div className="flex flex-col gap-4 py-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                    <Music className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p id="music-label" className="text-base font-semibold text-[#FFFFFF]">
                      Background Music
                    </p>
                    <p className="mt-0.5 text-sm text-[#C5C8CE]">
                      Ambient futuristic soundtrack during menus and missions.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.musicEnabled}
                  aria-labelledby="music-label"
                  onClick={toggleMusic}
                  className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    settings.musicEnabled ? 'border-[#0076AD] bg-[#0076AD]' : 'border-[#C5C8CE]/25 bg-[#171A20]'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 transform rounded-full bg-[#FFFFFF] transition-transform duration-150 ${
                      settings.musicEnabled ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center gap-4 pl-13">
                <label
                  htmlFor="music-volume-slider"
                  className="text-xs font-medium text-[#C5C8CE] whitespace-nowrap"
                >
                  Music Volume
                </label>
                <input
                  id="music-volume-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((settings.musicVolume ?? 0.55) * 100)}
                  onChange={(e) => handleMusicVolumeChange(Number(e.target.value) / 100)}
                  className="h-2 w-full cursor-pointer accent-[#0076AD]"
                />
                <span className="w-10 text-right font-mono text-xs tabular-nums text-[#FFFFFF]">
                  {Math.round((settings.musicVolume ?? 0.55) * 100)}%
                </span>
              </div>
            </div>

            {/* Animation Preference */}
            <div className="flex flex-col justify-between gap-4 py-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-base font-semibold text-[#FFFFFF]">Animation Preference</p>
                  <p className="mt-0.5 text-sm text-[#C5C8CE]">Choose full 3D motion or calm reduced transitions.</p>
                </div>
              </div>

              <div
                role="radiogroup"
                aria-label="Animation preference"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-1"
              >
                {ANIMATION_PREF_OPTIONS.map((opt, idx) => {
                  const isSelected = settings.animationPreference === opt.value;
                  return (
                    <button
                      key={opt.value}
                      id={`settings-anim-pref-${opt.value}`}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected ? 0 : -1}
                      onKeyDown={(e) => {
                        let nextIdx = -1;
                        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                          e.preventDefault();
                          nextIdx = (idx + 1) % ANIMATION_PREF_OPTIONS.length;
                        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          nextIdx = (idx - 1 + ANIMATION_PREF_OPTIONS.length) % ANIMATION_PREF_OPTIONS.length;
                        } else if (e.key === 'Home') {
                          e.preventDefault();
                          nextIdx = 0;
                        } else if (e.key === 'End') {
                          e.preventDefault();
                          nextIdx = ANIMATION_PREF_OPTIONS.length - 1;
                        } else if (e.key === ' ') {
                          e.preventDefault();
                          setAnimationPref(opt.value);
                          return;
                        }
                        if (nextIdx >= 0) {
                          const target = ANIMATION_PREF_OPTIONS[nextIdx];
                          setAnimationPref(target.value);
                          document.getElementById(`settings-anim-pref-${target.value}`)?.focus();
                        }
                      }}
                      onClick={() => setAnimationPref(opt.value)}
                      className={`min-h-9 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#0076AD] text-[#FFFFFF]' : 'text-[#C5C8CE]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Replay Intro */}
            <div className="flex flex-col justify-between gap-4 pt-5 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                  <RotateCcw className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-base font-semibold text-[#FFFFFF]">Opening Sequence</p>
                  <p className="mt-0.5 text-sm text-[#C5C8CE]">Replay the CODEBREAKERS launch and Byte reveal sequence.</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onReplayIntro();
                }}
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-4 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer"
              >
                Replay Intro
              </button>
            </div>
          </div>
        )}

        {activeTab === 'ACCESSIBILITY' && (
          <div className="mt-8 space-y-6">
            <p className="text-xs text-[#C5C8CE]">
              Configure your visual, hearing, sensory, and cognitive accessibility settings. Changes apply immediately and never affect your game score.
            </p>

            {/* 1. Visual & Reading */}
            <section aria-labelledby="settings-a11y-visual" className="space-y-3">
              <h2
                id="settings-a11y-visual"
                className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#0076AD]"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                <span>Visual &amp; Reading</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">High Contrast Mode</span>
                    <p className="text-xs text-[#C5C8CE]">Enhanced UI contrast and borders</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.highContrast}
                    onChange={() => handleTogglePref('highContrast')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Dyslexia-Friendly Font</span>
                    <p className="text-xs text-[#C5C8CE]">Optimized character readability</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.dyslexiaFriendlyFont}
                    onChange={() => handleTogglePref('dyslexiaFriendlyFont')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Wide Text Spacing</span>
                    <p className="text-xs text-[#C5C8CE]">Enhanced line &amp; letter spacing</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.textSpacing}
                    onChange={() => handleTogglePref('textSpacing')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
                <div>
                  <span id="settings-font-size-label" className="text-sm font-semibold text-[#FFFFFF]">
                    Font Size Scale
                  </span>
                  <p className="text-xs text-[#C5C8CE]">Adjust interface typography scaling</p>
                </div>
                <AccessibleListbox
                  id="settings-font-size"
                  labelId="settings-font-size-label"
                  value={localPrefs.fontSize}
                  options={FONT_SIZE_OPTIONS}
                  onChange={(nextSize) => {
                    const updated: AccessibilityPreferences = {
                      ...localPrefs,
                      fontSize: nextSize,
                    };
                    setLocalPrefs(updated);
                    onUpdateAccessibility(updated);
                  }}
                />
              </div>
            </section>

            {/* 2. Hearing & Navigation */}
            <section aria-labelledby="settings-a11y-hearing" className="space-y-3 border-t border-[#C5C8CE]/12 pt-5">
              <h2
                id="settings-a11y-hearing"
                className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#0076AD]"
              >
                <Headphones className="h-4 w-4" aria-hidden="true" />
                <span>Hearing &amp; Navigation</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Audio Captions</span>
                    <p className="text-xs text-[#C5C8CE]">Visual descriptions for sound cues</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.captions}
                    onChange={() => handleTogglePref('captions')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Keyboard Navigation</span>
                    <p className="text-xs text-[#C5C8CE]">Visible focus rings &amp; hotkeys</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.keyboardNavigation}
                    onChange={() => handleTogglePref('keyboardNavigation')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Screen Reader &amp; 2D Challenge Mode</span>
                    <p className="text-xs text-[#C5C8CE]">Optimized semantic landmarks &amp; unlocks 2D Challenge Mode</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.screenReaderSupport}
                    onChange={() => handleTogglePref('screenReaderSupport')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>
              </div>
            </section>

            {/* 3. Sensory & Focus */}
            <section aria-labelledby="settings-a11y-sensory" className="space-y-3 border-t border-[#C5C8CE]/12 pt-5">
              <h2
                id="settings-a11y-sensory"
                className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#0076AD]"
              >
                <Focus className="h-4 w-4" aria-hidden="true" />
                <span>Sensory &amp; Focus</span>
              </h2>

              <label className="flex items-center justify-between rounded-xl border border-[#0076AD]/45 bg-[#0076AD]/12 p-4 cursor-pointer hover:border-[#0076AD]">
                <div className="pr-4">
                  <span className="text-sm font-bold text-[#FFFFFF]">Focus Mode</span>
                  <p className="text-xs text-[#C5C8CE]">
                    Temporarily pauses distracting background motion, particles, and ambient glows without erasing your saved effect toggles below.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={localPrefs.focusMode}
                  onChange={() => handleTogglePref('focusMode')}
                  className="h-5 w-5 shrink-0 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Background Animations</span>
                    <p className="text-xs text-[#C5C8CE]">3D cyber-grid &amp; maze backdrop motion</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.backgroundAnimations}
                    onChange={() => handleTogglePref('backgroundAnimations')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Decorative Particles</span>
                    <p className="text-xs text-[#C5C8CE]">Floating 3D sparkles and dust motes</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.decorativeParticles}
                    onChange={() => handleTogglePref('decorativeParticles')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Ambient Glows</span>
                    <p className="text-xs text-[#C5C8CE]">Soft neon halos and decorative shadows</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.ambientGlow}
                    onChange={() => handleTogglePref('ambientGlow')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Non-Essential Motion</span>
                    <p className="text-xs text-[#C5C8CE]">Idle Byte float, parallax, and hover drift</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.nonEssentialMotion}
                    onChange={() => handleTogglePref('nonEssentialMotion')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Reduced Animations</span>
                    <p className="text-xs text-[#C5C8CE]">Calm motion transitions</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.reducedAnimations}
                    onChange={() => handleTogglePref('reducedAnimations')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>
              </div>
            </section>

            {/* 4. Cognitive & Learning */}
            <section aria-labelledby="settings-a11y-cognitive" className="space-y-3 border-t border-[#C5C8CE]/12 pt-5">
              <h2
                id="settings-a11y-cognitive"
                className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#0076AD]"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Cognitive &amp; Learning</span>
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Simplified Instructions</span>
                    <p className="text-xs text-[#C5C8CE]">Clear, concise wording across missions</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.simplifiedInstructions}
                    onChange={() => handleTogglePref('simplifiedInstructions')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Step-by-Step Mode</span>
                    <p className="text-xs text-[#C5C8CE]">Show one manageable learning chunk at a time</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.stepByStepMode}
                    onChange={() => handleTogglePref('stepByStepMode')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Repeatable Explanations</span>
                    <p className="text-xs text-[#C5C8CE]">Replay tips and alternate examples anytime</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.repeatableExplanations}
                    onChange={() => handleTogglePref('repeatableExplanations')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
                <div>
                  <span id="settings-learning-pace-label" className="text-sm font-semibold text-[#FFFFFF]">
                    Learning Pace
                  </span>
                  <p className="text-xs text-[#C5C8CE]">
                    Control timed UI transitions, Byte prompts, and sound captions (challenges and placement are always untimed)
                  </p>
                </div>
                <AccessibleListbox
                  id="settings-learning-pace"
                  labelId="settings-learning-pace-label"
                  value={localPrefs.learningPace}
                  options={LEARNING_PACE_OPTIONS}
                  onChange={(nextPace) => {
                    const updated: AccessibilityPreferences = {
                      ...localPrefs,
                      learningPace: nextPace,
                    };
                    setLocalPrefs(updated);
                    onUpdateAccessibility(updated);
                  }}
                />
              </div>
            </section>

            {/* 5. Built-in Voice Reader */}
            <section aria-labelledby="settings-a11y-voice" className="space-y-4 border-t border-[#C5C8CE]/12 pt-5">
              <h2
                id="settings-a11y-voice"
                className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-[#0076AD]"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                <span>Built-in Voice Reader (Web Speech API)</span>
              </h2>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex items-center justify-between rounded-xl border border-[#0076AD]/45 bg-[#0076AD]/12 p-4 cursor-pointer hover:border-[#0076AD]">
                  <div>
                    <span className="text-sm font-bold text-[#FFFFFF]">Enable Voice Reader</span>
                    <p className="text-xs text-[#C5C8CE]">Enable built-in screen &amp; page reader widget</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.voiceReaderEnabled}
                    onChange={() => handleTogglePref('voiceReaderEnabled')}
                    className="h-5 w-5 shrink-0 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4 cursor-pointer hover:border-[#0076AD]/60">
                  <div>
                    <span className="text-sm font-semibold text-[#FFFFFF]">Automatic Game Announcements</span>
                    <p className="text-xs text-[#C5C8CE]">Read feedback, hints &amp; achievements automatically</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={localPrefs.voiceReaderAutoAnnounce}
                    onChange={() => handleTogglePref('voiceReaderAutoAnnounce')}
                    className="h-5 w-5 rounded border-[#C5C8CE]/30 bg-[#1D2129] text-[#0076AD]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
                  <label htmlFor="settings-vr-lang" className="block text-sm font-semibold text-[#FFFFFF]">
                    Voice Language
                  </label>
                  <p className="text-xs text-[#C5C8CE]">Select English or Arabic synthesis voice</p>
                  <select
                    id="settings-vr-lang"
                    value={localPrefs.voiceReaderLang}
                    onChange={(e) => {
                      const updated: AccessibilityPreferences = {
                        ...localPrefs,
                        voiceReaderLang: e.target.value,
                      };
                      setLocalPrefs(updated);
                      onUpdateAccessibility(updated);
                    }}
                    className="mt-3 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-3 py-2 text-xs text-[#FFFFFF]"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="en-GB">English (UK)</option>
                    <option value="ar-SA">Arabic (Saudi Arabia)</option>
                    <option value="ar-EG">Arabic (Egypt)</option>
                  </select>
                </div>

                <div className="rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
                  <label htmlFor="settings-vr-rate" className="block text-sm font-semibold text-[#FFFFFF]">
                    Reading Speed: {localPrefs.voiceReaderRate}x
                  </label>
                  <p className="text-xs text-[#C5C8CE]">Adjust text-to-speech tempo</p>
                  <input
                    id="settings-vr-rate"
                    type="range"
                    min={0.5}
                    max={2.0}
                    step={0.25}
                    value={localPrefs.voiceReaderRate}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const updated: AccessibilityPreferences = {
                        ...localPrefs,
                        voiceReaderRate: val,
                      };
                      setLocalPrefs(updated);
                      onUpdateAccessibility(updated);
                    }}
                    className="mt-4 h-2 w-full cursor-pointer accent-[#0076AD]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4">
                <div>
                  <span className="text-sm font-semibold text-[#FFFFFF]">Test Voice Synthesizer</span>
                  <p className="text-xs text-[#C5C8CE]">Play a quick local audio sample using browser speech</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    voiceReader.speak(
                      localPrefs.voiceReaderLang.startsWith('ar')
                        ? 'مرحباً بك في كودبريكرز. اختبار قارئ الصوت يعمل بنجاح.'
                        : 'Welcome to Codebreakers. Voice reader test successful.',
                      {
                        lang: localPrefs.voiceReaderLang,
                        rate: localPrefs.voiceReaderRate,
                        voiceName: localPrefs.voiceReaderVoiceName,
                      }
                    );
                  }}
                  className="rounded-xl border border-[#0076AD]/50 bg-[#0076AD]/20 px-4 py-2 text-xs font-bold text-[#38BDF8] hover:bg-[#0076AD]/30 cursor-pointer"
                >
                  Test Voice Now
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'PROFILE' && (
          <div className="mt-8">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="settings-email" className="block text-xs font-semibold text-[#C5C8CE]">
                  Email Address (Immutable)
                </label>
                <input
                  id="settings-email"
                  type="email"
                  disabled
                  value={userProfile?.email || ''}
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/60 px-4 py-3 text-sm text-[#C5C8CE] cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="settings-fullname" className="block text-xs font-semibold text-[#C5C8CE]">
                  Full Name
                </label>
                <input
                  id="settings-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                />
              </div>

              <div>
                <label htmlFor="settings-education" className="block text-xs font-semibold text-[#C5C8CE]">
                  Educational Background
                </label>
                <select
                  id="settings-education"
                  value={educationalBackground}
                  onChange={(e) =>
                    setEducationalBackground(e.target.value as EducationalBackground)
                  }
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                >
                  {EDUCATIONAL_BACKGROUND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {educationalBackground === 'other' && (
                <div>
                  <label
                    htmlFor="settings-other-bg"
                    className="block text-xs font-semibold text-[#C5C8CE]"
                  >
                    Describe Your Background
                  </label>
                  <input
                    id="settings-other-bg"
                    type="text"
                    value={otherBackground}
                    onChange={(e) => setOtherBackground(e.target.value)}
                    placeholder="e.g. Bootcamp learner, independent study"
                    className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="settings-programming-exp"
                  className="block text-xs font-semibold text-[#C5C8CE]"
                >
                  Previous Programming Experience
                </label>
                <select
                  id="settings-programming-exp"
                  value={programmingExperience}
                  onChange={(e) =>
                    setProgrammingExperience(e.target.value as ProgrammingExperience | '')
                  }
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                >
                  <option value="">Not specified</option>
                  {PROGRAMMING_EXPERIENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <fieldset className="space-y-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/65 p-3.5">
                <legend className="px-1 text-xs font-semibold text-[#C5C8CE]">
                  Topics Studied Previously
                </legend>
                <div className="flex flex-wrap gap-2">
                  {PREVIOUS_TOPIC_OPTIONS.map((topicOpt) => {
                    const active = previouslyStudiedTopics.includes(topicOpt.value);
                    return (
                      <label
                        key={topicOpt.value}
                        className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#38BDF8] bg-[#0076AD]/25 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() =>
                            setPreviouslyStudiedTopics((prev) =>
                              toggleStudiedTopicSelection(prev, topicOpt.value)
                            )
                          }
                          className="rounded border-[#C5C8CE]/30 bg-[#171A20] text-[#0076AD]"
                        />
                        <span>{topicOpt.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {educationalBackground === 'high_school' && (
                <div>
                  <label htmlFor="settings-school-grade" className="block text-xs font-semibold text-[#C5C8CE]">
                    School Grade / Year
                  </label>
                  <input
                    id="settings-school-grade"
                    type="text"
                    value={schoolGrade}
                    onChange={(e) => setSchoolGrade(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="settings-university" className="block text-xs font-semibold text-[#C5C8CE]">
                  University / School Name
                </label>
                <input
                  id="settings-university"
                  type="text"
                  value={universityName}
                  onChange={(e) => setUniversityName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                />
              </div>

              <div>
                <label htmlFor="settings-faculty" className="block text-xs font-semibold text-[#C5C8CE]">
                  Faculty / Department
                </label>
                <input
                  id="settings-faculty"
                  type="text"
                  value={faculty}
                  onChange={(e) => setFaculty(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3 text-sm text-[#FFFFFF] focus:border-[#0076AD]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#C5C8CE]/12">
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0076AD] px-6 py-2.5 font-display text-sm font-bold text-[#FFFFFF] hover:bg-[#0088C7] cursor-pointer"
                >
                  <span>Save Profile Changes</span>
                </button>

                {savedProfile && (
                  <span className="text-xs font-medium text-[#0076AD]">Profile updated successfully!</span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onLogout();
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-5 py-2.5 text-sm font-semibold text-red-200 transition-colors hover:border-red-500 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Log Out</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </motion.main>
  );
}
