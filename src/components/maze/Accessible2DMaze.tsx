import { useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  CheckCircle2,
  Compass,
  Lock,
  Play,
  Sparkles,
  Bot,
  ArrowRight,
} from 'lucide-react';
import { MAZE_LEVELS, WORLDS, CONCEPT_LABELS } from '../../data/worldsAndChallenges';
import { getLevelState } from '../../engine/adaptiveEngine';
import { soundEngine } from '../../audio/soundEngine';
import type { LevelState, MazeLevel, StudentState } from '../../types/game';

interface Accessible2DMazeProps {
  studentState: StudentState;
  selectedLevelId: number;
  activeWorldId: number;
  reducedMotion: boolean;
  simplifiedInstructions?: boolean;
  onSelectLevel: (levelId: number) => void;
  onLaunchLevel?: (levelId: number) => void;
}

const STATE_DETAILS: Record<
  LevelState,
  {
    label: string;
    icon: typeof CheckCircle2;
    badgeClass: string;
    description: string;
  }
> = {
  completed: {
    label: 'Completed',
    icon: CheckCircle2,
    badgeClass: 'border-[#0076AD]/50 bg-[#0076AD]/20 text-[#38BDF8]',
    description: 'Mission completed. You can replay to refine mastery.',
  },
  current: {
    label: 'Current Mission',
    icon: Compass,
    badgeClass: 'border-[#22C55E]/60 bg-[#22C55E]/20 text-[#4ADE80]',
    description: 'Your recommended next step on the learning path.',
  },
  recommended: {
    label: 'Recommended',
    icon: Sparkles,
    badgeClass: 'border-[#22C55E]/60 bg-[#22C55E]/20 text-[#4ADE80]',
    description: 'Recommended mission based on your adaptive performance.',
  },
  unlocked: {
    label: 'Unlocked',
    icon: Compass,
    badgeClass: 'border-[#0284C7]/50 bg-[#0284C7]/15 text-[#7DD3FC]',
    description: 'Unlocked mission ready to play.',
  },
  locked: {
    label: 'Locked',
    icon: Lock,
    badgeClass: 'border-[#C5C8CE]/20 bg-[#1D2129] text-[#9CA3AF]',
    description: 'Complete preceding unlocked missions to open this platform.',
  },
};

export function Accessible2DMaze({
  studentState,
  selectedLevelId,
  activeWorldId,
  reducedMotion,
  simplifiedInstructions = false,
  onSelectLevel,
  onLaunchLevel,
}: Accessible2DMazeProps) {
  const selectedButtonRef = useRef<HTMLButtonElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Focus and scroll the currently selected level card if user navigates with keyboard
  useEffect(() => {
    if (
      containerRef.current &&
      containerRef.current.contains(document.activeElement) &&
      selectedButtonRef.current
    ) {
      selectedButtonRef.current.focus();
      if (typeof selectedButtonRef.current.scrollIntoView === 'function') {
        selectedButtonRef.current.scrollIntoView({
          block: 'center',
          behavior: reducedMotion ? 'auto' : 'smooth',
        });
      }
    }
  }, [selectedLevelId, reducedMotion]);

  const recommendedLevelId = studentState.currentLevelId || 1;
  const selectedLevel =
    MAZE_LEVELS.find((l) => l.id === selectedLevelId) ?? MAZE_LEVELS[0];
  const selectedLevelState = getLevelState(selectedLevel.id, studentState);

  const handleLevelKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    lvl: MazeLevel,
    isLocked: boolean
  ) => {
    const currentIndex = MAZE_LEVELS.findIndex((l) => l.id === lvl.id);
    if (currentIndex === -1) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextLevel = MAZE_LEVELS[Math.min(MAZE_LEVELS.length - 1, currentIndex + 1)];
      if (nextLevel) {
        soundEngine.play('hover');
        onSelectLevel(nextLevel.id);
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevLevel = MAZE_LEVELS[Math.max(0, currentIndex - 1)];
      if (prevLevel) {
        soundEngine.play('hover');
        onSelectLevel(prevLevel.id);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const downLevel = MAZE_LEVELS[Math.min(MAZE_LEVELS.length - 1, currentIndex + 5)];
      if (downLevel) {
        soundEngine.play('hover');
        onSelectLevel(downLevel.id);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const upLevel = MAZE_LEVELS[Math.max(0, currentIndex - 5)];
      if (upLevel) {
        soundEngine.play('hover');
        onSelectLevel(upLevel.id);
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      soundEngine.play('hover');
      onSelectLevel(MAZE_LEVELS[0].id);
    } else if (e.key === 'End') {
      e.preventDefault();
      soundEngine.play('hover');
      onSelectLevel(MAZE_LEVELS[MAZE_LEVELS.length - 1].id);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!isLocked && onLaunchLevel) {
        soundEngine.play('start');
        onLaunchLevel(lvl.id);
      } else {
        soundEngine.play('click');
        onSelectLevel(lvl.id);
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
      role="region"
      aria-label="Accessible 2D Coding Maze Level Map"
    >
      {/* Quick Jump & Instruction Banner */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0076AD]/40 bg-[#1D2129]/95 p-4 sm:p-5 shadow-[0_8px_30px_rgba(0,0,0,0.4)]">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-[#0076AD]" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-[#FFFFFF] sm:text-lg">
              Accessible 2D Coding Maze
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#C5C8CE] sm:text-sm">
            {simplifiedInstructions ? (
              <>
                Use <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Arrow Keys</kbd> or <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Tab</kbd> to pick a level. Press <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Enter</kbd> or <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Space</kbd> to start.
              </>
            ) : (
              <>
                Navigate all {MAZE_LEVELS.length} levels using keyboard (<kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Tab</kbd>, <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Arrow Keys</kbd>, <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Home/End</kbd>). Press <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Enter</kbd> or <kbd className="rounded bg-[#171A20] px-1.5 py-0.5 font-mono text-[11px] text-[#FFFFFF]">Space</kbd> to launch any unlocked mission.
              </>
            )}
          </p>
          <p className="sr-only" aria-live="polite">
            Selected Level {selectedLevel.id}: {selectedLevel.title}. Topic: {CONCEPT_LABELS[selectedLevel.topic]}. Status: {STATE_DETAILS[selectedLevelState].label}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedLevelId !== recommendedLevelId && (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onSelectLevel(recommendedLevelId);
              }}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#22C55E]/50 bg-[#22C55E]/15 px-3 py-2 text-xs font-semibold text-[#4ADE80] transition-colors hover:bg-[#22C55E]/25 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>Snap to Recommended Level {recommendedLevelId}</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid of Worlds */}
      <div className="space-y-8">
        {WORLDS.map((world) => {
          const worldLevels = MAZE_LEVELS.filter((l) => l.worldId === world.id);
          const completedCount = worldLevels.filter(
            (l) => getLevelState(l.id, studentState) === 'completed'
          ).length;
          const isWorldActive = world.id === activeWorldId;

          return (
            <section
              key={world.id}
              aria-labelledby={`world-heading-${world.id}`}
              className={`rounded-2xl border p-5 sm:p-6 transition-all ${
                isWorldActive
                  ? 'border-[#0076AD]/55 bg-[#171A20]/95 shadow-[0_12px_40px_rgba(0,118,173,0.15)]'
                  : 'border-[#C5C8CE]/15 bg-[#171A20]/80'
              }`}
            >
              {/* World Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#C5C8CE]/12 pb-4">
                <div>
                  <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#0076AD]">
                    {world.code} · {world.topicLabel}
                  </span>
                  <h3
                    id={`world-heading-${world.id}`}
                    className="mt-0.5 font-display text-xl font-bold text-[#FFFFFF]"
                  >
                    {world.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#C5C8CE]">
                    {simplifiedInstructions
                      ? world.simplifiedDescription ?? world.description
                      : world.description}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 font-mono text-xs font-bold ${
                      completedCount === worldLevels.length
                        ? 'border-[#22C55E]/50 bg-[#22C55E]/15 text-[#4ADE80]'
                        : 'border-[#0076AD]/40 bg-[#0076AD]/15 text-[#38BDF8]'
                    }`}
                  >
                    {completedCount === worldLevels.length && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                    )}
                    <span>
                      {completedCount} / {worldLevels.length} Completed
                    </span>
                  </span>
                </div>
              </div>

              {/* Levels Grid in World */}
              <div
                role="grid"
                aria-label={`${world.name} levels`}
                className="mt-5"
              >
                <div role="row" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5">
                {worldLevels.map((lvl) => {
                  const state = getLevelState(lvl.id, studentState);
                  const isSelected = selectedLevelId === lvl.id;
                  const isByteHere = studentState.currentLevelId === lvl.id;
                  const isLocked = state === 'locked';
                  const details = STATE_DETAILS[state];
                  const StatusIcon = details.icon;

                  return (
                    <div key={lvl.id} className="flex">
                      <button
                        ref={isSelected ? selectedButtonRef : undefined}
                        type="button"
                        role="gridcell"
                        aria-selected={isSelected}
                        aria-label={`Level ${lvl.id}: ${lvl.title}. Concept: ${CONCEPT_LABELS[lvl.topic]}. Status: ${details.label}. ${isByteHere ? 'Byte robot is currently at this level.' : ''} ${isLocked ? 'Locked until previous mission is completed.' : 'Click or press Enter to launch.'}`}
                        onClick={() => {
                          soundEngine.play('click');
                          onSelectLevel(lvl.id);
                          if (!isLocked && isSelected && onLaunchLevel) {
                            onLaunchLevel(lvl.id);
                          }
                        }}
                        onKeyDown={(e) => handleLevelKeyDown(e, lvl, isLocked)}
                        className={`group relative flex w-full flex-col justify-between rounded-xl border-2 p-4 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#38BDF8] bg-[#1D2129] shadow-[0_0_20px_rgba(56,189,248,0.35)] ring-2 ring-[#FFFFFF] ring-offset-2 ring-offset-[#171A20]'
                            : isLocked
                            ? 'border-[#C5C8CE]/15 bg-[#171A20] opacity-70 hover:opacity-90 hover:border-[#C5C8CE]/30'
                            : 'border-[#C5C8CE]/20 bg-[#1D2129] hover:border-[#0076AD]'
                        }`}
                      >
                        {/* Top Row: Level ID & Byte Pin */}
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-xs font-bold tracking-wider text-[#0076AD]">
                            LEVEL {lvl.id}
                          </span>

                          {isByteHere && (
                            <motion.span
                              layoutId={reducedMotion ? undefined : 'byte-2d-indicator'}
                              className="inline-flex items-center gap-1 rounded-md border border-[#22C55E]/60 bg-[#22C55E]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#4ADE80]"
                              aria-label="Byte is standing on this level"
                            >
                              <Bot className="h-3 w-3" aria-hidden="true" />
                              <span>BYTE</span>
                            </motion.span>
                          )}
                        </div>

                        {/* Title & Concept */}
                        <div className="my-2.5">
                          <p className="line-clamp-2 font-display text-sm font-bold text-[#FFFFFF] group-hover:text-[#38BDF8] transition-colors">
                            {lvl.title}
                          </p>
                          <p className="mt-1 font-mono text-[11px] text-[#AEB4BE]">
                            {CONCEPT_LABELS[lvl.topic]}
                          </p>
                        </div>

                        {/* Status Badge with Icon + Readable Text (never color alone) */}
                        <div className="mt-2 flex flex-col gap-2 border-t border-[#C5C8CE]/10 pt-2.5">
                          <span
                            className={`inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${details.badgeClass}`}
                          >
                            <StatusIcon className="h-3 w-3" aria-hidden="true" />
                            <span>{details.label}</span>
                          </span>

                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#38BDF8]">
                            <span>
                              {isLocked ? (
                                <span className="text-[#9CA3AF]">Locked</span>
                              ) : isSelected ? (
                                <span className="inline-flex items-center gap-1 text-[#4ADE80]">
                                  <span>Selected</span>
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                </span>
                              ) : (
                                <span className="text-[#C5C8CE]">Select Mission</span>
                              )}
                            </span>

                            {!isLocked && (
                              <Play className="h-3 w-3 fill-current opacity-70 group-hover:opacity-100" aria-hidden="true" />
                            )}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
