import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { getDisplayFirstName } from '../../context/ByteEmotionContext';
import {
  getLearningPaceLabel,
  resolvePaceTiming,
} from '../../engine/accessibilityPreferences';
import { soundEngine } from '../../audio/soundEngine';
import type { LearningPace, UserProfile } from '../../types/game';

interface WelcomeScreenProps {
  user: UserProfile;
  isNewUser: boolean;
  hasCompletedPlacement: boolean;
  progressReady: boolean;
  reducedMotion: boolean;
  learningPace?: LearningPace;
  onContinue: () => void;
}

export function WelcomeScreen({
  user,
  isNewUser,
  hasCompletedPlacement,
  progressReady,
  reducedMotion,
  learningPace = 'standard',
  onContinue,
}: WelcomeScreenProps) {
  const completedRef = useRef(false);
  const timerDoneRef = useRef(false);
  const progressReadyRef = useRef(progressReady);
  const onContinueRef = useRef(onContinue);

  progressReadyRef.current = progressReady;
  onContinueRef.current = onContinue;

  const firstName = getDisplayFirstName(user.fullName);

  const finishWelcome = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onContinueRef.current();
  };

  const baseDelayMs = reducedMotion ? 1600 : 2500;
  const effectiveDelayMs = resolvePaceTiming(baseDelayMs, learningPace);

  useEffect(() => {
    if (effectiveDelayMs === null) {
      timerDoneRef.current = false;
      return;
    }

    const timerId = window.setTimeout(() => {
      timerDoneRef.current = true;
      if (progressReadyRef.current) {
        finishWelcome();
      }
    }, effectiveDelayMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [effectiveDelayMs]);

  useEffect(() => {
    if (progressReady && timerDoneRef.current) {
      finishWelcome();
    }
  }, [progressReady]);

  const subtitle = isNewUser
    ? "Your profile is ready. Let's map your starting path in the Coding Maze!"
    : hasCompletedPlacement
    ? 'Ready for another adventure? Resuming your Coding Maze mission...'
    : "Let's calibrate your skills with a quick placement check!";

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 py-10 text-center focus:outline-none"
    >
      <div className="flex w-full max-w-xl flex-col items-center rounded-2xl border border-[#0076AD]/35 bg-[#1D2129]/92 p-8 sm:p-10 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <ByteMascot
          size="lg"
          floating
          emotion="HAPPY"
          reducedMotion={reducedMotion}
          showHalo
        />

        <p className="mt-5 font-mono text-xs font-semibold tracking-[0.18em] text-[#0076AD]">
          BYTE&apos;S TRANSMISSION
        </p>

        <h1
          className="mt-2 font-display text-3xl font-bold tracking-wide text-[#FFFFFF] sm:text-4xl"
          style={{ textWrap: 'balance' }}
        >
          {isNewUser ? `Welcome, ${firstName}!` : `Welcome back, ${firstName}!`}
        </h1>

        <p className="mt-3 max-w-md text-sm leading-relaxed text-[#C5C8CE] sm:text-base">
          {subtitle}
        </p>

        {effectiveDelayMs !== null ? (
          <div className="mt-7 h-1.5 w-48 overflow-hidden rounded-full bg-[#171A20]">
            <motion.div
              className="h-full rounded-full bg-[#0076AD]"
              initial={{ width: '0%' }}
              animate={{ width: '100%' }}
              transition={{
                duration: Math.max(0.5, (effectiveDelayMs - 100) / 1000),
                ease: 'easeInOut',
              }}
            />
          </div>
        ) : (
          <p className="mt-6 rounded-lg border border-[#0076AD]/35 bg-[#171A20]/80 px-3.5 py-2 text-xs font-medium text-[#7DD3FC]">
            {getLearningPaceLabel(learningPace)} · Select Continue Now whenever you are ready.
          </p>
        )}

        <button
          type="button"
          disabled={!progressReady}
          onClick={() => {
            soundEngine.play('start');
            finishWelcome();
          }}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/90 px-5 py-2.5 text-xs font-semibold tracking-wider text-[#FFFFFF] transition-colors hover:border-[#0076AD] disabled:opacity-50 cursor-pointer"
        >
          <span>{progressReady ? 'Continue Now' : 'Syncing Progress...'}</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
        </button>
      </div>
    </motion.main>
  );
}
