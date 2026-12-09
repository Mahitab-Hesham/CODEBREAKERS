/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { LaunchSequence } from './components/launch/LaunchSequence';
import { MainMenu } from './components/menu/MainMenu';
import { PlacementAssessmentScreen } from './components/screens/PlacementAssessmentScreen';
import { PlacementResultsScreen } from './components/screens/PlacementResultsScreen';
import { CodingMazeScreen } from './components/screens/CodingMazeScreen';
import { MissionDocumentationScreen } from './components/screens/MissionDocumentationScreen';
import { MissionSummaryScreen } from './components/screens/MissionSummaryScreen';
import { ChallengeScreen } from './components/screens/ChallengeScreen';
import { ProgressReportScreen } from './components/screens/ProgressReportScreen';
import { HowToPlayScreen } from './components/screens/HowToPlayScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';
import { AuthScreen } from './components/auth/AuthScreen';
import { AccessibilityOnboardingScreen } from './components/auth/AccessibilityOnboardingScreen';
import { LocalStorageImportModal } from './components/auth/LocalStorageImportModal';
import { WelcomeScreen } from './components/auth/WelcomeScreen';
import { AboutCodebreakersScreen } from './components/auth/AboutCodebreakersScreen';
import { SoundCaptionOverlay } from './components/common/SoundCaptionOverlay';
import { VoiceReaderControls } from './components/accessibility/VoiceReaderControls';
import { voiceReader } from './services/voiceReader';
import {
  ByteEmotionProvider,
  getDisplayFirstName,
  useByteEmotion,
} from './context/ByteEmotionContext';
import { soundEngine } from './audio/soundEngine';
import {
  createInitialStudentState,
  evaluatePlacement,
  getLevelState,
  loadStudentState,
  recordChallengeAttempt,
  saveStudentState,
  STUDENT_STORAGE_KEY,
} from './engine/adaptiveEngine';
import {
  ACCESSIBILITY_STORAGE_KEY,
  loadLocalAccessibility,
  normalizeAccessibilityPreferences,
  resolveVisualPreferences,
  saveLocalAccessibility,
  syncAccessibilityPreferences,
} from './engine/accessibilityPreferences';
import { MAZE_LEVELS } from './data/worldsAndChallenges';
import { mergeWithLocalProfileContext } from './data/registrationOptions';
import { buildProgressVoiceContext } from './engine/progressMetrics';
import type {
  AccessibilityPreferences,
  AdaptiveChallenge,
  GameScreen,
  GameSettings,
  PlacementAnswerRecord,
  StudentState,
  UserProfile,
} from './types/game';

const CyberGridScene = lazy(() => import('./components/scene/CyberGridScene'));

export {
  ACCESSIBILITY_STORAGE_KEY,
  loadLocalAccessibility,
  normalizeAccessibilityPreferences,
  saveLocalAccessibility,
  syncAccessibilityPreferences,
};

const SETTINGS_STORAGE_KEY = 'codebreakers_settings_v1';


function getViewedDocsStorageKey(userId?: string): string {
  return `codebreakers_viewed_mission_docs_v1_${userId ?? 'guest'}`;
}

function getViewedWorldIds(userId?: string): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(getViewedDocsStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function hasViewedWorldDocs(worldId: number, userId?: string): boolean {
  return getViewedWorldIds(userId).includes(worldId);
}

function markWorldDocsViewed(worldId: number, userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = getViewedWorldIds(userId);
    if (!existing.includes(worldId)) {
      window.localStorage.setItem(
        getViewedDocsStorageKey(userId),
        JSON.stringify([...existing, worldId])
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

function getAboutSeenStorageKey(userId?: string): string {
  return `codebreakers_about_seen_v1_${userId ?? 'guest'}`;
}

function hasSeenAboutIntro(userId?: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(getAboutSeenStorageKey(userId)) === '1';
  } catch {
    return false;
  }
}

function markAboutIntroSeen(userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getAboutSeenStorageKey(userId), '1');
  } catch {
    // Ignore storage quota errors
  }
}

function getInitialSettings(): GameSettings {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<GameSettings>;
        return {
          soundEnabled: parsed.soundEnabled ?? true,
          musicEnabled: parsed.musicEnabled ?? true,
          masterVolume:
            typeof parsed.masterVolume === 'number' ? parsed.masterVolume : 0.85,
          sfxVolume:
            typeof parsed.sfxVolume === 'number' ? parsed.sfxVolume : 0.85,
          musicVolume:
            typeof parsed.musicVolume === 'number' ? parsed.musicVolume : 0.55,
          animationPreference:
            parsed.animationPreference ?? (prefersReduced ? 'reduced' : 'full'),
        };
      }
    } catch {
      // Fallback
    }
  }

  return {
    soundEnabled: true,
    musicEnabled: true,
    masterVolume: 0.85,
    sfxVolume: 0.85,
    musicVolume: 0.55,
    animationPreference: prefersReduced ? 'reduced' : 'full',
  };
}

function AppContent({
  accessibility,
  setAccessibility,
}: {
  accessibility: AccessibilityPreferences;
  setAccessibility: React.Dispatch<React.SetStateAction<AccessibilityPreferences>>;
}) {
  const [screen, setScreen] = useState<GameScreen>('LAUNCH');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('codebreakers_token');
    }
    return null;
  });
  const [welcomeIsNewUser, setWelcomeIsNewUser] = useState(false);
  const [progressSynced, setProgressSynced] = useState(true);
  const hasHydratedRemoteRef = useRef(!token);
  const accessibilitySyncSeqRef = useRef(0);

  const [settings, setSettings] = useState<GameSettings>(getInitialSettings);
  const [systemPrefersReducedMotion, setSystemPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setSystemPrefersReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setSystemPrefersReducedMotion(event.matches);
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  const visualPrefs = resolveVisualPreferences(
    accessibility,
    settings.animationPreference,
    systemPrefersReducedMotion
  );
  const reducedMotion = visualPrefs.effectiveReducedMotion;

  // Mirror accessibility changes to localStorage and document root attributes
  useEffect(() => {
    saveLocalAccessibility(accessibility);
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (accessibility.highContrast) {
        root.setAttribute('data-high-contrast', 'true');
        root.classList.add('high-contrast');
      } else {
        root.removeAttribute('data-high-contrast');
        root.classList.remove('high-contrast');
      }
      root.setAttribute('data-font-size', accessibility.fontSize);
      root.setAttribute(
        'data-keyboard-nav',
        accessibility.keyboardNavigation ? 'true' : 'false'
      );
      root.setAttribute(
        'data-dyslexia-font',
        accessibility.dyslexiaFriendlyFont ? 'true' : 'false'
      );
      root.setAttribute(
        'data-text-spacing',
        accessibility.textSpacing ? 'true' : 'false'
      );
      root.setAttribute(
        'data-focus-mode',
        visualPrefs.focusModeActive ? 'true' : 'false'
      );
      root.setAttribute(
        'data-bg-animations',
        visualPrefs.enableBackgroundAnimations ? 'true' : 'false'
      );
      root.setAttribute(
        'data-particles',
        visualPrefs.enableDecorativeParticles ? 'true' : 'false'
      );
      root.setAttribute(
        'data-ambient-glow',
        visualPrefs.enableAmbientGlow ? 'true' : 'false'
      );
      root.setAttribute(
        'data-non-essential-motion',
        visualPrefs.enableNonEssentialMotion ? 'true' : 'false'
      );
      root.setAttribute('data-learning-pace', accessibility.learningPace);
    }
  }, [accessibility, visualPrefs]);
  const [studentState, setStudentState] = useState<StudentState>(loadStudentState);
  const [activeChallengeLevelId, setActiveChallengeLevelId] = useState<number>(
    () => loadStudentState().currentLevelId || 1
  );
  const [docsContext, setDocsContext] = useState<{
    worldId: number;
    levelId: number;
    isReview: boolean;
  } | null>(null);

  const [showImportModal, setShowImportModal] = useState(false);
  const { triggerEmotion, resetEmotion } = useByteEmotion();

  // Verify token & restore session silently in background while keeping LAUNCH as the public entry screen
  useEffect(() => {
    const activeToken = localStorage.getItem('codebreakers_token');
    if (!activeToken) {
      hasHydratedRemoteRef.current = true;
      return;
    }

    let active = true;
    hasHydratedRemoteRef.current = false;
    setProgressSynced(false);
    Promise.all([
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${activeToken}` } }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/accessibility', { headers: { Authorization: `Bearer ${activeToken}` } }).then((r) => (r.ok ? r.json() : null)),
      fetch('/api/progress', { headers: { Authorization: `Bearer ${activeToken}` } }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([userData, accessData, progData]) => {
        if (!active) return;
        if (userData && userData.id) {
          setUser(mergeWithLocalProfileContext(userData as UserProfile));
          setToken(activeToken);
          if (accessData) {
            setAccessibility(normalizeAccessibilityPreferences(accessData));
          }
          if (progData && progData.userId) {
            setStudentState((prev) => ({ ...prev, ...progData }));
            if (progData.currentLevelId) setActiveChallengeLevelId(progData.currentLevelId);
          }
          hasHydratedRemoteRef.current = true;
        } else {
          localStorage.removeItem('codebreakers_token');
          setUser(null);
          setToken(null);
          hasHydratedRemoteRef.current = true;
        }
      })
      .catch(() => {
        hasHydratedRemoteRef.current = true;
      })
      .finally(() => {
        if (active) setProgressSynced(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Sync settings to localStorage & soundEngine
  useEffect(() => {
    soundEngine.setSoundEnabled(settings.soundEnabled);
    soundEngine.setMusicEnabled(settings.musicEnabled);
    soundEngine.setMasterVolume(settings.masterVolume ?? 0.85);
    soundEngine.setSfxVolume(settings.sfxVolume);
    soundEngine.setMusicVolume(settings.musicVolume);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignored
    }
  }, [settings]);

  // Sync studentState locally and to server if token exists and remote state has hydrated
  useEffect(() => {
    saveStudentState(studentState);
    if (token && hasHydratedRemoteRef.current) {
      void fetch('/api/progress', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(studentState),
      }).catch(() => {});
    }
  }, [studentState, token]);

  useEffect(() => {
    return () => {
      soundEngine.dispose();
    };
  }, []);

  // Auto-announce game events via voice reader if enabled
  useEffect(() => {
    if (!accessibility.voiceReaderEnabled || !accessibility.voiceReaderAutoAnnounce) return;
    const unsub = soundEngine.subscribeCaptions((event) => {
      voiceReader.speak(event.text, {
        lang: accessibility.voiceReaderLang,
        rate: accessibility.voiceReaderRate,
        voiceName: accessibility.voiceReaderVoiceName,
      });
    });
    return unsub;
  }, [
    accessibility.voiceReaderEnabled,
    accessibility.voiceReaderAutoAnnounce,
    accessibility.voiceReaderLang,
    accessibility.voiceReaderRate,
    accessibility.voiceReaderVoiceName,
  ]);

  const handleAuthSuccess = (loggedInUser: UserProfile, authToken: string, isNewRegistration: boolean) => {
    hasHydratedRemoteRef.current = false;
    setUser(loggedInUser);
    setToken(authToken);
    setWelcomeIsNewUser(isNewRegistration);
    setProgressSynced(false);

    const hydrateAuthenticatedUser = async () => {
      try {
        let accessData: unknown = null;
        if (isNewRegistration) {
          // Persist any customized guest preferences to Supabase BEFORE reading back
          const guestPrefs = loadLocalAccessibility();
          const putRes = await fetch('/api/accessibility', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify(guestPrefs),
          });
          accessData = putRes.ok ? await putRes.json() : guestPrefs;
        } else {
          const getRes = await fetch('/api/accessibility', {
            headers: { Authorization: `Bearer ${authToken}` },
          });
          accessData = getRes.ok ? await getRes.json() : null;
        }

        if (accessData) {
          setAccessibility(normalizeAccessibilityPreferences(accessData));
        }

        const progRes = await fetch('/api/progress', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        const progData = progRes.ok ? await progRes.json() : null;
        if (progData && progData.userId) {
          setStudentState((prev) => ({ ...prev, ...progData }));
          if (progData.currentLevelId) {
            setActiveChallengeLevelId(progData.currentLevelId);
          }
        }
        hasHydratedRemoteRef.current = true;
      } catch {
        hasHydratedRemoteRef.current = true;
      } finally {
        setProgressSynced(true);
      }
    };

    void hydrateAuthenticatedUser();

    // Check if local storage has progress to offer migration
    const localRaw = typeof window !== 'undefined' ? localStorage.getItem(STUDENT_STORAGE_KEY) : null;
    if (isNewRegistration && localRaw) {
      try {
        const parsedLocal = JSON.parse(localRaw) as StudentState;
        if (parsedLocal && parsedLocal.completedLevelIds && parsedLocal.completedLevelIds.length > 0) {
          setShowImportModal(true);
          return;
        }
      } catch {
        // Ignored
      }
    }

    if (isNewRegistration) {
      setScreen('ACCESSIBILITY_ONBOARDING');
    } else {
      const firstName = getDisplayFirstName(loggedInUser.fullName);
      triggerEmotion('HAPPY', {
        message: `Welcome back, ${firstName}! Ready for another adventure?`,
        durationMs: 3600,
      });
      setScreen('WELCOME');
    }
  };

  const handleImportLocalProgress = (importLocal: boolean) => {
    setShowImportModal(false);
    if (importLocal) {
      const localRaw = localStorage.getItem(STUDENT_STORAGE_KEY);
      if (localRaw) {
        try {
          const parsed = JSON.parse(localRaw) as StudentState;
          setStudentState(parsed);
          if (parsed.currentLevelId) {
            setActiveChallengeLevelId(parsed.currentLevelId);
          }
          soundEngine.emitCaption(
            'notification',
            'Saved local progress imported to your account.'
          );
          if (token) {
            void fetch('/api/progress', {
              method: 'PUT',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
              },
              body: JSON.stringify(parsed),
            }).catch(() => {});
          }
        } catch {
          // Ignored
        }
      }
    }
    setScreen('ACCESSIBILITY_ONBOARDING');
  };

  const handleLogout = () => {
    localStorage.removeItem('codebreakers_token');
    localStorage.removeItem(STUDENT_STORAGE_KEY);
    setUser(null);
    setToken(null);
    setStudentState(createInitialStudentState());
    setActiveChallengeLevelId(1);
    setDocsContext(null);
    resetEmotion();
    setScreen('LAUNCH');
  };

  const handleToggleSound = () => {
    const nextEnabled = !settings.soundEnabled;
    soundEngine.setSoundEnabled(nextEnabled);
    setSettings((prev) => ({ ...prev, soundEnabled: nextEnabled }));
    if (nextEnabled) soundEngine.play('toggle');
  };

  const handleChangeSfxVolume = (volume: number) => {
    soundEngine.setSfxVolume(volume);
    soundEngine.setSoundEnabled(volume > 0);
    setSettings((prev) => ({
      ...prev,
      sfxVolume: volume,
      soundEnabled: volume > 0,
    }));
  };

  const handlePlayGame = () => {
    if (!studentState.hasCompletedPlacement) {
      setScreen('PLACEMENT_ASSESSMENT');
    } else {
      setScreen('CODING_MAZE');
    }
  };

  const handleLaunchComplete = () => {
    if (!user) {
      resetEmotion();
      setScreen('AUTH');
      return;
    }

    const firstName = getDisplayFirstName(user.fullName);
    if (!studentState.hasCompletedPlacement) {
      triggerEmotion('HAPPY', {
        message: `Let's find your starting level, ${firstName}!`,
        durationMs: 3200,
      });
      setScreen('PLACEMENT_ASSESSMENT');
    } else {
      triggerEmotion('HAPPY', {
        message: `Welcome back, ${firstName}! Ready for another adventure?`,
        durationMs: 3200,
      });
      setScreen('CODING_MAZE');
    }
  };

  const handlePlacementComplete = (answers: PlacementAnswerRecord[]) => {
    const { result, nextState } = evaluatePlacement(answers, studentState);
    setStudentState(nextState);
    setActiveChallengeLevelId(nextState.currentLevelId);
    if (result.overallScore >= 75) {
      triggerEmotion('PROUD', {
        message: "I'm proud of you, Codebreaker! Strong placement results!",
        durationMs: 4200,
      });
    } else {
      triggerEmotion('HAPPY', {
        message: 'Your personalized Coding Maze path is ready!',
        durationMs: 3400,
      });
    }
    soundEngine.emitCaption(
      'notification',
      'Placement complete! Your Coding Maze path is ready.'
    );
    setScreen('PLACEMENT_RESULTS');
  };

  const handleSelectMission = (levelId: number) => {
    const levelStatus = getLevelState(levelId, studentState);
    if (levelStatus === 'locked') {
      setScreen('CODING_MAZE');
      return;
    }

    const targetLevel = MAZE_LEVELS.find((l) => l.id === levelId) ?? MAZE_LEVELS[0];
    const worldId = targetLevel.worldId;

    if (!hasViewedWorldDocs(worldId, user?.id)) {
      setDocsContext({ worldId, levelId, isReview: false });
      setScreen('MISSION_DOCS');
      return;
    }

    setActiveChallengeLevelId(levelId);
    setScreen('MISSION_SUMMARY');
  };

  const handleAttemptRecorded = (
    challenge: AdaptiveChallenge,
    isCorrect: boolean,
    submittedAnswer: string,
    errorCategory?: string,
    detectedMisconception?: string
  ) => {
    setStudentState((prev) =>
      recordChallengeAttempt(
        prev,
        challenge,
        isCorrect,
        submittedAnswer,
        errorCategory,
        detectedMisconception
      )
    );
  };

  const sceneIntensity =
    screen === 'LAUNCH'
      ? 'launch'
      : screen === 'MAIN_MENU'
      ? 'menu'
      : 'subscreen';

  const showBackgroundScene = screen !== 'CODING_MAZE' && screen !== 'CHALLENGE' && screen !== 'AUTH' && screen !== 'ACCESSIBILITY_ONBOARDING';

  // Compute semantic accessibility markers for root container (scaling, fonts, and HC tokens live in index.css)
  const accessibilityClasses = [
    accessibility.highContrast ? 'high-contrast' : '',
    accessibility.textSpacing ? 'text-spacing-wide' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <MotionConfig reducedMotion={reducedMotion || !visualPrefs.enableNonEssentialMotion ? 'always' : 'user'}>
      <div
        data-high-contrast={accessibility.highContrast ? 'true' : undefined}
        data-dyslexia-font={accessibility.dyslexiaFriendlyFont ? 'true' : undefined}
        data-text-spacing={accessibility.textSpacing ? 'true' : undefined}
        data-focus-mode={visualPrefs.focusModeActive ? 'true' : undefined}
        data-bg-animations={visualPrefs.enableBackgroundAnimations ? 'true' : 'false'}
        data-particles={visualPrefs.enableDecorativeParticles ? 'true' : 'false'}
        data-ambient-glow={visualPrefs.enableAmbientGlow ? 'true' : 'false'}
        data-non-essential-motion={visualPrefs.enableNonEssentialMotion ? 'true' : 'false'}
        data-learning-pace={accessibility.learningPace}
        className={`relative min-h-screen w-full overflow-x-hidden bg-[#171A20] text-[#FFFFFF] ${accessibilityClasses}`}
      >
        {/* Skip to Main Content Link (WCAG 2.4.1) */}
        <a
          href="#main-content"
          onClick={(e) => {
            const target = document.getElementById('main-content');
            if (target) {
              e.preventDefault();
              target.focus({ preventScroll: false });
              if (typeof target.scrollIntoView === 'function') {
                target.scrollIntoView({ block: 'start' });
              }
            }
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2.5 focus:bg-[#0076AD] focus:text-[#FFFFFF] focus:font-display focus:text-sm focus:font-bold focus:rounded-xl focus:shadow-[0_8px_24px_rgba(0,118,173,0.6)] focus:outline-none focus:ring-2 focus:ring-[#FFFFFF]"
        >
          Skip to main content
        </a>

        <SoundCaptionOverlay
          enabled={accessibility.captions}
          reducedMotion={reducedMotion}
          learningPace={accessibility.learningPace}
        />

        <VoiceReaderControls
          enabled={accessibility.screenReaderSupport || accessibility.voiceReaderEnabled}
          screenReaderAutoActive={accessibility.screenReaderSupport}
          reducedMotion={reducedMotion}
          currentScreen={screen}
          screenContext={{
            userName: user ? getDisplayFirstName(user.fullName) : undefined,
            hasCompletedPlacement: studentState.hasCompletedPlacement,
            currentLevelId:
              screen === 'MISSION_SUMMARY' || screen === 'CHALLENGE'
                ? activeChallengeLevelId
                : studentState.currentLevelId,
            ...(screen === 'PROGRESS_REPORT' ? buildProgressVoiceContext(studentState) : {}),
          }}
          defaultLang={accessibility.voiceReaderLang}
          defaultRate={accessibility.voiceReaderRate}
          defaultVoice={accessibility.voiceReaderVoiceName}
          onEnableReader={() => {
            const updated = normalizeAccessibilityPreferences({
              ...accessibility,
              voiceReaderEnabled: true,
            });
            setAccessibility(updated);
            saveLocalAccessibility(updated);
          }}
          onNavigateSettings={() => setScreen('SETTINGS')}
          onUpdatePreferences={(next) => {
            const updated = normalizeAccessibilityPreferences({
              ...accessibility,
              ...next,
            });
            setAccessibility(updated);
            saveLocalAccessibility(updated);
          }}
        />

        {showImportModal && (
          <LocalStorageImportModal
            reducedMotion={reducedMotion}
            onImport={handleImportLocalProgress}
          />
        )}

        {/* Background 3D scene mounted on non-maze & authenticated screens */}
        {showBackgroundScene && (
          <Suspense
            fallback={
              <div
                aria-hidden="true"
                className="fixed inset-0 z-0 bg-[#171A20]"
              />
            }
          >
            <CyberGridScene
              reducedMotion={reducedMotion}
              intensity={sceneIntensity}
              backgroundAnimations={visualPrefs.enableBackgroundAnimations}
              decorativeParticles={visualPrefs.enableDecorativeParticles}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
            />
          </Suspense>
        )}

        <AnimatePresence mode="wait">
          {screen === 'AUTH' && (
            <AuthScreen
              key="auth"
              reducedMotion={reducedMotion}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onAuthSuccess={handleAuthSuccess}
            />
          )}

          {screen === 'ACCESSIBILITY_ONBOARDING' && (
            <AccessibilityOnboardingScreen
              key="accessibility-onboarding"
              reducedMotion={reducedMotion}
              initialPreferences={accessibility}
              onComplete={(updatedPrefs) => {
                const normalized = normalizeAccessibilityPreferences(updatedPrefs);
                setAccessibility(normalized);
                saveLocalAccessibility(normalized);
                const firstName = getDisplayFirstName(user?.fullName);
                triggerEmotion('HAPPY', {
                  message: `Welcome, ${firstName}! Let's begin your adventure!`,
                  durationMs: 3600,
                });
                setScreen('WELCOME');
              }}
            />
          )}

          {screen === 'WELCOME' && user && (
            <WelcomeScreen
              key="welcome"
              user={user}
              isNewUser={welcomeIsNewUser}
              hasCompletedPlacement={studentState.hasCompletedPlacement}
              progressReady={progressSynced}
              reducedMotion={reducedMotion}
              learningPace={accessibility.learningPace}
              onContinue={() => {
                if (!hasSeenAboutIntro(user.id)) {
                  setScreen('ABOUT_CODEBREAKERS');
                  return;
                }
                setScreen(
                  studentState.hasCompletedPlacement
                    ? 'CODING_MAZE'
                    : 'PLACEMENT_ASSESSMENT'
                );
              }}
            />
          )}

          {screen === 'ABOUT_CODEBREAKERS' && (
            <AboutCodebreakersScreen
              key="about-codebreakers"
              user={user}
              hasCompletedPlacement={studentState.hasCompletedPlacement}
              reducedMotion={reducedMotion}
              onStartPlaying={() => {
                markAboutIntroSeen(user?.id);
                setScreen(
                  studentState.hasCompletedPlacement
                    ? 'CODING_MAZE'
                    : 'PLACEMENT_ASSESSMENT'
                );
              }}
              onSkip={() => {
                markAboutIntroSeen(user?.id);
                setScreen(
                  studentState.hasCompletedPlacement
                    ? 'CODING_MAZE'
                    : 'PLACEMENT_ASSESSMENT'
                );
              }}
            />
          )}

          {screen === 'LAUNCH' && (
            <LaunchSequence
              key="launch"
              reducedMotion={reducedMotion}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              learningPace={accessibility.learningPace}
              onComplete={handleLaunchComplete}
            />
          )}

          {screen === 'MAIN_MENU' && (
            <MainMenu
              key="main-menu"
              user={user}
              reducedMotion={reducedMotion}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              soundEnabled={settings.soundEnabled}
              sfxVolume={settings.sfxVolume}
              hasCompletedPlacement={studentState.hasCompletedPlacement}
              currentLevelId={studentState.currentLevelId}
              onToggleSound={handleToggleSound}
              onChangeSfxVolume={handleChangeSfxVolume}
              onPlayGame={handlePlayGame}
              onNavigate={(nextScreen) => setScreen(nextScreen)}
            />
          )}

          {screen === 'PLACEMENT_ASSESSMENT' && (
            <PlacementAssessmentScreen
              key="placement"
              userProfile={user}
              reducedMotion={reducedMotion}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              stepByStepMode={accessibility.stepByStepMode}
              repeatableExplanations={accessibility.repeatableExplanations}
              learningPace={accessibility.learningPace}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onComplete={handlePlacementComplete}
              onBack={() => setScreen('MAIN_MENU')}
            />
          )}

          {screen === 'PLACEMENT_RESULTS' && studentState.placementResult && (
            <PlacementResultsScreen
              key="placement-results"
              result={studentState.placementResult}
              reducedMotion={reducedMotion}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              onEnterMaze={() => setScreen('CODING_MAZE')}
              onRetake={() => setScreen('PLACEMENT_ASSESSMENT')}
            />
          )}

          {screen === 'CODING_MAZE' && (
            <CodingMazeScreen
              key="coding-maze"
              studentState={studentState}
              reducedMotion={reducedMotion}
              screenReaderSupport={accessibility.screenReaderSupport}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              backgroundAnimations={visualPrefs.enableBackgroundAnimations}
              decorativeParticles={visualPrefs.enableDecorativeParticles}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onSelectMission={handleSelectMission}
              onOpenMissionDocs={(worldId, levelId) => {
                setDocsContext({
                  worldId,
                  levelId,
                  isReview: hasViewedWorldDocs(worldId, user?.id),
                });
                setScreen('MISSION_DOCS');
              }}
              onOpenReport={() => setScreen('PROGRESS_REPORT')}
              onBackToMenu={() => setScreen('MAIN_MENU')}
            />
          )}

          {screen === 'MISSION_DOCS' && docsContext && (
            <MissionDocumentationScreen
              key={`mission-docs-${docsContext.worldId}`}
              worldId={docsContext.worldId}
              user={user}
              pendingLevelId={docsContext.levelId}
              isReviewMode={docsContext.isReview}
              reducedMotion={reducedMotion}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              stepByStepMode={accessibility.stepByStepMode}
              repeatableExplanations={accessibility.repeatableExplanations}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onStartMission={() => {
                markWorldDocsViewed(docsContext.worldId, user?.id);
                const levelStatus = getLevelState(docsContext.levelId, studentState);
                if (levelStatus === 'locked') {
                  setScreen('CODING_MAZE');
                  return;
                }
                setActiveChallengeLevelId(docsContext.levelId);
                setScreen('MISSION_SUMMARY');
              }}
              onBackToMaze={() => setScreen('CODING_MAZE')}
            />
          )}

          {screen === 'MISSION_SUMMARY' && (
            <MissionSummaryScreen
              key={`mission-summary-${activeChallengeLevelId}`}
              levelId={activeChallengeLevelId}
              studentState={studentState}
              reducedMotion={reducedMotion}
              screenReaderSupport={accessibility.screenReaderSupport}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onStartMission={() => setScreen('CHALLENGE')}
              onReviewConcepts={(worldId) => {
                setDocsContext({
                  worldId,
                  levelId: activeChallengeLevelId,
                  isReview: true,
                });
                setScreen('MISSION_DOCS');
              }}
              onBackToMaze={() => setScreen('CODING_MAZE')}
            />
          )}

          {screen === 'CHALLENGE' && (
            <ChallengeScreen
              key="challenge"
              levelId={activeChallengeLevelId}
              studentState={studentState}
              reducedMotion={reducedMotion}
              screenReaderSupport={accessibility.screenReaderSupport}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              stepByStepMode={accessibility.stepByStepMode}
              repeatableExplanations={accessibility.repeatableExplanations}
              learningPace={accessibility.learningPace}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onAttemptRecorded={handleAttemptRecorded}
              onNextMission={(nextId) => {
                if (getLevelState(nextId, studentState) === 'locked') {
                  setScreen('CODING_MAZE');
                  return;
                }
                setActiveChallengeLevelId(nextId);
                setScreen('MISSION_SUMMARY');
              }}
              onOpenProgress={() => setScreen('PROGRESS_REPORT')}
              onOpenMissionSummary={(lvlId) => {
                setActiveChallengeLevelId(lvlId);
                setScreen('MISSION_SUMMARY');
              }}
              onReviewConcepts={(worldId) => {
                setDocsContext({
                  worldId,
                  levelId: activeChallengeLevelId,
                  isReview: true,
                });
                setScreen('MISSION_DOCS');
              }}
              onBackToMaze={() => setScreen('CODING_MAZE')}
            />
          )}

          {screen === 'PROGRESS_REPORT' && (
            <ProgressReportScreen
              key="progress-report"
              user={user}
              studentState={studentState}
              reducedMotion={reducedMotion}
              screenReaderSupport={accessibility.screenReaderSupport}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              onJumpToMission={(lvlId) => handleSelectMission(lvlId)}
              onBackToMaze={() =>
                setScreen(
                  studentState.hasCompletedPlacement
                    ? 'CODING_MAZE'
                    : 'MAIN_MENU'
                )
              }
              onRetakePlacement={() => setScreen('PLACEMENT_ASSESSMENT')}
            />
          )}

          {screen === 'HOW_TO_PLAY' && (
            <HowToPlayScreen
              key="how-to-play"
              reducedMotion={reducedMotion}
              simplifiedInstructions={accessibility.simplifiedInstructions}
              stepByStepMode={accessibility.stepByStepMode}
              repeatableExplanations={accessibility.repeatableExplanations}
              ambientGlow={visualPrefs.enableAmbientGlow}
              nonEssentialMotion={visualPrefs.enableNonEssentialMotion}
              onBack={() => setScreen('MAIN_MENU')}
            />
          )}

          {screen === 'SETTINGS' && (
            <SettingsScreen
              key="settings"
              settings={settings}
              userProfile={user}
              accessibilityPrefs={accessibility}
              onUpdateSettings={setSettings}
              onUpdateAccessibility={(nextPrefs) => {
                const normalized = normalizeAccessibilityPreferences(nextPrefs);
                setAccessibility(normalized);
                const syncSeq = ++accessibilitySyncSeqRef.current;
                void syncAccessibilityPreferences(normalized, token).then((synced) => {
                  if (syncSeq === accessibilitySyncSeqRef.current) {
                    setAccessibility(synced);
                  }
                });
              }}
              onUpdateProfile={(nextUser) => setUser(nextUser)}
              onReplayIntro={() => {
                resetEmotion();
                setScreen('LAUNCH');
              }}
              onLogout={handleLogout}
              onBack={() => setScreen('MAIN_MENU')}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default function App() {
  const [accessibility, setAccessibility] = useState<AccessibilityPreferences>(
    loadLocalAccessibility
  );

  return (
    <ByteEmotionProvider learningPace={accessibility.learningPace}>
      <AppContent
        accessibility={accessibility}
        setAccessibility={setAccessibility}
      />
    </ByteEmotionProvider>
  );
}
