import { motion } from 'motion/react';
import { ArrowRight, Boxes, Play, Sparkles, Unlock } from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';
import type { UserProfile } from '../../types/game';
import { getDisplayFirstName } from '../../context/ByteEmotionContext';

interface AboutCodebreakersScreenProps {
  user?: UserProfile | null;
  hasCompletedPlacement: boolean;
  reducedMotion: boolean;
  onStartPlaying: () => void;
  onSkip: () => void;
}

const LOOP_STEPS = [
  {
    step: '01 · COLLECT',
    title: 'Pick Up 3D Code Cubes',
    detail: 'Click any glowing programming cube in the arena and Byte walks right over to grab it.',
    icon: Sparkles,
    accent: '#38BDF8',
  },
  {
    step: '02 · BUILD',
    title: 'Interlock in 3D Space',
    detail: 'Choose coordinates on the central platform so Byte stacks and locks your cubes together.',
    icon: Boxes,
    accent: '#60A5FA',
  },
  {
    step: '03 · EXECUTE',
    title: 'Run Real Code Logic',
    detail: 'Execute your constructed program so Byte validates the solution and powers the world core.',
    icon: Play,
    accent: '#A78BFA',
  },
  {
    step: '04 · UNLOCK',
    title: 'Advance Through Worlds',
    detail: 'Master Variables, Conditions, Loops, and Functions across 20 progressive 3D levels.',
    icon: Unlock,
    accent: '#4ADE80',
  },
] as const;

export function AboutCodebreakersScreen({
  user,
  hasCompletedPlacement,
  reducedMotion,
  onStartPlaying,
  onSkip,
}: AboutCodebreakersScreenProps) {
  const firstName = user ? getDisplayFirstName(user.fullName) : 'Codebreaker';

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -14 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-5 py-10 focus:outline-none"
    >
      <div className="w-full rounded-2xl border border-[#0076AD]/45 bg-[#1D2129]/95 p-6 sm:p-9 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div className="flex flex-col items-center text-center sm:flex-row sm:items-start sm:text-left sm:gap-6 border-b border-[#C5C8CE]/12 pb-6">
          <ByteMascot
            size="md"
            floating={!reducedMotion}
            emotion="CURIOUS"
            reducedMotion={reducedMotion}
            showHalo
          />
          <div className="mt-4 sm:mt-0">
            <p className="font-mono text-xs font-bold tracking-[0.18em] text-[#38BDF8] uppercase">
              About CODEBREAKERS
            </p>
            <h1
              className="mt-1.5 font-display text-2xl font-bold tracking-wide text-[#FFFFFF] sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              Build Real Programs in 3D with Byte, {firstName}
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#C5C8CE]">
              CODEBREAKERS turns programming logic into a hands-on 3D robotics adventure. Guide Byte around the arena, collect physical interlocking code cubes, assemble multi-block structures on the central platform, and get guided hints from Byte&apos;s AI Tutor whenever you need support.
            </p>
          </div>
        </div>

        {/* Visual 4-Step Gameplay Flow */}
        <section aria-label="How gameplay works" className="mt-6">
          <h2 className="font-display text-xs font-bold tracking-[0.16em] text-[#7DD3FC] uppercase">
            How Every Mission Works
          </h2>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {LOOP_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex flex-col rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/95 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      style={{ color: item.accent }}
                      className="font-mono text-[11px] font-bold tracking-wider"
                    >
                      {item.step}
                    </span>
                    <Icon
                      style={{ color: item.accent }}
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mt-2 font-display text-sm font-bold text-[#FFFFFF]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#C5C8CE]">
                    {item.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-7 flex flex-col-reverse items-center justify-between gap-3 border-t border-[#C5C8CE]/12 pt-6 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              soundEngine.ensureMusicOnGesture();
              soundEngine.play('click');
              onSkip();
            }}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-5 py-2.5 text-xs font-semibold tracking-wider text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] sm:w-auto cursor-pointer"
          >
            Skip Intro
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.ensureMusicOnGesture();
              soundEngine.play('start');
              onStartPlaying();
            }}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-7 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_10px_28px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] sm:w-auto cursor-pointer"
          >
            <span>
              {hasCompletedPlacement ? 'Start Playing (Enter Coding Maze)' : 'Start Playing'}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </motion.main>
  );
}
