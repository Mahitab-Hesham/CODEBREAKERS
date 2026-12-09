import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  CheckCircle2,
  Clock,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { AccessibleCodeBlock } from '../common/AccessibleCodeBlock';
import { getLearningPaceLabel } from '../../engine/accessibilityPreferences';
import { PLACEMENT_QUESTIONS } from '../../data/placementQuestions';
import {
  getPlacementProgressDisplay,
  PLACEMENT_MAX_QUESTIONS,
  PLACEMENT_MIN_QUESTIONS,
  selectNextPlacementQuestion,
  shouldStopPlacementEarly,
} from '../../engine/placementAdaptive';
import { CONCEPT_LABELS } from '../../data/worldsAndChallenges';
import { soundEngine } from '../../audio/soundEngine';
import type {
  LearningPace,
  PlacementAnswerRecord,
  PlacementQuestion,
  UserProfile,
} from '../../types/game';

interface PlacementAssessmentScreenProps {
  reducedMotion: boolean;
  userProfile?: UserProfile | null;
  simplifiedInstructions?: boolean;
  stepByStepMode?: boolean;
  repeatableExplanations?: boolean;
  learningPace?: LearningPace;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onComplete: (answers: PlacementAnswerRecord[]) => void;
  onBack: () => void;
}

const QUESTION_TYPE_LABELS: Record<string, string> = {
  'predict-output': 'Predict the Output',
  'identify-error': 'Identify the Error',
  'multiple-choice': 'Concept Check',
  'logic-problem': 'Logical Problem',
};

const SIMPLIFIED_QUESTION_TYPE_LABELS: Record<string, string> = {
  'predict-output': 'What Prints?',
  'identify-error': 'Find the Mistake',
  'multiple-choice': 'Quick Check',
  'logic-problem': 'Logic Puzzle',
};

function buildAnswerRecord(
  q: PlacementQuestion,
  chosenId: string
): PlacementAnswerRecord {
  const chosenOpt = q.options.find((o) => o.id === chosenId);
  const isCorrect = chosenId === q.correctOptionId;
  return {
    questionId: q.id,
    concept: q.concept,
    difficulty: q.difficulty ?? 'beginner',
    isTracingError: Boolean(q.isDedicatedTracingErrorQuestion),
    selectedOptionId: chosenId,
    isCorrect,
    errorCategory: isCorrect ? undefined : chosenOpt?.errorCategory,
  };
}

export function PlacementAssessmentScreen({
  reducedMotion,
  userProfile = null,
  simplifiedInstructions = false,
  stepByStepMode = false,
  repeatableExplanations = true,
  learningPace = 'standard',
  ambientGlow = true,
  nonEssentialMotion = true,
  onComplete,
  onBack,
}: PlacementAssessmentScreenProps) {
  const firstQuestion = useMemo(
    () =>
      selectNextPlacementQuestion({
        bank: PLACEMENT_QUESTIONS,
        answeredRecords: [],
        userProfile,
      }) ?? PLACEMENT_QUESTIONS[0],
    [userProfile]
  );

  const [questionOrder, setQuestionOrder] = useState<string[]>([
    firstQuestion.id,
  ]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [questionStep, setQuestionStep] = useState<0 | 1>(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [navAnnouncementCount, setNavAnnouncementCount] = useState(0);
  const [transitionNote, setTransitionNote] = useState<string | null>(null);
  const [selectedByQuestion, setSelectedByQuestion] = useState<
    Record<string, string>
  >({});

  const questionById = useMemo(
    () => new Map(PLACEMENT_QUESTIONS.map((q) => [q.id, q])),
    []
  );

  const currentQuestionId = questionOrder[currentIndex] ?? firstQuestion.id;
  const question = questionById.get(currentQuestionId) ?? firstQuestion;
  const selectedOptionId = selectedByQuestion[question.id] ?? null;

  const progressInfo = getPlacementProgressDisplay(currentIndex);
  const progressPct = Math.min(
    100,
    Math.round(((currentIndex + 1) / progressInfo.estimatedTotal) * 100)
  );

  useEffect(() => {
    setQuestionStep(0);
    setReviewCount(0);
  }, [currentIndex, question.id]);

  const handleSelectOption = (optionId: string) => {
    soundEngine.play('click');
    setSelectedByQuestion((prev) => {
      const changedEarlierAnswer =
        currentIndex < questionOrder.length - 1 &&
        prev[question.id] !== optionId;
      if (changedEarlierAnswer) {
        // Re-adapt downstream questions cleanly if a previous answer changed
        setQuestionOrder((order) => order.slice(0, currentIndex + 1));
      }
      return {
        ...prev,
        [question.id]: optionId,
      };
    });
  };

  const buildRecordsThroughIndex = (
    maxIdx: number,
    overrideSelection?: Record<string, string>
  ): PlacementAnswerRecord[] => {
    const selections = overrideSelection ?? selectedByQuestion;
    const records: PlacementAnswerRecord[] = [];
    for (let i = 0; i <= maxIdx; i++) {
      const q = questionById.get(questionOrder[i]);
      const chosenId = q ? selections[q.id] : undefined;
      if (q && chosenId) {
        records.push(buildAnswerRecord(q, chosenId));
      }
    }
    return records;
  };

  const handleNext = () => {
    if (!selectedOptionId) return;
    soundEngine.play('click');

    const answeredRecords = buildRecordsThroughIndex(currentIndex);

    // Check if returning forward to an already queued next question
    if (currentIndex + 1 < questionOrder.length) {
      setCurrentIndex((i) => i + 1);
      setNavAnnouncementCount((n) => n + 1);
      setTransitionNote('Moving to next adaptive question...');
      return;
    }

    // Determine whether adaptive engine has enough signal or should select another question
    if (shouldStopPlacementEarly(answeredRecords)) {
      onComplete(answeredRecords);
      return;
    }

    const nextQ = selectNextPlacementQuestion({
      bank: PLACEMENT_QUESTIONS,
      answeredRecords,
      userProfile,
    });

    if (!nextQ) {
      onComplete(answeredRecords);
      return;
    }

    setQuestionOrder((prev) => [...prev, nextQ.id]);
    setCurrentIndex((i) => i + 1);
    setNavAnnouncementCount((n) => n + 1);
    setTransitionNote(
      nextQ.isDedicatedTracingErrorQuestion
        ? 'Answer saved — next up: Code Tracing & Debugging check.'
        : 'Answer saved — adapting your next challenge.'
    );
  };

  const handlePrevious = () => {
    if (currentIndex === 0) return;
    soundEngine.play('click');
    setCurrentIndex((i) => i - 1);
    setNavAnnouncementCount((n) => n + 1);
  };

  const questionTypeText = simplifiedInstructions
    ? SIMPLIFIED_QUESTION_TYPE_LABELS[question.type] ??
      QUESTION_TYPE_LABELS[question.type]
    : QUESTION_TYPE_LABELS[question.type];

  const activePrompt =
    simplifiedInstructions && question.simplifiedPrompt
      ? question.simplifiedPrompt
      : question.prompt;

  const isTracingQuestion = Boolean(question.isDedicatedTracingErrorQuestion);

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-8 sm:px-10 focus:outline-none"
    >
      {/* Top Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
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

        <div className="flex flex-wrap items-center gap-2.5">
          {learningPace !== 'standard' && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#0076AD]/40 bg-[#0076AD]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#7DD3FC]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{getLearningPaceLabel(learningPace)} · Untimed</span>
            </span>
          )}
          <span className="font-display text-sm font-bold tracking-[0.14em] text-[#0076AD]">
            ADAPTIVE PLACEMENT ASSESSMENT
          </span>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="cb-focus-calm mb-6 rounded-xl border border-[#C5C8CE]/15 bg-[#1D2129]/88 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#C5C8CE]">
          <span>
            {progressInfo.label}
            {transitionNote && (
              <span className="ml-2 text-[#38BDF8]">· {transitionNote}</span>
            )}
          </span>
          <span className="font-mono tabular-nums text-[#0076AD]">
            {CONCEPT_LABELS[question.concept]} · {questionTypeText}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Placement assessment progress"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#171A20]"
        >
          <div
            className="h-full rounded-full bg-[#0076AD] transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: Byte Guidance Card */}
        <aside className="cb-focus-calm flex flex-col items-center rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/90 p-6 text-center lg:col-span-4">
          <ByteMascot
            size="md"
            floating={!reducedMotion && nonEssentialMotion}
            reducedMotion={reducedMotion}
            showHalo={ambientGlow}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
          />
          <h2 className="mt-4 font-display text-lg font-bold tracking-wide text-[#FFFFFF]">
            {simplifiedInstructions ? 'Quick Skill Check' : 'Smart Calibration Check'}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#C5C8CE]">
            {simplifiedInstructions
              ? `Pick your best answer for each question (${PLACEMENT_MIN_QUESTIONS}–${PLACEMENT_MAX_QUESTIONS} short questions). Byte picks the next step from your answers.`
              : `This adaptive assessment takes ${PLACEMENT_MIN_QUESTIONS} to ${PLACEMENT_MAX_QUESTIONS} questions and adjusts difficulty dynamically based on your answers—so you land cleanly at the right starting level.`}
          </p>

          <p className="mt-3 rounded-lg border border-[#0076AD]/30 bg-[#171A20]/85 px-3 py-2 text-xs text-[#7DD3FC]">
            Take all the time you need. There is no timer or penalty for reviewing questions.
          </p>

          <div className="mt-5 w-full border-t border-[#C5C8CE]/12 pt-4 text-left text-xs text-[#C5C8CE]">
            <p className="font-semibold text-[#FFFFFF]">
              {simplifiedInstructions ? 'Topics Covered:' : 'Concepts Evaluated:'}
            </p>
            <p className="mt-1">
              Variables · Conditions · Loops · Functions · Code Tracing &amp; Error Detection
            </p>
          </div>
        </aside>

        {/* Right: Question & Options */}
        <section
          aria-labelledby={`placement-title-${question.id}`}
          className="cb-focus-calm rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 sm:p-8 lg:col-span-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C5C8CE]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#0076AD]">
                {CONCEPT_LABELS[question.concept]}
              </span>
              {isTracingQuestion && (
                <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/40 bg-[#0076AD]/20 px-2 py-0.5 text-[11px] font-semibold text-[#7DD3FC]">
                  <Bug className="h-3 w-3" aria-hidden="true" />
                  <span>Code Tracing &amp; Error Detection</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {repeatableExplanations && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setReviewCount((c) => c + 1);
                  }}
                  className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-2.5 py-1 text-[11px] font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer"
                >
                  <Volume2 className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
                  <span>Review Question</span>
                </button>
              )}
              <span>{questionTypeText}</span>
            </div>
          </div>

          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {reviewCount > 0
              ? `Question ${currentIndex + 1}. ${question.title}: ${activePrompt} (Repeat ${reviewCount})`
              : navAnnouncementCount > 0
              ? `Question ${currentIndex + 1}. ${question.title}: ${activePrompt}`
              : ''}
          </div>

          <h1
            id={`placement-title-${question.id}`}
            className="mt-2 font-display text-2xl font-bold text-[#FFFFFF]"
            style={{ textWrap: 'balance' }}
          >
            {question.title}
          </h1>

          {stepByStepMode && (
            <nav
              aria-label="Placement question step guide"
              className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#0076AD]/30 bg-[#171A20]/85 p-2"
            >
              {(['1. Read Problem & Code', '2. Choose Answer'] as const).map((label, idx) => {
                const active = questionStep === idx;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-current={active ? 'step' : undefined}
                    onClick={() => {
                      soundEngine.play('click');
                      setQuestionStep(idx as 0 | 1);
                    }}
                    className={`min-h-9 flex-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0076AD] text-[#FFFFFF]'
                        : 'text-[#C5C8CE] hover:bg-[#1D2129] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </nav>
          )}

          {!stepByStepMode || questionStep === 0 ? (
            <>
              <p
                id={`placement-prompt-${question.id}`}
                className="mt-2 text-sm leading-relaxed text-[#C5C8CE] sm:text-base"
              >
                {activePrompt}
              </p>

              {question.codeSnippet && (
                <div className="mt-5">
                  <AccessibleCodeBlock
                    code={question.codeSnippet}
                    title={question.title}
                    showLineNumbers
                    syntaxHighlight={false}
                    reducedMotion={reducedMotion}
                  />
                </div>
              )}
            </>
          ) : (
            <p id={`placement-prompt-${question.id}`} className="sr-only">
              {activePrompt}
            </p>
          )}

          {(!stepByStepMode || questionStep === 1) && (
            <>
              <p className="mt-5 text-xs font-medium text-[#C5C8CE]">
                {simplifiedInstructions
                  ? 'Choose one answer below. Use Arrow keys and Space.'
                  : 'Select one option using pointer, Arrow keys, or Space:'}
              </p>

              <div
                role="radiogroup"
                aria-labelledby={`placement-title-${question.id}`}
                aria-describedby={`placement-prompt-${question.id}`}
                className="mt-3 flex flex-col gap-3"
              >
                {question.options.map((opt, idx) => {
                  const isSelected = selectedOptionId === opt.id;
                  const isRovingFocusable =
                    isSelected || (!selectedOptionId && idx === 0);
                  const optionLabel =
                    simplifiedInstructions && opt.simplifiedLabel
                      ? opt.simplifiedLabel
                      : opt.label;
                  const letter = String.fromCharCode(65 + idx);
                  const optionIdAttr = `placement-opt-${question.id}-${opt.id}`;

                  return (
                    <button
                      key={opt.id}
                      id={optionIdAttr}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={`Option ${letter}: ${optionLabel}`}
                      tabIndex={isRovingFocusable ? 0 : -1}
                      onKeyDown={(e) => {
                        let nextIdx = -1;
                        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          nextIdx = (idx + 1) % question.options.length;
                        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                          e.preventDefault();
                          nextIdx =
                            (idx - 1 + question.options.length) %
                            question.options.length;
                        } else if (e.key === 'Home') {
                          e.preventDefault();
                          nextIdx = 0;
                        } else if (e.key === 'End') {
                          e.preventDefault();
                          nextIdx = question.options.length - 1;
                        } else if (e.key === ' ') {
                          e.preventDefault();
                          handleSelectOption(opt.id);
                          return;
                        }

                        if (nextIdx >= 0) {
                          const target = question.options[nextIdx];
                          handleSelectOption(target.id);
                          if (typeof document !== 'undefined') {
                            document
                              .getElementById(
                                `placement-opt-${question.id}-${target.id}`
                              )
                              ?.focus();
                          }
                        }
                      }}
                      onClick={() => handleSelectOption(opt.id)}
                      onMouseEnter={() => soundEngine.play('hover')}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#0076AD] bg-[#0076AD]/18 text-[#FFFFFF]'
                          : 'border-[#C5C8CE]/18 bg-[#171A20]/90 text-[#C5C8CE] hover:border-[#0076AD]/60 hover:text-[#FFFFFF]'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          aria-hidden="true"
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                            isSelected
                              ? 'bg-[#0076AD] text-[#FFFFFF]'
                              : 'bg-[#1D2129] text-[#C5C8CE]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span>{optionLabel}</span>
                      </span>
                      {isSelected && (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-[#0076AD]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Navigation Controls */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#C5C8CE]/12 pt-5">
            <button
              type="button"
              onClick={handlePrevious}
              disabled={currentIndex === 0}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-4 py-2 text-sm font-medium text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Previous</span>
            </button>

            <div className="flex items-center gap-2">
              {stepByStepMode && questionStep === 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setQuestionStep(1);
                  }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0076AD] px-6 py-2.5 font-display text-sm font-bold tracking-wider text-[#FFFFFF] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap"
                >
                  <span>Next Step: Choose Answer</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <>
                  {stepByStepMode && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        setQuestionStep(0);
                      }}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-4 py-2 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap"
                    >
                      <span>Back to Code</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={!selectedOptionId}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0076AD] px-6 py-2.5 font-display text-sm font-bold tracking-wider text-[#FFFFFF] transition-colors hover:bg-[#0088C7] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    {currentIndex + 1 >= PLACEMENT_MAX_QUESTIONS ? (
                      <>
                        <Sparkles className="h-4 w-4" aria-hidden="true" />
                        <span>Finish &amp; View Placement</span>
                      </>
                    ) : (
                      <>
                        <span>Next Question</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </motion.main>
  );
}
