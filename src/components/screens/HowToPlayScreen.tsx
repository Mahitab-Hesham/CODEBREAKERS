import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bug,
  Lightbulb,
  Puzzle,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { AccessibleCodeBlock } from '../common/AccessibleCodeBlock';
import { soundEngine } from '../../audio/soundEngine';

interface HowToPlayScreenProps {
  reducedMotion: boolean;
  simplifiedInstructions?: boolean;
  stepByStepMode?: boolean;
  repeatableExplanations?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onBack: () => void;
}

const GUIDE_STEPS = [
  {
    number: '01',
    icon: Puzzle,
    title: 'Solve programming challenges',
    description:
      'Read short, beginner-friendly coding puzzles and build clear logic step by step.',
    simplifiedDescription:
      'Read short code puzzles and pick or type the answer.',
  },
  {
    number: '02',
    icon: Bug,
    title: 'Discover coding mistakes',
    description:
      'Spot bugs hidden inside broken code snippets and learn why they cause errors.',
    simplifiedDescription:
      'Find mistakes in broken code and see why they happen.',
  },
  {
    number: '03',
    icon: Lightbulb,
    title: 'Use hints from Byte',
    description:
      'Whenever a puzzle feels tricky, ask Byte for a clear hint that guides you without giving everything away.',
    simplifiedDescription:
      'Stuck on a puzzle? Ask Byte for up to 3 step-by-step hints.',
  },
  {
    number: '04',
    icon: Award,
    title: 'Complete missions',
    description:
      'Finish each mission by decoding the solution and verifying your logic works.',
    simplifiedDescription:
      'Submit the right answer to finish a mission and unlock the next one.',
  },
  {
    number: '05',
    icon: TrendingUp,
    title: 'Improve your programming skills',
    description:
      'Build real problem-solving confidence from basic sequences up to loops and conditions.',
    simplifiedDescription:
      'Learn variables, conditions, loops, and functions one step at a time.',
  },
];

export function HowToPlayScreen({
  reducedMotion,
  simplifiedInstructions = false,
  stepByStepMode = false,
  repeatableExplanations = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  onBack,
}: HowToPlayScreenProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [repeatCount, setRepeatCount] = useState(0);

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

  const activeStep = GUIDE_STEPS[stepIdx] ?? GUIDE_STEPS[0];
  const visibleSteps = stepByStepMode ? [activeStep] : GUIDE_STEPS;

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -14 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-10 sm:px-10 focus:outline-none"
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
          HOW TO PLAY
        </span>
      </div>

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
        {/* Left: Byte Intro */}
        <div className="cb-focus-calm flex flex-col items-center rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/90 p-7 text-center lg:col-span-4">
          <ByteMascot
            size="lg"
            floating={!reducedMotion && nonEssentialMotion}
            reducedMotion={reducedMotion}
            showHalo={ambientGlow}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
          />
          <h1
            className="mt-5 font-display text-2xl font-bold tracking-wide text-[#FFFFFF]"
            style={{ textWrap: 'balance' }}
          >
            Your Guide: Byte
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#C5C8CE]">
            {simplifiedInstructions
              ? 'New to coding? No problem. Byte helps you on every level.'
              : 'No prior coding experience needed. Byte walks beside you on every mission so you learn by doing.'}
          </p>

          <div className="mt-5 w-full text-left">
            <AccessibleCodeBlock
              code={'let score = 10;\nlet bonus = 5;\nconsole.log(score + bonus); // 15'}
              title="Example Mission Code"
              syntaxHighlight
              showLineNumbers
              compact
              reducedMotion={reducedMotion}
            />
          </div>
        </div>

        {/* Right: 5 Beginner-Friendly Steps */}
        <div className="cb-focus-calm rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/90 p-6 sm:p-8 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold tracking-wide text-[#FFFFFF] sm:text-2xl">
              How Missions Work
            </h2>
            {stepByStepMode && (
              <span className="font-mono text-xs text-[#7DD3FC]">
                Step {stepIdx + 1} of {GUIDE_STEPS.length}
              </span>
            )}
          </div>

          <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
            {repeatCount > 0
              ? `Step ${activeStep.number}: ${activeStep.title}. ${
                  simplifiedInstructions
                    ? activeStep.simplifiedDescription
                    : activeStep.description
                } (Repeat ${repeatCount})`
              : ''}
          </div>

          <ol className="mt-6 divide-y divide-[#C5C8CE]/12">
            {visibleSteps.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#171A20] text-[#0076AD]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#0076AD]">
                        {step.number}.
                      </span>
                      <h3 className="text-base font-semibold text-[#FFFFFF]">
                        {step.title}
                      </h3>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-[#C5C8CE]">
                      {simplifiedInstructions
                        ? step.simplifiedDescription
                        : step.description}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>

          {stepByStepMode && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#C5C8CE]/12 pt-4">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => {
                  soundEngine.play('click');
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-4 py-2 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Previous Step</span>
              </button>

              {repeatableExplanations && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    setRepeatCount((c) => c + 1);
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] px-3.5 py-2 text-xs font-semibold text-[#E1E4E8] hover:border-[#0076AD] cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span>Repeat Step</span>
                </button>
              )}

              <button
                type="button"
                disabled={stepIdx >= GUIDE_STEPS.length - 1}
                onClick={() => {
                  soundEngine.play('click');
                  setStepIdx((i) => Math.min(GUIDE_STEPS.length - 1, i + 1));
                }}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#0076AD] px-5 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#0088C7] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Next Step</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </motion.main>
  );
}

