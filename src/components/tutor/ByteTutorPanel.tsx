import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  BrainCircuit,
  ChevronLeft,
  ChevronRight,
  Code2,
  Lightbulb,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { AccessibleCodeBlock } from '../common/AccessibleCodeBlock';
import { useByteEmotion } from '../../context/ByteEmotionContext';
import {
  generateStyledExplanation,
  type ExplanationStyle,
} from '../../engine/localTutorFallback';
import type { AdaptiveChallenge, MisconceptionReport } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';

export type TutorConnectionState =
  | 'ONLINE'
  | 'AI_TEMPORARILY_UNAVAILABLE'
  | 'OFFLINE';

export interface StudentQuotaStatus {
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  limitReached: boolean;
  resetAtUtc: string;
}

export interface TutorResponseState {
  whyIncorrect: string;
  hint: string;
  encouragement: string;
  hintLevel: 1 | 2 | 3;
  source: 'gemini' | 'local-fallback';
  model?: string;
  durationMs?: number;
  cached?: boolean;
  streaming?: boolean;
}

interface ByteTutorPanelProps {
  reducedMotion: boolean;
  hintLevel: 1 | 2 | 3;
  loadingHint: boolean;
  connectionState: TutorConnectionState;
  tutorResponse: TutorResponseState | null;
  tutorNotice: string | null;
  misconception: MisconceptionReport | null;
  studentQuota?: StudentQuotaStatus | null;
  dailyLimitReached?: boolean;
  isSolved: boolean;
  simplifiedInstructions?: boolean;
  challenge?: AdaptiveChallenge;
  submittedAnswer?: string;
  stepByStepMode?: boolean;
  repeatableExplanations?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  usedHintLevels?: Array<1 | 2 | 3>;
  onRequestHint: (level: 1 | 2 | 3) => void;
  onRetryAiTutor?: () => void;
  onReviewConcept?: () => void;
}

const HINT_TIER_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Hint 1 · Clue',
  2: 'Hint 2 · Concept',
  3: 'Hint 3 · Guided',
};

const HINT_TIER_DESCRIPTIONS: Record<1 | 2 | 3, string> = {
  1: 'Gentle clue without spoiling the answer',
  2: 'Explains the core programming rule',
  3: 'Step-by-step guided trace',
};

const EXPLANATION_STYLE_OPTIONS: ReadonlyArray<{
  style: ExplanationStyle;
  label: string;
}> = [
  { style: 'simple', label: 'Simple Explanation' },
  { style: 'practical', label: 'Practical Example' },
  { style: 'code', label: 'Code Example' },
  { style: 'stepByStep', label: 'Step-by-Step' },
];

export function ByteTutorPanel({
  reducedMotion,
  hintLevel,
  loadingHint,
  connectionState,
  tutorResponse,
  tutorNotice,
  misconception,
  studentQuota,
  dailyLimitReached = false,
  isSolved,
  simplifiedInstructions = false,
  challenge,
  submittedAnswer,
  stepByStepMode = false,
  repeatableExplanations = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  usedHintLevels = [],
  onRequestHint,
  onRetryAiTutor,
  onReviewConcept,
}: ByteTutorPanelProps) {
  const { message: emotionMessage } = useByteEmotion();
  const [srAnnouncement, setSrAnnouncement] = useState<string>('');
  const lastAnnouncementKeyRef = useRef<string>('');
  const [selectedStyle, setSelectedStyle] = useState<ExplanationStyle | null>(
    null
  );
  const [tutorSubStep, setTutorSubStep] = useState(0);
  const [repeatCount, setRepeatCount] = useState(0);

  const isFallbackResponse = tutorResponse?.source === 'local-fallback';

  // Reset local style/sub-step cleanly when moving to another challenge
  useEffect(() => {
    setSelectedStyle(null);
    setTutorSubStep(0);
    setRepeatCount(0);
  }, [challenge?.id]);

  // Reset hint sub-step when a fresh tutor response arrives
  useEffect(() => {
    setTutorSubStep(0);
  }, [tutorResponse?.hintLevel, tutorResponse?.hint, tutorResponse?.whyIncorrect]);

  const styledExplanation = useMemo(() => {
    if (!challenge || !selectedStyle) return null;
    return generateStyledExplanation({
      challenge,
      style: selectedStyle,
      submittedAnswer,
      detectedMisconception: misconception?.predictedClass,
      simplifiedInstructions,
    });
  }, [
    challenge,
    selectedStyle,
    submittedAnswer,
    misconception?.predictedClass,
    simplifiedInstructions,
  ]);

  const hintSubSteps = useMemo(() => {
    if (!tutorResponse) return [];
    const items: Array<{ label: string; text: string }> = [];
    if (tutorResponse.whyIncorrect) {
      items.push({
        label: simplifiedInstructions ? 'Step 1 · What Happened' : 'Step 1 · Why It Diverged',
        text: tutorResponse.whyIncorrect,
      });
    }
    if (tutorResponse.hint) {
      items.push({
        label: simplifiedInstructions ? "Step 2 · Byte's Tip" : "Step 2 · Byte's Guidance",
        text: tutorResponse.hint,
      });
    }
    if (tutorResponse.encouragement) {
      items.push({
        label: 'Step 3 · Keep Going',
        text: tutorResponse.encouragement,
      });
    }
    return items;
  }, [tutorResponse, simplifiedInstructions]);

  // Announce thinking state and completed hints politely without repeating unchanged text or interrupting streaming tokens
  useEffect(() => {
    if (loadingHint && !tutorResponse?.streaming) {
      const thinkingText = simplifiedInstructions
        ? 'Byte is checking your code.'
        : 'Byte is thinking and reviewing your code.';
      if (lastAnnouncementKeyRef.current !== `thinking:${hintLevel}`) {
        lastAnnouncementKeyRef.current = `thinking:${hintLevel}`;
        setSrAnnouncement(thinkingText);
      }
      return;
    }

    if (tutorResponse && !tutorResponse.streaming) {
      const responseSignature = [
        challenge?.id ?? 'none',
        tutorResponse.hintLevel,
        tutorResponse.source,
        tutorResponse.whyIncorrect,
        tutorResponse.hint,
        tutorResponse.encouragement,
      ].join('|');

      if (lastAnnouncementKeyRef.current !== responseSignature) {
        lastAnnouncementKeyRef.current = responseSignature;
        const parts = [
          `${HINT_TIER_LABELS[tutorResponse.hintLevel]} ready.`,
          tutorResponse.whyIncorrect,
          tutorResponse.hint,
          tutorResponse.encouragement,
        ]
          .map((part) => part?.trim())
          .filter(Boolean);
        setSrAnnouncement(parts.join(' '));
      }
    }
  }, [loadingHint, hintLevel, tutorResponse, simplifiedInstructions, challenge?.id]);

  const announceExplanationText = (prefix: string, bodyText: string) => {
    const clean = `${prefix}: ${bodyText}`.trim();
    setRepeatCount((c) => {
      const next = c + 1;
      lastAnnouncementKeyRef.current = `repeat:${next}`;
      setSrAnnouncement(next > 1 ? `${clean} (Repeated ${next})` : clean);
      return next;
    });
  };

  const handleRepeatExplanation = () => {
    soundEngine.play('click');
    if (styledExplanation) {
      announceExplanationText(
        styledExplanation.title,
        `${styledExplanation.body} ${styledExplanation.takeaway}`
      );
      return;
    }
    if (tutorResponse) {
      const parts = [
        tutorResponse.whyIncorrect,
        tutorResponse.hint,
        tutorResponse.encouragement,
      ]
        .filter(Boolean)
        .join(' ');
      announceExplanationText(HINT_TIER_LABELS[tutorResponse.hintLevel], parts);
      return;
    }
    if (challenge) {
      const styleToUse: ExplanationStyle = 'simple';
      setSelectedStyle(styleToUse);
      const generated = generateStyledExplanation({
        challenge,
        style: styleToUse,
        submittedAnswer,
        detectedMisconception: misconception?.predictedClass,
        simplifiedInstructions,
      });
      announceExplanationText(
        generated.title,
        `${generated.body} ${generated.takeaway}`
      );
    }
  };

  const handleExplainDifferently = () => {
    if (!challenge) return;
    soundEngine.play('click');
    const order: ExplanationStyle[] = ['simple', 'practical', 'code', 'stepByStep'];
    const currentIdx = selectedStyle ? order.indexOf(selectedStyle) : -1;
    const nextStyle = order[(currentIdx + 1) % order.length];
    setSelectedStyle(nextStyle);
    const generated = generateStyledExplanation({
      challenge,
      style: nextStyle,
      submittedAnswer,
      detectedMisconception: misconception?.predictedClass,
      simplifiedInstructions,
    });
    announceExplanationText(generated.title, `${generated.body} ${generated.takeaway}`);
  };

  const handleShowExampleAgain = () => {
    if (!challenge) return;
    soundEngine.play('click');
    setSelectedStyle('code');
    const generated = generateStyledExplanation({
      challenge,
      style: 'code',
      submittedAnswer,
      detectedMisconception: misconception?.predictedClass,
      simplifiedInstructions,
    });
    announceExplanationText('Code example shown', `${generated.body} ${generated.takeaway}`);
  };

  return (
    <aside
      aria-label="Byte AI Programming Tutor"
      className="cb-focus-calm flex flex-col gap-5 rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6"
    >
      {/* Dedicated polite live region for new tutor thinking & completed hint announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {srAnnouncement}
      </div>

      {/* Byte Header */}
      <header className="flex items-center gap-4 border-b border-[#C5C8CE]/12 pb-5">
        <ByteMascot
          size="sm"
          floating={!isSolved && nonEssentialMotion}
          reducedMotion={reducedMotion}
          showHalo={ambientGlow}
          ambientGlow={ambientGlow}
          nonEssentialMotion={nonEssentialMotion}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-xs font-semibold tracking-wider text-[#0076AD]">
              BYTE AI TUTOR
            </p>
            {connectionState === 'OFFLINE' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#C5C8CE]/25 bg-[#171A20] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#C5C8CE]">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                OFFLINE
              </span>
            ) : connectionState === 'AI_TEMPORARILY_UNAVAILABLE' ? (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#0076AD]/40 bg-[#0076AD]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#7DD3FC]">
                LOCAL FALLBACK
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#22C55E]/40 bg-[#22C55E]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#4ADE80]">
                ONLINE
              </span>
            )}
          </div>
          <h2 className="mt-0.5 font-display text-lg font-bold text-[#E1E4E8]">
            {isSolved ? 'Mission Decoded!' : 'Interactive Coding Coach'}
          </h2>
          {emotionMessage && (
            <p className="mt-1 text-xs font-medium text-[#C5C8CE]">
              &ldquo;{emotionMessage}&rdquo;
            </p>
          )}
        </div>
      </header>

      {/* Three-Tier Hint Controls */}
      {!isSolved && (
        <section aria-labelledby="byte-hint-controls-label">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <p
              id="byte-hint-controls-label"
              className="text-xs font-medium text-[#C5C8CE]"
            >
              {simplifiedInstructions
                ? 'Pick a hint level (1 = small clue, 3 = step-by-step):'
                : 'Request progressive help without spoiling the answer:'}
            </p>
            {studentQuota && (
              <span className="font-mono text-[11px] tabular-nums text-[#AEB4BE]">
                AI Hints Today:{' '}
                <span
                  className={
                    studentQuota.remainingToday === 0
                      ? 'font-semibold text-[#FBBF24]'
                      : 'font-semibold text-[#E1E4E8]'
                  }
                >
                  {studentQuota.remainingToday}/{studentQuota.dailyLimit}
                </span>
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label="Three-stage progressive hint controls"
            className="grid grid-cols-3 gap-2"
          >
            {([1, 2, 3] as const).map((lvl) => {
              const active = tutorResponse?.hintLevel === lvl || hintLevel === lvl;
              const isUsed = usedHintLevels.includes(lvl);
              const labelText = HINT_TIER_LABELS[lvl];
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={loadingHint}
                  aria-pressed={active}
                  aria-label={`Request ${labelText}: ${HINT_TIER_DESCRIPTIONS[lvl]}`}
                  onClick={() => {
                    onRequestHint(lvl);
                  }}
                  onMouseEnter={() => !loadingHint && soundEngine.play('hover')}
                  className={`min-h-11 sm:min-h-10 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                    active
                      ? 'border-[#0076AD] bg-[#0076AD]/20 text-[#FFFFFF]'
                      : isUsed
                      ? 'border-[#38BDF8]/40 bg-[#171A20] text-[#7DD3FC] hover:border-[#0076AD]'
                      : 'border-[#C5C8CE]/15 bg-[#171A20] text-[#C5C8CE] hover:border-[#0076AD]/60 hover:text-[#FFFFFF]'
                  }`}
                >
                  {labelText}
                </button>
              );
            })}
          </div>
          {usedHintLevels.length > 0 && (
            <p className="mt-2 font-mono text-[11px] text-[#7DD3FC]">
              Hints used on this attempt: {usedHintLevels.length} / 3
            </p>
          )}
        </section>
      )}

      {/* Immediate Loading Indicator (before first streamed chunk arrives) */}
      {loadingHint && !tutorResponse?.streaming && (
        <div
          aria-busy="true"
          className="flex items-center gap-3 rounded-xl border border-[#0076AD]/30 bg-[#171A20] p-4 text-sm text-[#C5C8CE]"
        >
          <Loader2
            className="h-4 w-4 shrink-0 animate-spin text-[#0076AD]"
            aria-hidden="true"
          />
          <span>
            {simplifiedInstructions
              ? 'Byte is checking your code...'
              : 'Byte is thinking and reviewing your code...'}
          </span>
        </div>
      )}

      {/* Tutor Response (Gemini Live/Completed OR Honest Local Fallback) */}
      {tutorResponse && (!loadingHint || tutorResponse.streaming) && (
        <article
          aria-label={`${HINT_TIER_LABELS[tutorResponse.hintLevel]} response`}
          aria-busy={Boolean(tutorResponse.streaming)}
          className="space-y-3 rounded-xl border border-[#0076AD]/40 bg-[#171A20] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <h3 className="inline-flex items-center gap-1.5 text-[#0076AD]">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{HINT_TIER_LABELS[tutorResponse.hintLevel]}</span>
            </h3>

            {isFallbackResponse ? (
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#AEB4BE]">
                {connectionState === 'OFFLINE'
                  ? 'Offline Local Hint'
                  : 'Local Rule-Based Fallback'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#7DD3FC]">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                {tutorResponse.streaming
                  ? 'Generating hint...'
                  : `${tutorResponse.model ?? 'Gemini AI'}${
                      tutorResponse.cached
                        ? ' · Cached (No quota used)'
                        : typeof tutorResponse.durationMs === 'number'
                        ? ` · ${(tutorResponse.durationMs / 1000).toFixed(1)}s`
                        : ''
                    }`}
              </span>
            )}
          </div>

          {stepByStepMode && !tutorResponse.streaming && hintSubSteps.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#7DD3FC]">
                <span>{hintSubSteps[Math.min(tutorSubStep, hintSubSteps.length - 1)].label}</span>
                <span>
                  {Math.min(tutorSubStep, hintSubSteps.length - 1) + 1} / {hintSubSteps.length}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#E1E4E8]">
                {hintSubSteps[Math.min(tutorSubStep, hintSubSteps.length - 1)].text}
              </p>
              {hintSubSteps.length > 1 && (
                <div className="flex items-center justify-between gap-2 border-t border-[#C5C8CE]/10 pt-2.5">
                  <button
                    type="button"
                    disabled={tutorSubStep === 0}
                    onClick={() => {
                      soundEngine.play('click');
                      const nextIdx = Math.max(0, tutorSubStep - 1);
                      setTutorSubStep(nextIdx);
                      const nextStep = hintSubSteps[nextIdx];
                      if (nextStep) {
                        const msg = `${nextStep.label} (${nextIdx + 1} of ${hintSubSteps.length}): ${nextStep.text}`;
                        lastAnnouncementKeyRef.current = `substep:${nextIdx}:${msg}`;
                        setSrAnnouncement(msg);
                      }
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-3 py-1.5 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Previous Step</span>
                  </button>
                  <button
                    type="button"
                    disabled={tutorSubStep >= hintSubSteps.length - 1}
                    onClick={() => {
                      soundEngine.play('click');
                      const nextIdx = Math.min(hintSubSteps.length - 1, tutorSubStep + 1);
                      setTutorSubStep(nextIdx);
                      const nextStep = hintSubSteps[nextIdx];
                      if (nextStep) {
                        const msg = `${nextStep.label} (${nextIdx + 1} of ${hintSubSteps.length}): ${nextStep.text}`;
                        lastAnnouncementKeyRef.current = `substep:${nextIdx}:${msg}`;
                        setSrAnnouncement(msg);
                      }
                    }}
                    className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#0076AD]/50 bg-[#0076AD]/20 px-3 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0076AD]/30 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>Next Step</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              {tutorResponse.whyIncorrect && (
                <div>
                  <h4 className="text-[11px] font-semibold tracking-wider text-[#AEB4BE]">
                    {simplifiedInstructions ? 'What Happened' : 'Why It Diverged'}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-[#E1E4E8]">
                    {tutorResponse.whyIncorrect}
                  </p>
                </div>
              )}

              {tutorResponse.hint && (
                <div>
                  <h4 className="text-[11px] font-semibold tracking-wider text-[#0076AD]">
                    {simplifiedInstructions ? "Byte's Tip" : "Byte's Guidance"}
                  </h4>
                  <p className="mt-1 text-sm leading-relaxed text-[#C5C8CE]">
                    {tutorResponse.hint}
                  </p>
                </div>
              )}

              {tutorResponse.encouragement && (
                <p className="border-t border-[#C5C8CE]/10 pt-2.5 text-xs italic text-[#AEB4BE]">
                  &ldquo;{tutorResponse.encouragement}&rdquo;
                </p>
              )}
            </>
          )}
        </article>
      )}

      {/* Zero-Quota Local Explanation Styles & Repeatable Learning Controls */}
      {challenge && !isSolved && (
        <section
          aria-label="Explanation style and review controls"
          className="space-y-3 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/85 p-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#7DD3FC]">
              <Code2 className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
              <span>Explanation Style (Local · No Quota)</span>
            </span>
            {repeatCount > 0 && (
              <span className="font-mono text-[10px] text-[#AEB4BE]">
                Reviewed {repeatCount}x · No penalty
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Choose explanation style"
            className="grid grid-cols-2 gap-1.5"
          >
            {EXPLANATION_STYLE_OPTIONS.map((opt) => {
              const isSelected = selectedStyle === opt.style;
              return (
                <button
                  key={opt.style}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    soundEngine.play('click');
                    const nextSelected = selectedStyle === opt.style ? null : opt.style;
                    setSelectedStyle(nextSelected);
                    if (nextSelected && challenge) {
                      const generated = generateStyledExplanation({
                        challenge,
                        style: nextSelected,
                        submittedAnswer,
                        detectedMisconception: misconception?.predictedClass,
                        simplifiedInstructions,
                      });
                      const msg = `${generated.title}: ${generated.body} ${generated.takeaway}`;
                      lastAnnouncementKeyRef.current = `style:${nextSelected}:${challenge.id}`;
                      setSrAnnouncement(msg);
                    } else {
                      lastAnnouncementKeyRef.current = `style:closed:${opt.style}`;
                      setSrAnnouncement(`${opt.label} closed.`);
                    }
                  }}
                  className={`min-h-9 rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0076AD] bg-[#0076AD]/22 text-[#FFFFFF]'
                      : 'border-[#C5C8CE]/15 bg-[#1D2129] text-[#C5C8CE] hover:border-[#0076AD]/60 hover:text-[#FFFFFF]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {styledExplanation && (
            <div className="space-y-2.5 rounded-xl border border-[#0076AD]/35 bg-[#1D2129]/85 p-3.5">
              <p className="text-xs font-bold text-[#FFFFFF]">
                {styledExplanation.title}
              </p>
              <p className="text-xs leading-relaxed text-[#E1E4E8]">
                {styledExplanation.body}
              </p>
              {styledExplanation.codeExample && (
                <div className="space-y-1.5">
                  {styledExplanation.codeCaption && (
                    <p className="font-mono text-[11px] text-[#7DD3FC]">
                      {styledExplanation.codeCaption}
                    </p>
                  )}
                  <AccessibleCodeBlock
                    code={styledExplanation.codeExample}
                    title="Worked Example"
                    syntaxHighlight
                    showLineNumbers
                    compact
                    reducedMotion={reducedMotion}
                  />
                </div>
              )}
              <p className="border-t border-[#C5C8CE]/12 pt-2 text-[11px] font-medium text-[#7DD3FC]">
                Remember: {styledExplanation.takeaway}
              </p>
            </div>
          )}

          {repeatableExplanations && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleRepeatExplanation}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-2.5 py-1.5 text-xs font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Repeat Explanation</span>
              </button>

              <button
                type="button"
                onClick={handleExplainDifferently}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-2.5 py-1.5 text-xs font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Explain It Differently</span>
              </button>

              <button
                type="button"
                onClick={handleShowExampleAgain}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-2.5 py-1.5 text-xs font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer"
              >
                <Code2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                <span>Show Example Again</span>
              </button>

              {onReviewConcept && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onReviewConcept();
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#0076AD]/40 bg-[#0076AD]/15 px-2.5 py-1.5 text-xs font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0076AD]/25 cursor-pointer"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Review This Concept</span>
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Calm, Accessible Availability / Error Notice (distinguishes AI busy vs true Offline) */}
      {!loadingHint && tutorNotice && (
        <div
          role="alert"
          aria-live="polite"
          aria-atomic="true"
          className="flex items-start justify-between gap-3 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 p-3.5 text-xs leading-relaxed text-[#C5C8CE]"
        >
          <div className="flex items-start gap-2.5">
            {connectionState === 'OFFLINE' ? (
              <WifiOff
                className="mt-0.5 h-4 w-4 shrink-0 text-[#AEB4BE]"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0076AD]"
                aria-hidden="true"
              />
            )}
            <div>
              <p className="font-semibold text-[#E1E4E8]">
                {connectionState === 'OFFLINE'
                  ? simplifiedInstructions
                    ? 'Offline Mode — Using Local Tips'
                    : 'Offline Mode — Backend Unreachable'
                  : dailyLimitReached
                  ? simplifiedInstructions
                    ? 'Daily AI Hint Limit Used (Local Tips Active)'
                    : 'Daily AI Hint Limit Reached (Game Remains Online)'
                  : simplifiedInstructions
                  ? 'AI Tutor Busy — Local Tips Active'
                  : 'AI Tutor Temporarily Busy (Game Remains Online)'}
              </p>
              <p className="mt-0.5 text-[#AEB4BE]">{tutorNotice}</p>
            </div>
          </div>

          {onRetryAiTutor && !dailyLimitReached && (
            <button
              type="button"
              aria-label="Retry AI Tutor connection"
              onClick={() => {
                soundEngine.play('click');
                onRetryAiTutor();
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0076AD]/45 bg-[#1D2129] px-2.5 py-1.5 text-[11px] font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
              <span>Retry AI</span>
            </button>
          )}
        </div>
      )}

      {/* Empty Initial Prompt */}
      {!loadingHint && !tutorResponse && !tutorNotice && !isSolved && (
        <div className="rounded-xl border border-[#C5C8CE]/12 bg-[#171A20]/80 p-4 text-sm leading-relaxed text-[#C5C8CE]">
          {simplifiedInstructions ? (
            <>
              Submit your answer, or click{' '}
              <span className="font-semibold text-[#E1E4E8]">Hint 1 · Clue</span>{' '}
              above for help.
            </>
          ) : (
            <>
              Try submitting an answer, or click{' '}
              <span className="font-semibold text-[#E1E4E8]">Hint 1 · Clue</span>{' '}
              above whenever you want a nudge.
            </>
          )}
        </div>
      )}

      {/* ML Misconception Detection Card */}
      {misconception && (
        <section
          aria-label="Misconception analysis"
          className="rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-[#0076AD]">
              <BrainCircuit className="h-4 w-4" aria-hidden="true" />
              <span>
                {simplifiedInstructions
                  ? 'COMMON MISTAKE CHECK'
                  : 'MISCONCEPTION ANALYSIS'}
              </span>
            </h3>
            <span className="font-mono text-xs tabular-nums text-[#C5C8CE]">
              {Math.round(misconception.confidence * 100)}% signal
            </span>
          </div>

          <p className="mt-2 font-display text-base font-bold text-[#E1E4E8]">
            {misconception.predictedClass}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#C5C8CE]">
            {misconception.patternSummary}
          </p>
          <p className="mt-2 text-xs font-medium text-[#E1E4E8]">
            {misconception.recommendedAction}
          </p>
          <p className="mt-2.5 border-t border-[#C5C8CE]/10 pt-2 text-[11px] text-[#858D99]">
            {misconception.modelStatus}
          </p>
        </section>
      )}
    </aside>
  );
}
