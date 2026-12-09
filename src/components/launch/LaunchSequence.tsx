import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { ChevronRight, Play } from 'lucide-react';
import { preloadByteMascot, ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';
import type { LaunchStage, LearningPace } from '../../types/game';

interface LaunchSequenceProps {
  reducedMotion: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  learningPace?: LearningPace;
  onComplete: () => void;
}

export function LaunchSequence({
  reducedMotion,
  ambientGlow = true,
  nonEssentialMotion = true,
  learningPace = 'standard',
  onComplete,
}: LaunchSequenceProps) {
  const skipTimedIntro =
    reducedMotion || !nonEssentialMotion || learningPace === 'untimed';
  const [stage, setStage] = useState<LaunchStage>(
    skipTimedIntro ? 'READY' : 'LOADING'
  );
  const [progress, setProgress] = useState(skipTimedIntro ? 100 : 0);

  const rootRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const byteWrapRef = useRef<HTMLDivElement>(null);
  const titleWrapRef = useRef<HTMLDivElement>(null);
  const ctaWrapRef = useRef<HTMLDivElement>(null);
  const startBtnRef = useRef<HTMLButtonElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    soundEngine.armGestureUnlock();

    // Preload and process Byte's transparent mascot asset during Stage 1
    void preloadByteMascot();

    if (skipTimedIntro) {
      setStage('READY');
      setProgress(100);
      return;
    }

    const ctx = gsap.context(() => {
      const progressState = { value: 0 };
      const tl = gsap.timeline();
      if (learningPace === 'extended') {
        tl.timeScale(0.55);
      }
      tlRef.current = tl;

      // Stage 1: Smooth asset loading bar (0% -> 100% in ~1.05s)
      tl.to(progressState, {
        value: 100,
        duration: 1.05,
        ease: 'power2.inOut',
        onUpdate: () => {
          setProgress(Math.round(progressState.value));
        },
        onComplete: () => {
          setStage('BYTE_REVEAL');
          soundEngine.play('reveal');
        },
      });

      // Fade out loader cleanly
      tl.to(loaderRef.current, {
        opacity: 0,
        y: -12,
        duration: 0.35,
        ease: 'power2.out',
      });

      // Stage 2: Byte Reveal (fade-in + subtle zoom without modifying Byte)
      tl.fromTo(
        byteWrapRef.current,
        { opacity: 0, scale: 0.84, y: 18 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.72,
          ease: 'power3.out',
          onStart: () => setStage('BYTE_REVEAL'),
        },
        '-=0.1'
      );

      // Stage 3: Game Identity (CODEBREAKERS + tagline)
      tl.fromTo(
        titleWrapRef.current,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: 'power3.out',
          onStart: () => setStage('TITLE_REVEAL'),
        },
        '-=0.18'
      );

      // Stage 4: Prominent START GAME button
      tl.fromTo(
        ctaWrapRef.current,
        { opacity: 0, y: 16, scale: 0.96 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.45,
          ease: 'power2.out',
          onStart: () => setStage('READY'),
          onComplete: () => {
            startBtnRef.current?.focus();
          },
        },
        '-=0.15'
      );
    }, rootRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [skipTimedIntro, learningPace]);

  const handleStartGame = () => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('start');
    onComplete();
  };

  const handleSkipIntro = () => {
    soundEngine.ensureMusicOnGesture();
    soundEngine.play('click');
    tlRef.current?.kill();
    setStage('READY');
    setProgress(100);
    if (loaderRef.current) gsap.set(loaderRef.current, { opacity: 0 });
    if (byteWrapRef.current)
      gsap.set(byteWrapRef.current, { opacity: 1, scale: 1, y: 0 });
    if (titleWrapRef.current)
      gsap.set(titleWrapRef.current, { opacity: 1, y: 0 });
    if (ctaWrapRef.current)
      gsap.set(ctaWrapRef.current, { opacity: 1, y: 0, scale: 1 });
    setTimeout(() => startBtnRef.current?.focus(), 50);
  };

  const calmMotion = reducedMotion || !nonEssentialMotion;

  return (
    <motion.main
      ref={rootRef}
      id="main-content"
      tabIndex={-1}
      aria-label="CODEBREAKERS Launch Sequence"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: calmMotion ? 1 : 0.98 }}
      transition={{ duration: calmMotion ? 0.12 : 0.45 }}
      className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 py-10 focus:outline-none"
    >
      {/* Subtle Skip Intro affordance during Stages 1-3 */}
      {stage !== 'READY' && (
        <button
          type="button"
          onClick={handleSkipIntro}
          className="fixed right-6 top-6 z-20 inline-flex items-center gap-1.5 rounded-lg border border-[#C5C8CE]/15 bg-[#1D2129]/85 px-3.5 py-2 text-xs font-medium text-[#C5C8CE] transition-colors hover:border-[#0076AD]/60 hover:text-[#FFFFFF] whitespace-nowrap"
        >
          <span>Skip Intro</span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}

      {/* Stage 1: Minimal Futuristic Loading Bar */}
      <div
        ref={loaderRef}
        aria-hidden={stage !== 'LOADING'}
        className={`flex w-full max-w-md flex-col items-center gap-4 ${
          stage === 'LOADING' ? 'pointer-events-auto' : 'pointer-events-none absolute'
        }`}
      >
        <div className="flex w-full items-center justify-between text-xs font-medium tracking-wider text-[#C5C8CE]">
          <span>Loading Mission Assets</span>
          <span className="font-mono tabular-nums text-[#FFFFFF]">
            {progress}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Game loading progress"
          className="h-2 w-full overflow-hidden rounded-full bg-[#1D2129] ring-1 ring-[#C5C8CE]/15"
        >
          <div
            className="h-full rounded-full bg-[#0076AD] transition-[width] duration-75 ease-out"
            style={{
              width: `${progress}%`,
              boxShadow: ambientGlow
                ? '0 0 14px rgba(0, 118, 173, 0.75)'
                : undefined,
            }}
          />
        </div>
      </div>

      {/* Stages 2-4: Byte Reveal -> Game Identity -> Start Game */}
      <div
        className={`flex max-w-2xl flex-col items-center text-center ${
          stage === 'LOADING' ? 'pointer-events-none opacity-0 absolute' : 'relative'
        }`}
      >
        {/* Stage 2: Byte Mascot Reveal */}
        <div
          ref={byteWrapRef}
          className={skipTimedIntro ? 'opacity-100' : 'opacity-0'}
        >
          <ByteMascot
            size="xl"
            emotion="IDLE"
            floating={!calmMotion && (stage === 'BYTE_REVEAL' || stage === 'TITLE_REVEAL' || stage === 'READY')}
            reducedMotion={reducedMotion}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
            showHalo={ambientGlow}
          />
        </div>

        {/* Stage 3: Game Identity */}
        <div
          ref={titleWrapRef}
          className={`mt-6 flex flex-col items-center ${
            skipTimedIntro ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <h1
            className="cb-title-glow font-display text-4xl font-bold tracking-[0.14em] text-[#0076AD] sm:text-6xl"
            style={{
              textShadow: ambientGlow
                ? '0 0 28px rgba(0, 118, 173, 0.35)'
                : undefined,
              textWrap: 'balance',
            }}
          >
            CODEBREAKERS
          </h1>

          <p className="mt-3 text-base font-medium tracking-wide text-[#C5C8CE] sm:text-xl">
            Learn to Code.{' '}
            <span className="text-[#FFFFFF]">Dare to Decode.</span>
          </p>
        </div>

        {/* Stage 4: Prominent START GAME Button */}
        <div
          ref={ctaWrapRef}
          className={`mt-9 ${skipTimedIntro ? 'opacity-100' : 'opacity-0'}`}
        >
          <motion.button
            ref={startBtnRef}
            type="button"
            onClick={handleStartGame}
            onMouseEnter={() => soundEngine.play('hover')}
            whileHover={calmMotion ? undefined : { scale: 1.03, y: -2 }}
            whileTap={calmMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="group inline-flex min-h-13 items-center justify-center gap-3 rounded-xl bg-[#0076AD] px-9 py-3.5 font-display text-base font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_28px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFFFFF] whitespace-nowrap cursor-pointer"
          >
            <Play
              className={`h-5 w-5 fill-current ${
                calmMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-0.5'
              }`}
              aria-hidden="true"
            />
            <span>START GAME</span>
          </motion.button>
        </div>
      </div>
    </motion.main>
  );
}
