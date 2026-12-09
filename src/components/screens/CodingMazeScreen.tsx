import { lazy, Suspense, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bot,
  Box,
  CheckCircle2,
  Compass,
  Grid3X3,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import { useByteEmotion } from '../../context/ByteEmotionContext';
import { MAZE_LEVELS, WORLDS } from '../../data/worldsAndChallenges';
import { getLevelState } from '../../engine/adaptiveEngine';
import { soundEngine } from '../../audio/soundEngine';
import { Accessible2DMaze } from '../maze/Accessible2DMaze';
import type { LevelState, StudentState } from '../../types/game';

const CodingMaze3D = lazy(() => import('../maze/CodingMaze3D'));

export const MAZE_VIEW_STORAGE_KEY = 'codebreakers_maze_view_mode';

interface CodingMazeScreenProps {
  studentState: StudentState;
  reducedMotion: boolean;
  screenReaderSupport?: boolean;
  simplifiedInstructions?: boolean;
  backgroundAnimations?: boolean;
  decorativeParticles?: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  onSelectMission: (levelId: number) => void;
  onOpenMissionDocs?: (worldId: number, levelId: number) => void;
  onOpenReport: () => void;
  onBackToMenu: () => void;
}

const STATE_LABELS: Record<LevelState, string> = {
  locked: 'Upcoming',
  unlocked: 'Unlocked',
  current: 'Recommended Current',
  recommended: 'Recommended',
  completed: 'Completed',
};

export function CodingMazeScreen({
  studentState,
  reducedMotion,
  screenReaderSupport = false,
  simplifiedInstructions = false,
  backgroundAnimations = true,
  decorativeParticles = true,
  ambientGlow = true,
  nonEssentialMotion = true,
  onSelectMission,
  onOpenMissionDocs,
  onOpenReport,
  onBackToMenu,
}: CodingMazeScreenProps) {
  const { message: byteMessage } = useByteEmotion();
  const recommendedLevelId = studentState.currentLevelId || 1;
  const [selectedLevelId, setSelectedLevelId] =
    useState<number>(recommendedLevelId);
  const [viewMode, setViewMode] = useState<'3d' | '2d'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem(MAZE_VIEW_STORAGE_KEY);
      if (saved === '2d' || saved === '3d') return saved;
    }
    return screenReaderSupport || reducedMotion ? '2d' : '3d';
  });

  const handleSetViewMode = (mode: '3d' | '2d') => {
    setViewMode(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MAZE_VIEW_STORAGE_KEY, mode);
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  useEffect(() => {
    setSelectedLevelId(studentState.currentLevelId || 1);
  }, [studentState.currentLevelId]);

  const selectedLevel =
    MAZE_LEVELS.find((l) => l.id === selectedLevelId) ?? MAZE_LEVELS[0];
  const activeWorld =
    WORLDS.find((w) => w.id === selectedLevel.worldId) ?? WORLDS[0];
  const levelState = getLevelState(selectedLevel.id, studentState);
  const worldLevels = MAZE_LEVELS.filter((l) => l.worldId === activeWorld.id);

  const handleWorldSwitch = (worldId: number) => {
    soundEngine.play('click');
    const world = WORLDS.find((w) => w.id === worldId) ?? WORLDS[0];
    const levelsInWorld = MAZE_LEVELS.filter((l) => l.worldId === world.id);
    const preferred =
      levelsInWorld.find((l) => l.id === studentState.currentLevelId) ??
      levelsInWorld.find((l) =>
        studentState.recommendedLevelIds.includes(l.id)
      ) ??
      levelsInWorld.find(
        (l) => getLevelState(l.id, studentState) !== 'locked'
      ) ??
      levelsInWorld[0];
    if (preferred) {
      setSelectedLevelId(preferred.id);
    }
  };

  const handleSelectNode = (levelId: number) => {
    soundEngine.play('click');
    setSelectedLevelId(levelId);
  };

  const isLocked = levelState === 'locked';
  const isRecommendedState =
    levelState === 'current' || levelState === 'recommended';

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
      className="relative min-h-screen w-full overflow-x-hidden focus:outline-none"
    >
      {/* Top Navigation, Mode Switcher & World Selector Bar */}
      <header
        className={`cb-focus-calm ${
          viewMode === '2d' ? 'sticky top-0' : 'fixed inset-x-0 top-0'
        } z-30 mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 bg-[#171A20]/90 px-4 py-3 sm:px-6 backdrop-blur-md`}
      >
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onBackToMenu();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/95 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Main Menu</span>
        </button>

        {/* User-selectable 2D / 3D Maze View Mode Toggle */}
        <div
          role="group"
          aria-label="Maze display mode"
          className="flex items-center gap-1 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]/95 p-1"
        >
          <button
            type="button"
            aria-pressed={viewMode === '3d'}
            onClick={() => {
              soundEngine.play('toggle');
              handleSetViewMode('3d');
            }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === '3d'
                ? 'bg-[#0076AD] text-[#FFFFFF]'
                : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3D View</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === '2d'}
            onClick={() => {
              soundEngine.play('toggle');
              handleSetViewMode('2d');
            }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              viewMode === '2d'
                ? 'bg-[#0076AD] text-[#FFFFFF]'
                : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Accessible 2D View</span>
          </button>
        </div>

        {/* World Switcher Segmented Bar */}
        <nav
          aria-label="Maze Worlds"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/92 p-1"
        >
          {WORLDS.map((w) => {
            const isActive = w.id === activeWorld.id;
            const hasRecommended =
              (recommendedLevelId >= w.levelRange[0] &&
                recommendedLevelId <= w.levelRange[1]) ||
              studentState.recommendedLevelIds.some(
                (id) => id >= w.levelRange[0] && id <= w.levelRange[1]
              );
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => handleWorldSwitch(w.id)}
                onMouseEnter={() => soundEngine.play('hover')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0076AD] text-[#FFFFFF]'
                    : 'text-[#C5C8CE] hover:text-[#FFFFFF]'
                }`}
              >
                <span>
                  {w.code}: {w.topicLabel}
                </span>
                {hasRecommended && !isActive && (
                  <span
                    className="ml-1.5 inline-block h-2 w-2 rounded-full bg-[#22C55E]"
                    aria-label="Contains recommended level"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onOpenReport();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/95 px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
        >
          <BarChart3 className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Progress Report</span>
        </button>
      </header>

      {/* Viewport Visualization: Either 3D Interactive World OR Accessible 2D Maze */}
      {viewMode === '3d' ? (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-0 flex items-center justify-center bg-[#171A20] text-sm text-[#C5C8CE]">
              Initializing 3D Coding Maze...
            </div>
          }
        >
          <CodingMaze3D
            studentState={studentState}
            selectedLevelId={selectedLevelId}
            activeWorldId={activeWorld.id}
            reducedMotion={reducedMotion}
            backgroundAnimations={backgroundAnimations}
            decorativeParticles={decorativeParticles}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
            onSelectLevel={handleSelectNode}
          />
        </Suspense>
      ) : (
        <div className="relative z-10 w-full py-4">
          <Accessible2DMaze
            studentState={studentState}
            selectedLevelId={selectedLevelId}
            activeWorldId={activeWorld.id}
            reducedMotion={reducedMotion}
            simplifiedInstructions={simplifiedInstructions}
            onSelectLevel={handleSelectNode}
            onLaunchLevel={onSelectMission}
          />
        </div>
      )}

      {/* Bottom Dock: Accessible Level Selection Toolbar and Launch Controls */}
      <section
        aria-label="Selected Maze Mission"
        className={`pointer-events-none z-20 mx-auto w-full max-w-5xl px-4 ${
          viewMode === '2d'
            ? 'sticky bottom-4 pb-4'
            : 'fixed inset-x-0 bottom-4 sm:bottom-6'
        }`}
      >
        <div className="cb-focus-calm pointer-events-auto max-h-[50vh] overflow-y-auto rounded-2xl border border-[#C5C8CE]/20 bg-[#171A20]/96 p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.7)] backdrop-blur-md">
          {/* Quick World Level Strip & Color + Icon Legend */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#C5C8CE]/12 pb-3">
            <div>
              <p className="font-mono text-xs font-semibold text-[#0076AD]">
                {activeWorld.code} · {activeWorld.name}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#C5C8CE]">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-[#22C55E]" aria-hidden="true" />
                  <span>Recommended</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3 w-3 text-[#0076AD]" aria-hidden="true" />
                  <span>Completed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
                  <span>Upcoming / Locked</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedLevelId !== recommendedLevelId && (
                <button
                  type="button"
                  onClick={() => handleSelectNode(recommendedLevelId)}
                  className="rounded-lg border border-[#22C55E]/60 bg-[#22C55E]/15 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#4ADE80] transition-colors hover:bg-[#22C55E]/25 cursor-pointer whitespace-nowrap"
                >
                  Snap Byte to L{recommendedLevelId}
                </button>
              )}

              {/* Semantic level toolbar with arrow-key keyboard navigation & readable status */}
              <div
                role="group"
                aria-label={`${activeWorld.name} levels navigation`}
                className="flex items-center gap-1.5 overflow-x-auto py-1"
              >
                {worldLevels.map((lvl, idx) => {
                  const st = getLevelState(lvl.id, studentState);
                  const selected = lvl.id === selectedLevel.id;
                  const isRec = st === 'recommended' || st === 'current';
                  const isDone = st === 'completed';
                  const isLvlLocked = st === 'locked';

                  return (
                    <button
                      key={lvl.id}
                      id={`maze-dock-level-${lvl.id}`}
                      type="button"
                      aria-label={`Level ${lvl.id}: ${lvl.title} - Status: ${STATE_LABELS[st]}`}
                      aria-current={selected ? 'true' : undefined}
                      onClick={() => handleSelectNode(lvl.id)}
                      onKeyDown={(e) => {
                        let targetLvlId: number | null = null;
                        if (e.key === 'ArrowRight' && idx < worldLevels.length - 1) {
                          e.preventDefault();
                          targetLvlId = worldLevels[idx + 1].id;
                        } else if (e.key === 'ArrowLeft' && idx > 0) {
                          e.preventDefault();
                          targetLvlId = worldLevels[idx - 1].id;
                        } else if (e.key === 'Home' && worldLevels.length > 0) {
                          e.preventDefault();
                          targetLvlId = worldLevels[0].id;
                        } else if (e.key === 'End' && worldLevels.length > 0) {
                          e.preventDefault();
                          targetLvlId = worldLevels[worldLevels.length - 1].id;
                        }
                        if (targetLvlId !== null) {
                          handleSelectNode(targetLvlId);
                          document.getElementById(`maze-dock-level-${targetLvlId}`)?.focus();
                        }
                      }}
                      className={`flex h-9 min-w-10 items-center justify-center gap-1 rounded-lg border-2 px-2.5 font-mono text-xs font-bold transition-all cursor-pointer ${
                        isRec
                          ? 'border-[#22C55E] bg-[#16A34A]/25 text-[#FFFFFF]'
                          : isDone
                          ? 'border-[#0076AD] bg-[#0076AD]/30 text-[#FFFFFF]'
                          : 'border-[#374151] bg-[#1D2129] text-[#9CA3AF] hover:text-[#FFFFFF]'
                      } ${
                        selected
                          ? 'ring-2 ring-[#FFFFFF] ring-offset-2 ring-offset-[#171A20]'
                          : ''
                      }`}
                    >
                      {isDone && (
                        <CheckCircle2 className="h-3 w-3 text-[#38BDF8]" aria-hidden="true" />
                      )}
                      {isRec && (
                        <Sparkles className="h-3 w-3 text-[#4ADE80]" aria-hidden="true" />
                      )}
                      {isLvlLocked && (
                        <Lock className="h-3 w-3 text-[#9CA3AF]" aria-hidden="true" />
                      )}
                      <span>{lvl.id}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Selected Mission Action Row */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <div
                aria-hidden="true"
                className={`hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl border sm:flex ${
                  isRecommendedState
                    ? 'border-[#22C55E]/60 bg-[#22C55E]/15 text-[#4ADE80]'
                    : levelState === 'completed'
                    ? 'border-[#0076AD]/60 bg-[#0076AD]/15 text-[#38BDF8]'
                    : 'border-[#C5C8CE]/20 bg-[#1D2129] text-[#C5C8CE]'
                }`}
              >
                <Bot className="h-6 w-6" />
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-[#0076AD]">
                    Level {selectedLevel.id}
                  </span>
                  <span aria-hidden="true" className="text-[#C5C8CE]/40">
                    ·
                  </span>
                  <span className="font-semibold text-[#FFFFFF]">
                    {activeWorld.topicLabel}
                  </span>
                  <span aria-hidden="true" className="text-[#C5C8CE]/40">
                    ·
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      isRecommendedState
                        ? 'text-[#4ADE80]'
                        : levelState === 'completed'
                        ? 'text-[#38BDF8]'
                        : levelState === 'locked'
                        ? 'text-[#9CA3AF]'
                        : 'text-[#FFFFFF]'
                    }`}
                  >
                    {levelState === 'completed' && (
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {levelState === 'recommended' && (
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {levelState === 'current' && (
                      <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    {levelState === 'locked' && (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{STATE_LABELS[levelState]}</span>
                  </span>
                </div>

                <h2 className="mt-1 font-display text-lg font-bold text-[#FFFFFF] sm:text-xl">
                  {selectedLevel.title}
                </h2>
                <p className="text-xs text-[#C5C8CE] sm:text-sm">
                  {isLocked
                    ? simplifiedInstructions
                      ? 'Finish an earlier open level to unlock this one.'
                      : 'Complete the preceding unlocked mission to open this platform.'
                    : simplifiedInstructions
                    ? selectedLevel.simplifiedSummary ?? selectedLevel.summary
                    : selectedLevel.summary}
                </p>
                {byteMessage ? (
                  <p className="mt-1 text-xs font-semibold text-[#FFFFFF]">
                    Byte: &ldquo;{byteMessage}&rdquo;
                  </p>
                ) : (
                  studentState.adaptiveNotice && (
                    <p className="mt-1 text-xs font-medium text-[#0076AD]">
                      {studentState.adaptiveNotice}
                    </p>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenMissionDocs && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.play('click');
                    onOpenMissionDocs(activeWorld.id, selectedLevel.id);
                  }}
                  onMouseEnter={() => soundEngine.play('hover')}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#0076AD]/50 bg-[#0076AD]/15 px-4 py-3 text-xs font-semibold tracking-wide text-[#E1E4E8] transition-colors hover:border-[#0076AD] hover:bg-[#0076AD]/25 cursor-pointer whitespace-nowrap sm:text-sm"
                >
                  <BookOpen className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                  <span>Mission Docs</span>
                </button>
              )}

              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  if (isLocked) return;
                  soundEngine.play('start');
                  onSelectMission(selectedLevel.id);
                }}
                onMouseEnter={() => !isLocked && soundEngine.play('hover')}
                className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2.5 rounded-xl bg-[#0076AD] px-6 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] disabled:bg-[#1D2129] disabled:text-[#C5C8CE]/50 disabled:shadow-none disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                {isLocked ? (
                  <>
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Locked</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>Launch Mission {selectedLevel.id}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>
    </motion.main>
  );
}
