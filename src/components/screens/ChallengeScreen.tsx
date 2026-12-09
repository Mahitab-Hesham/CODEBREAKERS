import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { CONCEPT_LABELS, MAZE_LEVELS, WORLDS } from '../../data/worldsAndChallenges';
import { selectChallengeForLevel } from '../../engine/adaptiveEngine';
import { generateLocalFallbackHint } from '../../engine/localTutorFallback';
import { getLearningPaceLabel } from '../../engine/accessibilityPreferences';
import { AccessibleCodeBlock } from '../common/AccessibleCodeBlock';
import { Challenge3DAdventure } from '../game/Challenge3DAdventure';
import { ChallengeResultModal } from '../game/ChallengeResultModal';
import {
  ByteTutorPanel,
  type StudentQuotaStatus,
  type TutorConnectionState,
  type TutorResponseState,
} from '../tutor/ByteTutorPanel';
import { useByteEmotion } from '../../context/ByteEmotionContext';
import { soundEngine } from '../../audio/soundEngine';
import { voiceReader } from '../../services/voiceReader';
import type {
  AdaptiveChallenge,
  LearningPace,
  MisconceptionReport,
  StudentState,
} from '../../types/game';

function buildAuthHeaders(): Record<string, string> {
  const token =
    typeof window !== 'undefined'
      ? window.localStorage.getItem('codebreakers_token')
      : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function parseStudentQuota(raw: unknown): StudentQuotaStatus | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.dailyLimit !== 'number' ||
    typeof obj.usedToday !== 'number' ||
    typeof obj.remainingToday !== 'number' ||
    typeof obj.limitReached !== 'boolean' ||
    typeof obj.resetAtUtc !== 'string'
  ) {
    return null;
  }
  return {
    dailyLimit: obj.dailyLimit,
    usedToday: obj.usedToday,
    remainingToday: obj.remainingToday,
    limitReached: obj.limitReached,
    resetAtUtc: obj.resetAtUtc,
  };
}

interface ChallengeScreenProps {
  levelId: number;
  studentState: StudentState;
  reducedMotion: boolean;
  screenReaderSupport?: boolean;
  simplifiedInstructions?: boolean;
  stepByStepMode?: boolean;
  repeatableExplanations?: boolean;
  learningPace?: LearningPace;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onAttemptRecorded: (
    challenge: AdaptiveChallenge,
    isCorrect: boolean,
    submittedAnswer: string,
    errorCategory?: string,
    detectedMisconception?: string
  ) => void;
  onNextMission: (nextLevelId: number) => void;
  onBackToMaze: () => void;
  onReviewConcepts?: (worldId: number) => void;
  onOpenProgress?: () => void;
  onOpenMissionSummary?: (levelId: number) => void;
}

const DIFFICULTY_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Tier 1 · Foundations',
  2: 'Tier 2 · Applied',
  3: 'Tier 3 · Mastery',
};

const SIMPLIFIED_QUESTION_TYPE_LABELS: Record<string, string> = {
  'Multiple Choice': 'Pick 1 answer',
  'Code Debugging': 'Find the bug',
  'Code Completion': 'Fill in the blank',
  'Output Prediction': 'Predict the output',
};

const CHALLENGE_STEP_LABELS = [
  '1. Instructions',
  '2. Code',
  '3. Answer & Submit',
] as const;

export function ChallengeScreen({
  levelId,
  studentState,
  reducedMotion,
  screenReaderSupport = false,
  simplifiedInstructions = false,
  stepByStepMode = false,
  repeatableExplanations = true,
  learningPace = 'standard',
  ambientGlow = true,
  nonEssentialMotion = true,
  onAttemptRecorded,
  onNextMission,
  onBackToMaze,
  onReviewConcepts,
  onOpenProgress,
  onOpenMissionSummary,
}: ChallengeScreenProps) {
  const challenge = useMemo(
    () => selectChallengeForLevel(levelId, studentState),
    // Lock challenge choice per level entry unless levelId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [levelId]
  );

  const levelMeta =
    MAZE_LEVELS.find((l) => l.id === levelId) ?? MAZE_LEVELS[0];
  const worldMeta =
    WORLDS.find((w) => w.id === levelMeta.worldId) ?? WORLDS[0];

  const [selectedChoice, setSelectedChoice] = useState<string>('');
  const [codeInput, setCodeInput] = useState<string>('');
  const [challengeStep, setChallengeStep] = useState<0 | 1 | 2>(0);
  const [feedback, setFeedback] = useState<{
    isCorrect: boolean;
    message: string;
  } | null>(null);
  const [sessionMistakes, setSessionMistakes] = useState<string[]>([]);
  const [attemptCount, setAttemptCount] = useState(0);
  const hasWebGLSupport =
    typeof window !== 'undefined' &&
    typeof (window as unknown as { WebGLRenderingContext?: unknown }).WebGLRenderingContext !== 'undefined';

  const [is3DMode, setIs3DMode] = useState<boolean>(() => hasWebGLSupport);

  useEffect(() => {
    if (hasWebGLSupport && !screenReaderSupport && !is3DMode) {
      setIs3DMode(true);
    }
  }, [hasWebGLSupport, screenReaderSupport, is3DMode]);

  const [show3DTutor, setShow3DTutor] = useState(false);
  const [tutor3DSubmittedCode, setTutor3DSubmittedCode] = useState('');
  const [hintLevel, setHintLevel] = useState<1 | 2 | 3>(1);
  const [usedHintLevels, setUsedHintLevels] = useState<Array<1 | 2 | 3>>([]);
  const [loadingHint, setLoadingHint] = useState(false);
  const [connectionState, setConnectionState] =
    useState<TutorConnectionState>('ONLINE');
  const [tutorResponse, setTutorResponse] = useState<TutorResponseState | null>(
    null
  );
  const [tutorNotice, setTutorNotice] = useState<string | null>(null);
  const [studentQuota, setStudentQuota] = useState<StudentQuotaStatus | null>(
    null
  );
  const [dailyLimitReached, setDailyLimitReached] = useState(false);
  const [misconception, setMisconception] =
    useState<MisconceptionReport | null>(null);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [showFailureModal, setShowFailureModal] = useState(false);
  const [attemptResetEpoch, setAttemptResetEpoch] = useState(0);
  const { triggerEmotion, resetEmotion } = useByteEmotion();

  const celebrationTimerRef = useRef<number | null>(null);
  const recoveryTimerRef = useRef<number | null>(null);
  const localHintTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightHintRef = useRef(false);
  const hintCacheRef = useRef<Map<string, TutorResponseState>>(new Map());
  const hasSolvedCurrentRef = useRef(false);
  const hasPlayedHintSfxRef = useRef(false);
  const hasTriggeredFailureRef = useRef(false);
  const usedHintLevelsRef = useRef<Array<1 | 2 | 3>>(usedHintLevels);
  usedHintLevelsRef.current = usedHintLevels;

  const markHintTierUsed = (lvl: 1 | 2 | 3) => {
    if (!usedHintLevelsRef.current.includes(lvl)) {
      const next = [...usedHintLevelsRef.current, lvl].sort((a, b) => a - b) as Array<1 | 2 | 3>;
      usedHintLevelsRef.current = next;
      setUsedHintLevels(next);
    }
  };

  const clearCelebrationTimer = () => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
  };

  const clearRecoveryTimer = () => {
    if (recoveryTimerRef.current !== null) {
      window.clearTimeout(recoveryTimerRef.current);
      recoveryTimerRef.current = null;
    }
  };

  const clearLocalHintTimer = () => {
    if (localHintTimerRef.current !== null) {
      window.clearTimeout(localHintTimerRef.current);
      localHintTimerRef.current = null;
    }
  };

  const resetChallengeAttemptState = () => {
    clearCelebrationTimer();
    clearRecoveryTimer();
    clearLocalHintTimer();
    abortControllerRef.current?.abort();
    inFlightHintRef.current = false;
    hasSolvedCurrentRef.current = false;
    hasPlayedHintSfxRef.current = false;
    hasTriggeredFailureRef.current = false;
    usedHintLevelsRef.current = [];
    setSelectedChoice('');
    setCodeInput('');
    setChallengeStep(0);
    setFeedback(null);
    setSessionMistakes([]);
    setAttemptCount(0);
    setShow3DTutor(false);
    setTutor3DSubmittedCode('');
    setHintLevel(1);
    setUsedHintLevels([]);
    setLoadingHint(false);
    setTutorResponse(null);
    setTutorNotice(null);
    setMisconception(null);
    setShowCompletionModal(false);
    setShowFailureModal(false);
    setAttemptResetEpoch((e) => e + 1);
  };

  useEffect(() => {
    resetChallengeAttemptState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levelId, challenge.id]);

  useEffect(() => {
    if (!show3DTutor) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShow3DTutor(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [show3DTutor]);

  useEffect(() => {
    let active = true;

    const syncDiagnostics = async () => {
      try {
        const res = await fetch('/api/tutor/diagnostics', {
          headers: buildAuthHeaders(),
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          gemini?: { availabilityStatus?: string };
          studentQuota?: unknown;
        };
        const quota = parseStudentQuota(data.studentQuota);
        if (quota) {
          setStudentQuota(quota);
          setDailyLimitReached(quota.limitReached);
          if (quota.limitReached) {
            setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
            return;
          }
        }
        if (data.gemini?.availabilityStatus === 'online') {
          setConnectionState('ONLINE');
          setTutorNotice(null);
        } else if (data.gemini?.availabilityStatus === 'temporarily_unavailable') {
          setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
        }
      } catch {
        // Keep initial state calmly without marking the app offline on passive check
      }
    };

    void syncDiagnostics();

    const handleBrowserOnline = () => {
      void (async () => {
        try {
          const res = await fetch('/api/tutor/diagnostics', {
            headers: buildAuthHeaders(),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              gemini?: { availabilityStatus?: string };
              studentQuota?: unknown;
            };
            const quota = parseStudentQuota(data.studentQuota);
            if (quota) {
              setStudentQuota(quota);
              setDailyLimitReached(quota.limitReached);
              if (quota.limitReached) {
                setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
                return;
              }
            }
            if (data.gemini?.availabilityStatus === 'online') {
              setConnectionState('ONLINE');
              setTutorNotice(null);
            } else {
              setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
            }
          }
        } catch {
          setConnectionState('OFFLINE');
        }
      })();
    };

    const handleBrowserOffline = () => {
      setConnectionState('OFFLINE');
    };

    window.addEventListener('online', handleBrowserOnline);
    window.addEventListener('offline', handleBrowserOffline);
    return () => {
      active = false;
      clearCelebrationTimer();
      clearRecoveryTimer();
      clearLocalHintTimer();
      abortControllerRef.current?.abort();
      window.removeEventListener('online', handleBrowserOnline);
      window.removeEventListener('offline', handleBrowserOffline);
    };
  }, []);

  const currentAnswer =
    challenge.interactionType === 'choice'
      ? selectedChoice
      : codeInput.trim();
  const activeSubmittedAnswer = is3DMode
    ? tutor3DSubmittedCode.trim()
    : currentAnswer;

  const buildLocalFallbackHint = (
    requestedLevel: 1 | 2 | 3,
    submittedForAnalysis?: string,
    explicitErrorCategory?: string,
    detectedClass?: string
  ): TutorResponseState => {
    const chosenOpt =
      challenge.interactionType === 'choice' && submittedForAnalysis
        ? challenge.options?.find((o) => o.id === submittedForAnalysis)
        : undefined;

    return generateLocalFallbackHint({
      challenge,
      hintLevel: requestedLevel,
      submittedAnswer: submittedForAnalysis,
      errorCategory:
        explicitErrorCategory ??
        chosenOpt?.errorCategory ??
        challenge.defaultErrorCategory,
      detectedMisconception: detectedClass ?? misconception?.predictedClass,
      previousMistakes: sessionMistakes,
      simplifiedInstructions,
    });
  };

  const verifyBackendReachable = async (): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return false;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      const res = await fetch('/api/health', {
        method: 'GET',
        signal: controller.signal,
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const scheduleAiRecoveryProbe = () => {
    clearRecoveryTimer();
    recoveryTimerRef.current = window.setTimeout(() => {
      recoveryTimerRef.current = null;
      void (async () => {
        try {
          const res = await fetch('/api/tutor/diagnostics', {
            headers: buildAuthHeaders(),
          });
          if (!res.ok) return;
          const data = (await res.json()) as {
            gemini?: { availabilityStatus?: string };
            studentQuota?: unknown;
          };
          const quota = parseStudentQuota(data.studentQuota);
          if (quota) {
            setStudentQuota(quota);
            setDailyLimitReached(quota.limitReached);
            if (quota.limitReached) return;
          }
          if (data.gemini?.availabilityStatus === 'online') {
            setConnectionState('ONLINE');
            setTutorNotice(null);
          }
        } catch {
          // Keep current state calmly until next explicit retry or network event
        }
      })();
    }, 22000);
  };

  const requestTutorHint = async (
    requestedLevel: 1 | 2 | 3,
    options?: {
      submittedForAnalysis?: string;
      errorCategory?: string;
      detectedClass?: string;
      forceRefresh?: boolean;
      preserveEmotion?: boolean;
    }
  ) => {
    // Prevent duplicate concurrent calls from rapid clicks
    if (inFlightHintRef.current) return;
    markHintTierUsed(requestedLevel);

    // Free-Tier Quota Optimization:
    // Serve pre-submission Hint 1 locally without calling Gemini, reserving AI calls for wrong-answer analysis & deeper hints.
    if (
      requestedLevel === 1 &&
      !options?.submittedForAnalysis &&
      !activeSubmittedAnswer &&
      !options?.forceRefresh
    ) {
      clearLocalHintTimer();
      inFlightHintRef.current = true;
      setHintLevel(1);
      setLoadingHint(true);
      setTutorNotice(null);

      if (!options?.preserveEmotion) {
        triggerEmotion('THINKING', {
          message: 'Let me inspect the puzzle clues for you...',
          silentAnnouncement: true,
        });
      }

      const localHint = buildLocalFallbackHint(
        1,
        undefined,
        options?.errorCategory,
        options?.detectedClass
      );
      const delayMs = reducedMotion ? 120 : 380;
      localHintTimerRef.current = window.setTimeout(() => {
        localHintTimerRef.current = null;
        inFlightHintRef.current = false;
        setLoadingHint(false);
        setTutorResponse(localHint);
        if (!options?.preserveEmotion) {
          triggerEmotion('CURIOUS', {
            message: "Here's a quick local clue — assemble blocks whenever you're ready!",
            durationMs: 3200,
            silentAnnouncement: true,
          });
        }
      }, delayMs);
      return;
    }

    const submittedAnswer =
      options?.submittedForAnalysis ??
      (activeSubmittedAnswer || '(student asked for a hint before submitting)');
    const cacheKey = `${challenge.id}|${requestedLevel}|${submittedAnswer}`;

    if (!options?.forceRefresh) {
      const cached = hintCacheRef.current.get(cacheKey);
      if (cached) {
        setHintLevel(requestedLevel);
        setTutorResponse(
          cached.source === 'gemini' ? { ...cached, cached: true } : cached
        );
        setTutorNotice(null);
        if (!dailyLimitReached) {
          setConnectionState('ONLINE');
        }
        if (!options?.preserveEmotion) {
          triggerEmotion('CURIOUS', {
            message: "Here's a hint to help you crack it!",
            durationMs: 3200,
            silentAnnouncement: true,
          });
        }
        return;
      }

      if (dailyLimitReached) {
        setHintLevel(requestedLevel);
        setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
        setTutorResponse(
          buildLocalFallbackHint(
            requestedLevel,
            submittedAnswer,
            options?.errorCategory,
            options?.detectedClass
          )
        );
        setTutorNotice(
          simplifiedInstructions
            ? `You used today's ${studentQuota?.dailyLimit ?? 5} AI hints. Byte's built-in hints still work on every level!`
            : `You've used all ${studentQuota?.dailyLimit ?? 5} AI tutor hints for today. Byte's smart local coaching remains ready for every mission!`
        );
        if (!options?.preserveEmotion) {
          triggerEmotion('CURIOUS', {
            message: "Here's a built-in hint to help you!",
            durationMs: 3200,
            silentAnnouncement: true,
          });
        }
        return;
      }
    }

    inFlightHintRef.current = true;
    setHintLevel(requestedLevel);
    setLoadingHint(true);
    setTutorNotice(null);

    if (!options?.preserveEmotion) {
      triggerEmotion('THINKING', {
        message: "Hmm... Let me analyze that for you!",
        silentAnnouncement: true,
      });
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, 16500);

    try {
      const res = await fetch('/api/tutor/hint?stream=1', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
          ...buildAuthHeaders(),
        },
        signal: controller.signal,
        body: JSON.stringify({
          studentAnswer: submittedAnswer,
          expectedAnswer: challenge.expectedAnswer,
          concept: challenge.concept,
          questionPrompt: [
            challenge.title,
            challenge.scenario,
            challenge.taskDescription ?? challenge.prompt,
          ]
            .filter(Boolean)
            .join(' — '),
          codeSnippet: challenge.codeSnippet,
          hintLevel: requestedLevel,
          previousMistakes: sessionMistakes,
          learningLevel: levelId,
          detectedMisconception:
            options?.detectedClass ?? misconception?.predictedClass,
        }),
      });

      const contentType = res.headers.get('content-type') ?? '';

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let completedPayload: TutorResponseState | null = null;
        let completedQuota: StudentQuotaStatus | null = null;
        let streamErrorPayload: {
          error?: string;
          aiStatus?: string;
          studentQuota?: StudentQuotaStatus | null;
        } | null = null;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const lines = rawEvent.split('\n');
            let eventName = 'message';
            let dataLine = '';
            for (const line of lines) {
              if (line.startsWith('event:')) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith('data:')) {
                dataLine += line.slice(5).trim();
              }
            }
            if (!dataLine) continue;

            try {
              const parsed = JSON.parse(dataLine) as Record<string, unknown>;
              if (eventName === 'chunk') {
                setTutorResponse({
                  whyIncorrect: String(parsed.whyIncorrect ?? ''),
                  hint: String(parsed.hint ?? ''),
                  encouragement: String(parsed.encouragement ?? ''),
                  hintLevel: requestedLevel,
                  source: 'gemini',
                  streaming: true,
                });
              } else if (eventName === 'done') {
                completedQuota = parseStudentQuota(parsed.studentQuota);
                completedPayload = {
                  whyIncorrect: String(parsed.whyIncorrect ?? ''),
                  hint: String(parsed.hint ?? ''),
                  encouragement: String(parsed.encouragement ?? ''),
                  hintLevel: requestedLevel,
                  source: 'gemini',
                  model:
                    typeof parsed.model === 'string' ? parsed.model : undefined,
                  durationMs:
                    typeof parsed.durationMs === 'number'
                      ? parsed.durationMs
                      : undefined,
                  cached: parsed.cached === true,
                  streaming: false,
                };
              } else if (eventName === 'error') {
                streamErrorPayload = {
                  error:
                    typeof parsed.error === 'string'
                      ? parsed.error
                      : 'Byte AI Tutor is temporarily unavailable.',
                  aiStatus:
                    typeof parsed.aiStatus === 'string'
                      ? parsed.aiStatus
                      : 'AI_TEMPORARILY_UNAVAILABLE',
                  studentQuota: parseStudentQuota(parsed.studentQuota),
                };
              }
            } catch {
              // Ignore malformed partial SSE frames
            }
          }
        }

        if (completedPayload) {
          if (completedQuota) {
            setStudentQuota(completedQuota);
            setDailyLimitReached(completedQuota.limitReached);
          }
          hintCacheRef.current.set(cacheKey, completedPayload);
          setTutorResponse(completedPayload);
          setConnectionState('ONLINE');
          setTutorNotice(null);
          clearRecoveryTimer();
          if (!options?.preserveEmotion) {
            triggerEmotion('CURIOUS', {
              message: "Here's a hint to help you crack it!",
              durationMs: 3200,
              silentAnnouncement: true,
            });
          }
          return;
        }

        // Backend responded over SSE with quota limit or temporary Gemini unavailability
        if (streamErrorPayload?.studentQuota) {
          setStudentQuota(streamErrorPayload.studentQuota);
          setDailyLimitReached(streamErrorPayload.studentQuota.limitReached);
        }
        const hitDailyCap =
          streamErrorPayload?.aiStatus === 'DAILY_LIMIT_REACHED' ||
          streamErrorPayload?.studentQuota?.limitReached === true;
        setDailyLimitReached(hitDailyCap);
        setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
        setTutorResponse(
          buildLocalFallbackHint(
            requestedLevel,
            submittedAnswer,
            options?.errorCategory,
            options?.detectedClass
          )
        );
        setTutorNotice(
          hitDailyCap
            ? simplifiedInstructions
              ? "You reached today's AI hint limit. Byte's built-in hints are still ready to help."
              : streamErrorPayload?.error ??
                  "You've reached today's AI hint limit. Using Byte's smart local coaching while keeping your game online."
            : simplifiedInstructions
              ? "AI Tutor is busy right now. Byte gave you a built-in hint instead."
              : `${
                  streamErrorPayload?.error ?? 'Gemini AI is temporarily busy.'
                } Using Byte's local hint while keeping your game online.`
        );
        if (!hitDailyCap) {
          scheduleAiRecoveryProbe();
        }
        if (!options?.preserveEmotion) {
          triggerEmotion('CURIOUS', {
            message: "Here's a built-in hint to help you!",
            durationMs: 3200,
            silentAnnouncement: true,
          });
        }
        return;
      }

      // Standard JSON fallback path
      let jsonData: Record<string, unknown> | null = null;
      try {
        jsonData = (await res.json()) as Record<string, unknown>;
      } catch {
        jsonData = null;
      }

      const jsonQuota = parseStudentQuota(jsonData?.studentQuota);
      if (jsonQuota) {
        setStudentQuota(jsonQuota);
        setDailyLimitReached(jsonQuota.limitReached);
      }

      if (!res.ok || !jsonData) {
        // Backend answered with an explicit error (not offline!)
        const backendHealthy =
          jsonData !== null ||
          res.status < 500 ||
          (await verifyBackendReachable());
        if (backendHealthy) {
          const hitDailyCap =
            jsonData?.aiStatus === 'DAILY_LIMIT_REACHED' ||
            jsonQuota?.limitReached === true;
          setDailyLimitReached(hitDailyCap);
          setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
          setTutorResponse(
            buildLocalFallbackHint(
              requestedLevel,
              submittedAnswer,
              options?.errorCategory,
              options?.detectedClass
            )
          );
          const errMsg =
            typeof jsonData?.error === 'string'
              ? jsonData.error
              : 'Gemini AI is temporarily unavailable.';
          setTutorNotice(
            hitDailyCap
              ? simplifiedInstructions
                ? "You reached today's AI hint limit. Byte's built-in hints are still ready to help."
                : errMsg
              : simplifiedInstructions
                ? 'AI Tutor is busy right now. Byte gave you a built-in hint instead.'
                : `${errMsg} Using Byte's local hint while keeping your game online.`
          );
          if (!hitDailyCap) {
            scheduleAiRecoveryProbe();
          }
        } else {
          setConnectionState('OFFLINE');
          setTutorResponse(
            buildLocalFallbackHint(
              requestedLevel,
              submittedAnswer,
              options?.errorCategory,
              options?.detectedClass
            )
          );
          setTutorNotice(
            simplifiedInstructions
              ? 'Offline mode: server unreachable right now. Using a built-in hint.'
              : 'Unable to reach the CODEBREAKERS server right now. Using a local hint until connection returns.'
          );
        }
        if (!options?.preserveEmotion) {
          triggerEmotion('CURIOUS', {
            message: "Here's a built-in hint to help you!",
            durationMs: 3200,
            silentAnnouncement: true,
          });
        }
        return;
      }

      const finalHint: TutorResponseState = {
        whyIncorrect: String(jsonData.whyIncorrect ?? ''),
        hint: String(jsonData.hint ?? ''),
        encouragement: String(jsonData.encouragement ?? ''),
        hintLevel: requestedLevel,
        source: 'gemini',
        model: typeof jsonData.model === 'string' ? jsonData.model : undefined,
        durationMs:
          typeof jsonData.durationMs === 'number'
            ? jsonData.durationMs
            : undefined,
        cached: jsonData.cached === true,
        streaming: false,
      };
      hintCacheRef.current.set(cacheKey, finalHint);
      setTutorResponse(finalHint);
      setConnectionState('ONLINE');
      setTutorNotice(null);
      clearRecoveryTimer();
      if (!options?.preserveEmotion) {
        triggerEmotion('CURIOUS', {
          message: "Here's a hint to help you crack it!",
          durationMs: 3200,
          silentAnnouncement: true,
        });
      }
    } catch {
      // Network failure or client abort timeout: check whether backend is truly unreachable
      const backendReachable = await verifyBackendReachable();
      if (backendReachable) {
        setConnectionState('AI_TEMPORARILY_UNAVAILABLE');
        setTutorResponse(
          buildLocalFallbackHint(
            requestedLevel,
            submittedAnswer,
            options?.errorCategory,
            options?.detectedClass
          )
        );
        setTutorNotice(
          simplifiedInstructions
            ? 'AI Tutor took too long to answer. Byte gave you a built-in hint instead.'
            : 'Gemini AI timed out or is temporarily busy. Using Byte’s local hint while keeping your game online.'
        );
        soundEngine.emitCaption('notification', 'Using Byte local hint.');
        scheduleAiRecoveryProbe();
      } else {
        setConnectionState('OFFLINE');
        setTutorResponse(
          buildLocalFallbackHint(
            requestedLevel,
            submittedAnswer,
            options?.errorCategory,
            options?.detectedClass
          )
        );
        setTutorNotice(
          simplifiedInstructions
            ? 'Offline mode: cannot reach server. Byte switched to built-in hints.'
            : 'Cannot reach the CODEBREAKERS backend server. Byte switched to local hints until connection returns.'
        );
        soundEngine.emitCaption('notification', 'Offline mode: using built-in hints.');
      }
      if (!options?.preserveEmotion) {
        triggerEmotion('CURIOUS', {
          message: "Here's a built-in hint to help you!",
          durationMs: 3200,
          silentAnnouncement: true,
        });
      }
    } finally {
      window.clearTimeout(timeoutId);
      inFlightHintRef.current = false;
      setLoadingHint(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentAnswer || hasSolvedCurrentRef.current) return;
    const nextAttempts = attemptCount + 1;
    setAttemptCount(nextAttempts);

    let isCorrect = false;
    let errorCategory: string | undefined;

    if (challenge.interactionType === 'choice') {
      isCorrect = currentAnswer === challenge.expectedAnswer;
      if (!isCorrect) {
        const chosenOpt = challenge.options?.find((o) => o.id === currentAnswer);
        errorCategory =
          chosenOpt?.errorCategory ?? challenge.defaultErrorCategory;
      }
    } else {
      const normalized = currentAnswer.replace(/\s+/g, '');
      const validList = challenge.acceptableAnswers ?? [
        challenge.expectedAnswer,
      ];
      isCorrect = validList.some(
        (ans) => ans.replace(/\s+/g, '').toLowerCase() === normalized.toLowerCase()
      );
      if (!isCorrect) {
        errorCategory = challenge.defaultErrorCategory;
      }
    }

    if (isCorrect) {
      hasSolvedCurrentRef.current = true;
      soundEngine.play('correct');
      setFeedback({
        isCorrect: true,
        message: simplifiedInstructions
          ? `Nice work! You completed this ${CONCEPT_LABELS[challenge.concept]} challenge and unlocked the next step.`
          : `Verified! ${CONCEPT_LABELS[challenge.concept]} mastery updated and path unlocked.`,
      });

      const wasAlreadyCompleted =
        studentState.completedLevelIds.includes(levelId);
      const gain =
        challenge.difficulty === 3 ? 14 : challenge.difficulty === 2 ? 11 : 8;
      const projectedMastery = Math.min(
        100,
        studentState.conceptMastery[challenge.concept] + gain
      );
      const worldCompletedCount = Array.from(
        new Set([...studentState.completedLevelIds, levelId])
      ).filter(
        (id) => id >= worldMeta.levelRange[0] && id <= worldMeta.levelRange[1]
      ).length;
      const hitWorldMilestone =
        !wasAlreadyCompleted &&
        (worldCompletedCount === 5 ||
          levelId === 20 ||
          (projectedMastery >= 100 &&
            studentState.conceptMastery[challenge.concept] < 100));

      triggerEmotion('EXCITED', {
        message: 'Awesome! You got it right!',
        durationMs: wasAlreadyCompleted ? 3000 : 2000,
      });

      clearCelebrationTimer();
      if (!wasAlreadyCompleted) {
        celebrationTimerRef.current = window.setTimeout(() => {
          celebrationTimerRef.current = null;
          if (hitWorldMilestone) {
            soundEngine.play('achievement');
            triggerEmotion('PROUD', {
              message: `I'm proud of you, Codebreaker! ${worldMeta.code} milestone achieved!`,
              durationMs: 4200,
            });
          } else {
            soundEngine.play('levelComplete');
            triggerEmotion('CELEBRATING', {
              message: "LEVEL COMPLETED! You're getting stronger!",
              durationMs: 4000,
            });
          }
        }, 1150);
      }

      onAttemptRecorded(challenge, true, currentAnswer);
      setShowCompletionModal(true);
      if (screenReaderSupport) {
        const nextUnlockedText = nextLevelId ? 'Next Level, ' : '';
        voiceReader.announce(
          `complete:2d:${levelId}`,
          `Level completed! ${challenge.title} solved for concept ${CONCEPT_LABELS[challenge.concept]}. Options: ${nextUnlockedText}Replay Level, Student Progress.`,
          { dedupeWindowMs: 1500 }
        );
      }
      return;
    }

    const allThreeHintsWereAlreadyUsed = usedHintLevelsRef.current.length >= 3;

    // Wrong answer flow: gentle encouraging hint sound once on first incorrect attempt + visual caption
    if (!hasPlayedHintSfxRef.current) {
      hasPlayedHintSfxRef.current = true;
      soundEngine.play('gentleHint', {
        category: 'incorrect',
        text: 'Not quite. Try again.',
      });
    } else {
      soundEngine.emitCaption('incorrect', 'Not quite. Try again.');
    }
    setFeedback({
      isCorrect: false,
      message: simplifiedInstructions
        ? "Not quite right yet. Read Byte's hint on the right, then try again."
        : 'Not quite yet — review Byte’s explanation on the right and try again.',
    });

    const isRepeatedMistake =
      nextAttempts >= 2 ||
      studentState.consecutiveFailures[challenge.concept] >= 1;
    if (isRepeatedMistake) {
      triggerEmotion('THINKING', {
        message: "Hmm... Let's approach this differently.",
        silentAnnouncement: true,
      });
    } else {
      triggerEmotion('SAD', {
        message: "Oops! Not quite. Let's try again together!",
        silentAnnouncement: true,
      });
    }

    const nextMistakes = [...sessionMistakes, currentAnswer];
    setSessionMistakes(nextMistakes);

    const repeatedErrors =
      studentState.consecutiveFailures[challenge.concept] + nextAttempts;
    const escalatedHint: 1 | 2 | 3 =
      nextAttempts >= 3 ? 3 : nextAttempts === 2 ? 2 : 1;

    // Run misconception analysis and Byte AI Tutor hint generation in parallel to minimize latency
    const misconceptionPromise = (async (): Promise<string | undefined> => {
      try {
        const mlRes = await fetch('/api/misconception/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            concept: challenge.concept,
            errorCategory: errorCategory ?? challenge.defaultErrorCategory,
            repeatedErrors,
            attempts: nextAttempts,
            previousPerformance: studentState.conceptMastery[challenge.concept],
          }),
        });
        if (mlRes.ok) {
          const mlData = (await mlRes.json()) as MisconceptionReport;
          setMisconception(mlData);
          return mlData.predictedClass;
        }
      } catch {
        // Keep submission resilient if misconception endpoint fails
      }
      return undefined;
    })();

    const hintPromise = requestTutorHint(escalatedHint, {
      submittedForAnalysis: currentAnswer,
      errorCategory,
      detectedClass: misconception?.predictedClass,
      preserveEmotion: true,
    });

    const [predictedClass] = await Promise.all([
      misconceptionPromise,
      hintPromise,
    ]);

    onAttemptRecorded(
      challenge,
      false,
      currentAnswer,
      errorCategory,
      predictedClass
    );

    if (
      allThreeHintsWereAlreadyUsed &&
      !hasSolvedCurrentRef.current &&
      !hasTriggeredFailureRef.current
    ) {
      hasTriggeredFailureRef.current = true;
      setShowFailureModal(true);
      if (screenReaderSupport) {
        voiceReader.announce(
          `fail:2d:${levelId}:${attemptResetEpoch}`,
          'Mission not completed after using all three hints. Choose Retry Level, Mission Summary, or Student Progress.',
          { dedupeWindowMs: 1500 }
        );
      }
    }
  };

  const maxLevelId = MAZE_LEVELS[MAZE_LEVELS.length - 1]?.id ?? 22;
  const nextLevelId = levelId < maxLevelId ? levelId + 1 : null;
  const canProceedNextLevel = Boolean(
    nextLevelId && studentState.unlockedLevelIds.includes(nextLevelId)
  );

  const handleOpenCompletion = () => {
    hasSolvedCurrentRef.current = true;
    setShow3DTutor(false);
    setShowCompletionModal(true);
    if (screenReaderSupport) {
      voiceReader.announce(
        `complete:${levelId}:${attemptResetEpoch}`,
        `Level completed! ${challenge.title} solved for concept ${CONCEPT_LABELS[challenge.concept]}. Choose Next Level, Replay Level, or Student Progress.`,
        { dedupeWindowMs: 1500 }
      );
    }
  };

  const renderResultModal = () => {
    if (showCompletionModal) {
      return (
        <ChallengeResultModal
          mode="COMPLETION"
          levelId={levelId}
          levelTitle={challenge.title}
          conceptLabel={CONCEPT_LABELS[challenge.concept]}
          reducedMotion={reducedMotion}
          ambientGlow={ambientGlow}
          nonEssentialMotion={nonEssentialMotion}
          nextLevelId={nextLevelId}
          canProceedNextLevel={canProceedNextLevel}
          onNextLevel={() => {
            if (nextLevelId && canProceedNextLevel) {
              voiceReader.stop();
              onNextMission(nextLevelId);
            }
          }}
          onReplayLevel={() => {
            voiceReader.stop();
            resetChallengeAttemptState();
          }}
          onStudentProgress={() => {
            voiceReader.stop();
            if (onOpenProgress) {
              onOpenProgress();
            } else {
              onBackToMaze();
            }
          }}
        />
      );
    }

    if (showFailureModal) {
      return (
        <ChallengeResultModal
          mode="FAILURE"
          levelId={levelId}
          levelTitle={challenge.title}
          conceptLabel={CONCEPT_LABELS[challenge.concept]}
          reducedMotion={reducedMotion}
          ambientGlow={ambientGlow}
          nonEssentialMotion={nonEssentialMotion}
          onRetryLevel={() => {
            voiceReader.stop();
            resetChallengeAttemptState();
          }}
          onMissionSummary={() => {
            voiceReader.stop();
            resetChallengeAttemptState();
            if (onOpenMissionSummary) {
              onOpenMissionSummary(levelId);
            } else {
              onBackToMaze();
            }
          }}
          onStudentProgress={() => {
            voiceReader.stop();
            if (onOpenProgress) {
              onOpenProgress();
            } else {
              onBackToMaze();
            }
          }}
        />
      );
    }

    return null;
  };

  if (is3DMode) {
    return (
      <div className="relative">
        <Challenge3DAdventure
          levelId={levelId}
          challenge={challenge}
          worldMeta={worldMeta}
          levelMeta={levelMeta}
          studentState={studentState}
          reducedMotion={reducedMotion}
          screenReaderSupport={screenReaderSupport}
          simplifiedInstructions={simplifiedInstructions}
          stepByStepMode={stepByStepMode}
          repeatableExplanations={repeatableExplanations}
          ambientGlow={ambientGlow}
          nonEssentialMotion={nonEssentialMotion}
          loadingHint={loadingHint}
          usedHintsCount={usedHintLevels.length}
          attemptResetEpoch={attemptResetEpoch}
          onSuccess={handleOpenCompletion}
          onAttemptRecorded={(isCorrect, submitted, errCat) => {
            if (isCorrect) {
              hasSolvedCurrentRef.current = true;
              setShow3DTutor(false);
              onAttemptRecorded(challenge, true, submitted, errCat);
              return;
            }

            const allThreeUsed = usedHintLevelsRef.current.length >= 3;
            onAttemptRecorded(challenge, false, submitted, errCat);

            if (
              allThreeUsed &&
              !hasSolvedCurrentRef.current &&
              !hasTriggeredFailureRef.current
            ) {
              hasTriggeredFailureRef.current = true;
              setShow3DTutor(false);
              setShowFailureModal(true);
              if (screenReaderSupport) {
                voiceReader.announce(
                  `fail:3d:${levelId}:${attemptResetEpoch}`,
                  'Mission not completed after using all three hints. Choose Retry Level, Mission Summary, or Student Progress.',
                  { dedupeWindowMs: 1500 }
                );
              }
            }
          }}
          onRequestHint={(currentCode) => {
            const trimmedCode = currentCode?.trim() ?? '';
            setTutor3DSubmittedCode(trimmedCode);
            setShow3DTutor(true);
            if (inFlightHintRef.current) return;
            const nextTier: 1 | 2 | 3 = !usedHintLevelsRef.current.includes(1)
              ? 1
              : !usedHintLevelsRef.current.includes(2)
              ? 2
              : 3;
            if (!hasPlayedHintSfxRef.current) {
              hasPlayedHintSfxRef.current = true;
              soundEngine.play('gentleHint', {
                category: 'hint',
                text: 'Byte is preparing a hint.',
              });
            } else {
              soundEngine.play('click');
              soundEngine.emitCaption('hint', 'Byte is preparing a hint.');
            }
            void requestTutorHint(nextTier, {
              submittedForAnalysis: trimmedCode || undefined,
            });
          }}
          onBackToMaze={onBackToMaze}
          onSwitchToClassic={
            screenReaderSupport
              ? () => {
                  setShow3DTutor(false);
                  setIs3DMode(false);
                }
              : undefined
          }
        />

        {show3DTutor && (
          <aside
            aria-label="Byte AI Tutor Panel"
            className="fixed inset-3 sm:inset-auto sm:right-4 sm:top-6 sm:bottom-6 z-50 flex sm:w-[min(460px,calc(100vw-2rem))] flex-col overflow-y-auto rounded-2xl border border-[#0076AD]/60 bg-[#171A20]/98 p-4 shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
          >
            <div className="mb-3 flex items-center justify-between border-b border-[#C5C8CE]/15 pb-3">
              <span className="font-display text-xs font-bold tracking-wider text-[#38BDF8] uppercase">
                Byte AI Tutor
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setShow3DTutor(false);
                }}
                aria-label="Close Byte AI Tutor"
                className="inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/25 bg-[#1D2129] px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>

            <ByteTutorPanel
              reducedMotion={reducedMotion}
              simplifiedInstructions={simplifiedInstructions}
              stepByStepMode={stepByStepMode}
              repeatableExplanations={repeatableExplanations}
              ambientGlow={ambientGlow}
              nonEssentialMotion={nonEssentialMotion}
              usedHintLevels={usedHintLevels}
              challenge={challenge}
              submittedAnswer={tutor3DSubmittedCode}
              hintLevel={hintLevel}
              loadingHint={loadingHint}
              connectionState={connectionState}
              tutorResponse={tutorResponse}
              tutorNotice={tutorNotice}
              misconception={misconception}
              studentQuota={studentQuota}
              dailyLimitReached={dailyLimitReached}
              isSolved={feedback?.isCorrect === true || hasSolvedCurrentRef.current}
              onReviewConcept={
                onReviewConcepts
                  ? () => {
                      setShow3DTutor(false);
                      onReviewConcepts(levelMeta.worldId);
                    }
                  : undefined
              }
              onRequestHint={(lvl) => {
                if (inFlightHintRef.current) return;
                if (!hasPlayedHintSfxRef.current) {
                  hasPlayedHintSfxRef.current = true;
                  soundEngine.play('gentleHint', {
                    category: 'hint',
                    text: 'Byte gave you a hint.',
                  });
                } else {
                  soundEngine.play('click');
                  soundEngine.emitCaption('hint', 'Byte gave you a hint.');
                }
                void requestTutorHint(lvl, {
                  submittedForAnalysis: tutor3DSubmittedCode || undefined,
                });
              }}
              onRetryAiTutor={() => {
                if (inFlightHintRef.current) return;
                void requestTutorHint(hintLevel, {
                  submittedForAnalysis: tutor3DSubmittedCode || undefined,
                  forceRefresh: true,
                });
              }}
            />
          </aside>
        )}

        {renderResultModal()}
      </div>
    );
  }

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-center px-6 py-8 sm:px-10 focus:outline-none"
    >
      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              clearCelebrationTimer();
              if (!feedback?.isCorrect) {
                resetEmotion();
              }
              onBackToMaze();
            }}
            onMouseEnter={() => soundEngine.play('hover')}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-4 py-2 text-sm font-medium text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
            <span>Back to Coding Maze</span>
          </button>

          {onReviewConcepts && (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                clearCelebrationTimer();
                onReviewConcepts(levelMeta.worldId);
              }}
              onMouseEnter={() => soundEngine.play('hover')}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#0076AD]/45 bg-[#0076AD]/15 px-4 py-2 text-sm font-medium text-[#E1E4E8] transition-colors hover:border-[#0076AD] hover:bg-[#0076AD]/25 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              <span>Review Concepts</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setIs3DMode(true);
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#0076AD]/60 bg-[#0076AD]/25 px-4 py-2 text-sm font-bold text-[#38BDF8] hover:bg-[#0076AD]/35 cursor-pointer whitespace-nowrap"
          >
            <span>✨ 3D Adventure Mode</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#C5C8CE]">
          <span className="font-display font-bold tracking-wider text-[#0076AD]">
            {worldMeta.code} · LEVEL {levelId}
          </span>
          <span aria-hidden="true">·</span>
          <span>{DIFFICULTY_LABELS[challenge.difficulty]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-[#FFFFFF]">
            Mastery {studentState.conceptMastery[challenge.concept]}%
          </span>
          {learningPace !== 'standard' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#0076AD]/40 bg-[#0076AD]/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#7DD3FC]">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>Learning Pace: {getLearningPaceLabel(learningPace)}</span>
              </span>
            </>
          )}
        </div>
      </div>

      {/* Two-Zone Interactive Challenge + Byte AI Tutor Split */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left Zone: Interactive Challenge */}
        <section
          aria-labelledby={`challenge-title-${challenge.id}`}
          className="cb-focus-calm rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 sm:p-8 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C5C8CE]">
            <span className="font-semibold text-[#0076AD]">
              {CONCEPT_LABELS[challenge.concept]}
            </span>
            <span>
              {simplifiedInstructions
                ? SIMPLIFIED_QUESTION_TYPE_LABELS[challenge.questionTypeLabel] ??
                  challenge.questionTypeLabel
                : challenge.questionTypeLabel}
            </span>
          </div>

          <h1
            id={`challenge-title-${challenge.id}`}
            className="mt-2 font-display text-2xl font-bold text-[#FFFFFF] sm:text-3xl"
            style={{ textWrap: 'balance' }}
          >
            {challenge.title}
          </h1>

          {stepByStepMode && (
            <nav
              aria-label="Step-by-step challenge guide"
              className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#0076AD]/30 bg-[#171A20]/85 p-2"
            >
              {CHALLENGE_STEP_LABELS.map((stepLabel, idx) => {
                const active = challengeStep === idx;
                return (
                  <button
                    key={stepLabel}
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => {
                      soundEngine.play('click');
                      setChallengeStep(idx as 0 | 1 | 2);
                    }}
                    className={`min-h-9 flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0076AD] text-[#FFFFFF]'
                        : 'text-[#C5C8CE] hover:bg-[#1D2129] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {stepLabel}
                  </button>
                );
              })}
            </nav>
          )}

          {(!stepByStepMode || challengeStep === 0) ? (
            <div>
              {(simplifiedInstructions ? challenge.simplifiedScenario ?? challenge.scenario : challenge.scenario) && (
                <p className="mt-3 text-xs leading-relaxed text-[#7DD3FC]">
                  {simplifiedInstructions
                    ? challenge.simplifiedScenario ?? challenge.scenario
                    : challenge.scenario}
                </p>
              )}
              <p
                id={`challenge-prompt-${challenge.id}`}
                className="mt-2 text-sm leading-relaxed text-[#C5C8CE] sm:text-base"
              >
                {simplifiedInstructions
                  ? challenge.simplifiedPrompt ?? challenge.prompt
                  : challenge.prompt}
              </p>
              {simplifiedInstructions && (
                <p className="mt-1.5 text-xs font-medium text-[#7DD3FC]">
                  {challenge.interactionType === 'choice'
                    ? 'Step 1: Read the code. Step 2: Pick one option. Step 3: Click Submit Answer.'
                    : 'Step 1: Read the code. Step 2: Type your answer in the box. Step 3: Press Enter or click Submit Answer.'}
                </p>
              )}
            </div>
          ) : (
            <p id={`challenge-prompt-${challenge.id}`} className="sr-only">
              {simplifiedInstructions
                ? challenge.simplifiedPrompt ?? challenge.prompt
                : challenge.prompt}
            </p>
          )}

          {/* Code Block with Line Numbers & Keyboard Scroll Accessibility */}
          {(!stepByStepMode || challengeStep === 1 || challengeStep === 2) && (
            <div className="mt-5">
              <AccessibleCodeBlock
                code={challenge.codeSnippet}
                title={challenge.title}
                showLineNumbers
                syntaxHighlight={false}
                reducedMotion={reducedMotion}
              />
            </div>
          )}

          {/* Interactive Input Zone */}
          {(!stepByStepMode || challengeStep === 2) && (
            <>
              {challenge.interactionType === 'choice' && challenge.options ? (
                <div
                  role="radiogroup"
                  aria-labelledby={`challenge-title-${challenge.id}`}
                  aria-describedby={`challenge-prompt-${challenge.id}`}
                  className="mt-6 flex flex-col gap-3"
                >
                  {challenge.options.map((opt, idx) => {
                    const selected = selectedChoice === opt.id;
                    const isRovingFocusable = selected || (!selectedChoice && idx === 0);
                    const letter = String.fromCharCode(65 + idx);
                    const optionText = simplifiedInstructions
                      ? opt.simplifiedLabel ?? opt.label
                      : opt.label;
                    return (
                      <button
                        key={opt.id}
                        id={`challenge-opt-${opt.id}`}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Option ${letter}: ${optionText}`}
                        tabIndex={isRovingFocusable ? 0 : -1}
                        disabled={feedback?.isCorrect === true}
                        onKeyDown={(e) => {
                          if (!challenge.options) return;
                          let nextIdx = -1;
                          if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                            e.preventDefault();
                            nextIdx = (idx + 1) % challenge.options.length;
                          } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                            e.preventDefault();
                            nextIdx = (idx - 1 + challenge.options.length) % challenge.options.length;
                          } else if (e.key === 'Home') {
                            e.preventDefault();
                            nextIdx = 0;
                          } else if (e.key === 'End') {
                            e.preventDefault();
                            nextIdx = challenge.options.length - 1;
                          } else if (e.key === ' ') {
                            e.preventDefault();
                            soundEngine.play('click');
                            setSelectedChoice(opt.id);
                            return;
                          }
                          if (nextIdx >= 0) {
                            const target = challenge.options[nextIdx];
                            setSelectedChoice(target.id);
                            soundEngine.play('click');
                            document.getElementById(`challenge-opt-${target.id}`)?.focus();
                          }
                        }}
                        onClick={() => {
                          soundEngine.play('click');
                          setSelectedChoice(opt.id);
                        }}
                        onMouseEnter={() => soundEngine.play('hover')}
                        className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${
                          selected
                            ? 'border-[#0076AD] bg-[#0076AD]/18 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/18 bg-[#171A20]/90 text-[#C5C8CE] hover:border-[#0076AD]/60 hover:text-[#FFFFFF]'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                              selected
                                ? 'bg-[#0076AD] text-[#FFFFFF]'
                                : 'bg-[#1D2129] text-[#C5C8CE]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span>{optionText}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-6">
                  <label
                    htmlFor="challenge-code-input"
                    className="block text-xs font-semibold tracking-wider text-[#C5C8CE]"
                  >
                    {simplifiedInstructions ? 'Type Your Answer Here' : 'Your Answer'}
                  </label>
                  <input
                    id="challenge-code-input"
                    type="text"
                    aria-describedby={`challenge-prompt-${challenge.id}`}
                    value={codeInput}
                    disabled={feedback?.isCorrect === true}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && currentAnswer && !feedback?.isCorrect) {
                        void handleSubmit();
                      }
                    }}
                    placeholder="Type your answer here..."
                    className="mt-2 w-full rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-3.5 font-mono text-base text-[#FFFFFF] placeholder:text-[#C5C8CE]/45 focus:border-[#0076AD]"
                  />
                </div>
              )}

              {/* Persistent Live Region + Visual Feedback Banner */}
              <div
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
              >
                {feedback
                  ? feedback.isCorrect
                    ? feedback.message
                    : `Attempt ${attemptCount}: ${feedback.message}`
                  : ''}
              </div>

              {feedback && (
                <div
                  className={`mt-5 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    feedback.isCorrect
                      ? 'border-[#0076AD] bg-[#0076AD]/18 text-[#FFFFFF]'
                      : 'border-[#C5C8CE]/30 bg-[#171A20] text-[#C5C8CE]'
                  }`}
                >
                  {feedback.isCorrect ? (
                    <CheckCircle2
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#0076AD]"
                      aria-hidden="true"
                    />
                  ) : (
                    <XCircle
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#C5C8CE]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}
            </>
          )}

          {/* Action Row */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[#C5C8CE]/12 pt-5">
            {stepByStepMode && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={challengeStep === 0}
                  onClick={() => {
                    soundEngine.play('click');
                    setChallengeStep((s) => Math.max(0, s - 1) as 0 | 1 | 2);
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-4 py-2 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Previous Step</span>
                </button>
                {challengeStep < 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      setChallengeStep((s) => Math.min(2, s + 1) as 0 | 1 | 2);
                    }}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0076AD] px-5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#0088C7] cursor-pointer"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {(!stepByStepMode || challengeStep === 2) && (
              !feedback?.isCorrect ? (
                <button
                  type="button"
                  disabled={!currentAnswer || loadingHint}
                  onClick={() => void handleSubmit()}
                  onMouseEnter={() => soundEngine.play('hover')}
                  className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[#0076AD] px-7 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.35)] transition-colors hover:bg-[#0088C7] disabled:opacity-45 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Submit Answer</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  {nextLevelId && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('start');
                        onNextMission(nextLevelId);
                      }}
                      className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[#0076AD] px-6 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.35)] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap"
                    >
                      <span>Next Mission (Level {nextLevelId})</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      onBackToMaze();
                    }}
                    className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-5 py-3 text-sm font-semibold text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
                  >
                    <span>Return to Maze</span>
                  </button>
                </div>
              )
            )}
          </div>
        </section>

        {/* Right Zone: Byte AI Tutor + Misconception Detection */}
        <div className="lg:col-span-5">
          <ByteTutorPanel
            reducedMotion={reducedMotion}
            simplifiedInstructions={simplifiedInstructions}
            stepByStepMode={stepByStepMode}
            repeatableExplanations={repeatableExplanations}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
            usedHintLevels={usedHintLevels}
            challenge={challenge}
            submittedAnswer={currentAnswer}
            hintLevel={hintLevel}
            loadingHint={loadingHint}
            connectionState={connectionState}
            tutorResponse={tutorResponse}
            tutorNotice={tutorNotice}
            misconception={misconception}
            studentQuota={studentQuota}
            dailyLimitReached={dailyLimitReached}
            isSolved={feedback?.isCorrect === true}
            onReviewConcept={
              onReviewConcepts
                ? () => onReviewConcepts(levelMeta.worldId)
                : undefined
            }
            onRequestHint={(lvl) => {
              if (inFlightHintRef.current) return;
              if (!hasPlayedHintSfxRef.current) {
                hasPlayedHintSfxRef.current = true;
                soundEngine.play('gentleHint', {
                  category: 'hint',
                  text: 'Byte gave you a hint.',
                });
              } else {
                soundEngine.play('click');
                soundEngine.emitCaption('hint', 'Byte gave you a hint.');
              }
              void requestTutorHint(lvl);
            }}
            onRetryAiTutor={() => {
              if (inFlightHintRef.current) return;
              void requestTutorHint(hintLevel, { forceRefresh: true });
            }}
          />
        </div>
      </div>

      {renderResultModal()}
    </motion.main>
  );
}
