import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Lightbulb,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { AccessibleCodeBlock } from '../common/AccessibleCodeBlock';
import { getDisplayFirstName } from '../../context/ByteEmotionContext';
import { MISSION_DOCS_BY_WORLD } from '../../data/missionDocs';
import { soundEngine } from '../../audio/soundEngine';
import type { UserProfile } from '../../types/game';

interface MissionDocumentationScreenProps {
  worldId: number;
  user: UserProfile | null;
  pendingLevelId: number;
  isReviewMode: boolean;
  reducedMotion: boolean;
  simplifiedInstructions: boolean;
  stepByStepMode?: boolean;
  repeatableExplanations?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onStartMission: () => void;
  onBackToMaze: () => void;
}

const DOC_SUBSTEPS = [
  '1. Explanation',
  '2. Code Example',
  '3. Analogy & Remember',
] as const;

export function MissionDocumentationScreen({
  worldId,
  user,
  pendingLevelId,
  isReviewMode,
  reducedMotion,
  simplifiedInstructions,
  stepByStepMode = false,
  repeatableExplanations = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  onStartMission,
  onBackToMaze,
}: MissionDocumentationScreenProps) {
  const doc = MISSION_DOCS_BY_WORLD[worldId] ?? MISSION_DOCS_BY_WORLD[1];
  const [stepIndex, setStepIndex] = useState(0);
  const [subStepIndex, setSubStepIndex] = useState<0 | 1 | 2>(0);
  const [repeatCount, setRepeatCount] = useState(0);

  const allowFloatMotion = !reducedMotion && nonEssentialMotion;

  useEffect(() => {
    setSubStepIndex(0);
  }, [stepIndex, worldId]);

  const totalSteps = doc.concepts.length;
  const currentConcept = doc.concepts[stepIndex] ?? doc.concepts[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === totalSteps - 1;
  const progressPercent = Math.round(((stepIndex + 1) / totalSteps) * 100);

  const firstName = user ? getDisplayFirstName(user.fullName) : 'Codebreaker';
  const rawIntro =
    simplifiedInstructions && doc.simplifiedIntroMessage
      ? doc.simplifiedIntroMessage
      : doc.introMessage;
  const rawReady =
    simplifiedInstructions && doc.simplifiedReadyMessage
      ? doc.simplifiedReadyMessage
      : doc.readyMessage;

  const byteSpeech = isFirstStep
    ? user
      ? rawIntro.replace('Codebreaker', firstName)
      : rawIntro
    : isLastStep
    ? rawReady
    : currentConcept.byteReaction;

  const byteEmotion = isLastStep ? 'EXCITED' : currentConcept.byteEmotion;

  const handlePrev = () => {
    if (isFirstStep) return;
    soundEngine.play('click');
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    if (isLastStep) return;
    soundEngine.play('click');
    setStepIndex((prev) => Math.min(totalSteps - 1, prev + 1));
  };

  const handleLaunchMission = () => {
    soundEngine.play('start');
    onStartMission();
  };

  const handleRepeatExplanation = () => {
    soundEngine.play('click');
    setRepeatCount((c) => c + 1);
  };

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
      aria-label={`${doc.worldCode} ${doc.missionLabel} Mission Documentation`}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col justify-between px-4 py-5 sm:px-8 sm:py-7 focus:outline-none"
    >
      {/* Top Utility Navigation */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onBackToMaze();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/85 px-4 py-2 text-sm font-medium text-[#E1E4E8] backdrop-blur-md transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Back to Coding Maze</span>
        </button>

        <div className="flex items-center gap-3">
          {isReviewMode && (
            <button
              type="button"
              onClick={handleLaunchMission}
              onMouseEnter={() => soundEngine.play('hover')}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#0076AD]/50 bg-[#0076AD]/20 px-4 py-2 text-sm font-semibold text-[#E1E4E8] transition-colors hover:bg-[#0076AD]/35 cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current text-[#38BDF8]" aria-hidden="true" />
              <span>Return to Level {pendingLevelId}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Stage: 3D Byte Mascot + Floating Virtual Glass Mobile Device */}
      <div className="my-auto flex flex-col items-center justify-center gap-7 py-5 lg:flex-row lg:items-center lg:gap-12">
        {/* 3D Byte Guide + Live Speech Bubble */}
        <aside
          aria-label="Byte Mission Guide"
          className="flex w-full max-w-sm flex-col items-center text-center lg:w-72 lg:shrink-0"
        >
          <motion.div
            animate={allowFloatMotion ? { y: [0, -6, 0] } : undefined}
            transition={
              allowFloatMotion
                ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            className="flex flex-col items-center"
          >
            <div className="hidden lg:block">
              <ByteMascot
                size="xl"
                emotion={byteEmotion}
                floating={allowFloatMotion}
                reducedMotion={reducedMotion}
                showHalo={ambientGlow}
                ambientGlow={ambientGlow}
                nonEssentialMotion={nonEssentialMotion}
              />
            </div>
            <div className="lg:hidden">
              <ByteMascot
                size="md"
                emotion={byteEmotion}
                floating={allowFloatMotion}
                reducedMotion={reducedMotion}
                showHalo={ambientGlow}
                ambientGlow={ambientGlow}
                nonEssentialMotion={nonEssentialMotion}
              />
            </div>
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${doc.worldId}-${stepIndex}`}
              initial={{ opacity: 0, y: reducedMotion ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reducedMotion ? 0 : -6 }}
              transition={{ duration: reducedMotion ? 0.1 : 0.22 }}
              role="status"
              aria-live="polite"
              className="cb-focus-calm mt-3 w-full rounded-2xl border border-[#0076AD]/40 bg-[#1D2129]/85 p-4 text-left backdrop-blur-md shadow-[0_14px_32px_rgba(0,0,0,0.45)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[#38BDF8]">
                  <Sparkles className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
                  BYTE · BRIEFING
                </span>
                <span className="font-mono text-[11px] text-[#858D99]">
                  {doc.missionLabel}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#E1E4E8]">
                &ldquo;{byteSpeech}&rdquo;
              </p>
              {repeatCount > 0 && (
                <span className="sr-only">
                  Repeated explanation {repeatCount}: {currentConcept.title}.{' '}
                  {simplifiedInstructions
                    ? currentConcept.simplifiedExplanation
                    : currentConcept.explanation}
                </span>
              )}
              {repeatableExplanations && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#C5C8CE]/10 pt-2.5">
                  <button
                    type="button"
                    onClick={handleRepeatExplanation}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-2.5 py-1 text-xs font-semibold text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>Repeat Explanation</span>
                  </button>
                  {repeatCount > 0 && (
                    <span className="font-mono text-[10px] text-[#AEB4BE]">
                      Replayed {repeatCount}x · No penalty
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </aside>

        {/* Floating Virtual Glass Mobile Device */}
        <motion.section
          aria-label="Virtual Learning Device"
          animate={allowFloatMotion ? { y: [0, -7, 0] } : undefined}
          transition={
            allowFloatMotion
              ? { duration: 5.4, repeat: Infinity, ease: 'easeInOut' }
              : undefined
          }
          className="relative w-full max-w-[490px]"
        >
          {/* Ambient Backlight Glow */}
          {ambientGlow && (
            <div
              aria-hidden="true"
              className="cb-ambient-glow pointer-events-none absolute -inset-3 rounded-[2.75rem] bg-[radial-gradient(circle_at_50%_20%,rgba(0,118,173,0.36),rgba(0,118,173,0.06)_55%,transparent_78%)] blur-xl"
            />
          )}

          {/* Outer Glass Chassis */}
          <div className="cb-focus-calm relative overflow-hidden rounded-[2.35rem] border border-[#0076AD]/55 bg-[#171A20]/72 p-2.5 backdrop-blur-xl shadow-[0_0_45px_rgba(0,118,173,0.28),0_28px_70px_rgba(0,0,0,0.72),inset_0_1px_1px_rgba(255,255,255,0.22)] sm:p-3">
            {/* Subtle Glass Diagonal Specular Reflection */}
            {ambientGlow && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[2.35rem] bg-gradient-to-br from-white/[0.11] via-transparent to-[#0076AD]/[0.08]"
              />
            )}

            {/* Inner Dark Translucent Screen */}
            <div className="cb-focus-calm relative flex flex-col overflow-hidden rounded-[1.85rem] border border-[#C5C8CE]/15 bg-[#171A20]/90 backdrop-blur-md">
              {/* Mobile Hardware Notch Accent */}
              <div
                aria-hidden="true"
                className="flex items-center justify-center pt-2.5 pb-1"
              >
                <div className="flex items-center gap-2 rounded-full border border-[#C5C8CE]/15 bg-[#1D2129]/90 px-4 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0076AD] shadow-[0_0_8px_#0076AD]" />
                  <span className="h-1 w-10 rounded-full bg-[#C5C8CE]/25" />
                </div>
              </div>

              {/* TOP BAR Inside Glass Mobile */}
              <div className="border-b border-[#C5C8CE]/12 px-5 pt-2 pb-3.5 sm:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen
                      className="h-4 w-4 text-[#0076AD]"
                      aria-hidden="true"
                    />
                    <span className="font-display text-xs font-bold tracking-widest text-[#E1E4E8]">
                      CODEBREAKERS
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-2 rounded-lg border border-[#0076AD]/40 bg-[#0076AD]/15 px-2.5 py-1">
                    <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
                    <span className="font-mono text-[11px] font-semibold text-[#E1E4E8]">
                      {doc.worldCode} · {doc.missionLabel}
                    </span>
                  </div>
                </div>

                {/* Concept Step Progress Bar */}
                <div className="mt-3 flex items-center justify-between text-[11px] text-[#AEB4BE]">
                  <span className="font-mono uppercase tracking-wider text-[#858D99]">
                    {doc.worldName}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-[#C5C8CE]">
                    Concept {stepIndex + 1} of {totalSteps}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Mission concept briefing progress"
                  className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#1D2129]"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0076AD] to-[#38BDF8] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* MAIN CONTENT Area Inside Glass Mobile */}
              <div className="px-5 py-5 sm:px-6">
                <AnimatePresence mode="wait">
                  <motion.article
                    key={currentConcept.id}
                    initial={{ opacity: 0, x: reducedMotion ? 0 : 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: reducedMotion ? 0 : -14 }}
                    transition={{ duration: reducedMotion ? 0.1 : 0.24 }}
                    className="space-y-4"
                  >
                    {stepByStepMode && (
                      <div
                        role="group"
                        aria-label="Concept part selector"
                        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#0076AD]/30 bg-[#1D2129]/85 p-1.5"
                      >
                        {DOC_SUBSTEPS.map((label, subIdx) => {
                          const active = subStepIndex === subIdx;
                          return (
                            <button
                              key={label}
                              type="button"
                              aria-pressed={active}
                              onClick={() => {
                                soundEngine.play('click');
                                setSubStepIndex(subIdx as 0 | 1 | 2);
                              }}
                              className={`min-h-8 flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? 'bg-[#0076AD] text-[#FFFFFF]'
                                  : 'text-[#C5C8CE] hover:bg-[#171A20] hover:text-[#FFFFFF]'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Concept Title & Explanation */}
                    {(!stepByStepMode || subStepIndex === 0) && (
                      <div>
                        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#38BDF8]">
                          0{stepIndex + 1} · Core Concept
                        </span>
                        <h1 className="mt-1 font-display text-xl font-bold text-[#E1E4E8] sm:text-2xl">
                          {currentConcept.title}
                        </h1>
                        <p className="mt-2 text-sm leading-relaxed text-[#C5C8CE]">
                          {simplifiedInstructions
                            ? currentConcept.simplifiedExplanation
                            : currentConcept.explanation}
                        </p>
                      </div>
                    )}

                    {/* Accessible Keyboard-Scrollable Code Window */}
                    {(!stepByStepMode || subStepIndex === 1) && (
                      <div>
                        {stepByStepMode && (
                          <h1 className="mb-2 font-display text-lg font-bold text-[#E1E4E8]">
                            {currentConcept.title}
                          </h1>
                        )}
                        <AccessibleCodeBlock
                          code={currentConcept.code}
                          title={currentConcept.codeTitle}
                          syntaxHighlight
                          showLineNumbers
                          compact
                          reducedMotion={reducedMotion}
                        />
                      </div>
                    )}

                    {/* Practical Real-Life Example + Key Takeaway */}
                    {(!stepByStepMode || subStepIndex === 2) && (
                      <>
                        {stepByStepMode && (
                          <h1 className="font-display text-lg font-bold text-[#E1E4E8]">
                            {currentConcept.title}
                          </h1>
                        )}
                        <div className="rounded-xl border border-[#C5C8CE]/15 bg-[#1D2129]/70 p-3.5">
                          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#AEB4BE]">
                            Real-Life Example
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#C5C8CE] sm:text-sm">
                            {simplifiedInstructions
                              ? currentConcept.simplifiedRealLifeExample ?? currentConcept.realLifeExample
                              : currentConcept.realLifeExample}
                          </p>
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl border border-[#0076AD]/40 bg-[#0076AD]/12 p-3.5">
                          <Lightbulb
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]"
                            aria-hidden="true"
                          />
                          <div>
                            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
                              Remember!
                            </p>
                            <p className="mt-0.5 text-xs leading-relaxed text-[#E1E4E8] sm:text-sm">
                              {simplifiedInstructions
                                ? currentConcept.simplifiedTakeaway ?? currentConcept.keyTakeaway
                                : currentConcept.keyTakeaway}
                            </p>
                          </div>
                        </div>
                      </>
                    )}

                    {stepByStepMode && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={subStepIndex === 0}
                          onClick={() => {
                            soundEngine.play('click');
                            setSubStepIndex((s) => Math.max(0, s - 1) as 0 | 1 | 2);
                          }}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C5C8CE]/20 bg-[#1D2129] px-3 py-1 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Previous Part
                        </button>
                        <button
                          type="button"
                          disabled={subStepIndex === 2}
                          onClick={() => {
                            soundEngine.play('click');
                            setSubStepIndex((s) => Math.min(2, s + 1) as 0 | 1 | 2);
                          }}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#0076AD]/50 bg-[#0076AD]/20 px-3 py-1 text-xs font-semibold text-[#FFFFFF] hover:bg-[#0076AD]/30 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Next Part
                        </button>
                      </div>
                    )}
                  </motion.article>
                </AnimatePresence>
              </div>

              {/* BOTTOM NAVIGATION Inside Glass Mobile */}
              <div className="border-t border-[#C5C8CE]/12 bg-[#1D2129]/65 px-5 py-4 sm:px-6">
                {/* Step Quick Dots (>= 32x32 CSS px hit targets wrapping visual dot indicators) */}
                <div
                  role="group"
                  aria-label={`${doc.missionLabel} documentation steps`}
                  className="mb-3.5 flex items-center justify-center gap-1.5"
                >
                  {doc.concepts.map((concept, idx) => {
                    const active = idx === stepIndex;
                    return (
                      <button
                        key={concept.id}
                        id={`mission-doc-dot-${idx}`}
                        type="button"
                        aria-label={`Go to ${doc.missionLabel} documentation: ${concept.title} (step ${idx + 1} of ${totalSteps})`}
                        aria-current={active ? 'step' : undefined}
                        onClick={() => {
                          soundEngine.play('click');
                          setStepIndex(idx);
                        }}
                        onKeyDown={(e) => {
                          let targetIdx = -1;
                          if (e.key === 'ArrowRight') {
                            e.preventDefault();
                            targetIdx = (idx + 1) % totalSteps;
                          } else if (e.key === 'ArrowLeft') {
                            e.preventDefault();
                            targetIdx = (idx - 1 + totalSteps) % totalSteps;
                          } else if (e.key === 'Home') {
                            e.preventDefault();
                            targetIdx = 0;
                          } else if (e.key === 'End') {
                            e.preventDefault();
                            targetIdx = totalSteps - 1;
                          }
                          if (targetIdx >= 0) {
                            soundEngine.play('click');
                            setStepIndex(targetIdx);
                            document.getElementById(`mission-doc-dot-${targetIdx}`)?.focus();
                          }
                        }}
                        className="inline-flex h-8 min-w-8 items-center justify-center rounded-full px-1 transition-colors hover:bg-[#0076AD]/15 cursor-pointer"
                      >
                        <span
                          aria-hidden="true"
                          className={`block h-2 rounded-full transition-all ${
                            active
                              ? 'w-7 bg-[#0076AD] shadow-[0_0_10px_rgba(0,118,173,0.75)]'
                              : idx < stepIndex
                              ? 'w-2.5 bg-[#38BDF8]/65'
                              : 'w-2.5 bg-[#C5C8CE]/35'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={isFirstStep}
                    aria-label={`Previous step in ${doc.missionLabel} documentation`}
                    onClick={handlePrev}
                    onMouseEnter={() => !isFirstStep && soundEngine.play('hover')}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 px-4 py-2.5 text-xs font-semibold text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#E1E4E8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap sm:text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <span className="font-mono text-xs font-semibold tabular-nums text-[#AEB4BE]">
                    {stepIndex + 1} / {totalSteps}
                  </span>

                  {!isLastStep ? (
                    <button
                      type="button"
                      aria-label={`Next step in ${doc.missionLabel} documentation`}
                      onClick={handleNext}
                      onMouseEnter={() => soundEngine.play('hover')}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#0076AD] px-5 py-2.5 text-xs font-bold tracking-wide text-[#FFFFFF] shadow-[0_6px_18px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap sm:text-sm"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleLaunchMission}
                      onMouseEnter={() => soundEngine.play('hover')}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0076AD] px-4 py-2.5 font-display text-xs font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.5)] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap sm:px-5 sm:text-sm"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>I&apos;m Ready – Start Mission</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      </div>
    </motion.main>
  );
}
