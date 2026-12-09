import { useEffect } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, BookOpen, Play, Target, Volume2, VolumeX } from 'lucide-react';
import { CONCEPT_LABELS, MAZE_LEVELS, WORLDS } from '../../data/worldsAndChallenges';
import { selectChallengeForLevel } from '../../engine/adaptiveEngine';
import { ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';
import { voiceReader } from '../../services/voiceReader';
import type { AdaptiveChallenge, StudentState } from '../../types/game';

export interface SimplifiedMissionCardData {
  levelId: number;
  levelTitle: string;
  conceptLabel: string;
  objective: string;
  mainAction: string;
  byteGreeting: string;
}

export function buildSimplifiedMissionSummary(
  levelId: number,
  challenge?: AdaptiveChallenge | null,
  simplifiedInstructions = false
): SimplifiedMissionCardData {
  const levelMeta = MAZE_LEVELS.find((l) => l.id === levelId) ?? MAZE_LEVELS[0];
  const conceptLabel = CONCEPT_LABELS[challenge?.concept ?? levelMeta.topic];
  const objective = simplifiedInstructions
    ? challenge?.simplifiedTaskDescription ??
      levelMeta.simplifiedSummary ??
      challenge?.simplifiedPrompt ??
      levelMeta.summary
    : challenge?.taskDescription ??
      levelMeta.summary ??
      challenge?.prompt ??
      levelMeta.simplifiedSummary ??
      '';

  const mainAction =
    'Pick 3D code cubes with Byte, click where to place them on the platform, and run your code.';

  const byteGreeting = `"Let's solve Level ${levelId} together! Pick our first cube once we enter."`;

  return {
    levelId,
    levelTitle: challenge?.title ?? levelMeta.title,
    conceptLabel,
    objective,
    mainAction,
    byteGreeting,
  };
}

interface SimplifiedMissionCardProps {
  data: SimplifiedMissionCardData;
  reducedMotion: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  primaryLabel: string;
  onPrimaryAction: () => void;
  onSecondaryAction?: () => void;
  secondaryLabel?: string;
  headingId?: string;
}

export function SimplifiedMissionCard({
  data,
  reducedMotion,
  ambientGlow = true,
  nonEssentialMotion = true,
  primaryLabel,
  onPrimaryAction,
  onSecondaryAction,
  secondaryLabel,
  headingId,
}: SimplifiedMissionCardProps) {
  return (
    <div className="rounded-2xl border border-[#0076AD]/50 bg-[#1D2129]/95 p-4 sm:p-5 shadow-[0_22px_56px_rgba(0,0,0,0.65)]">
      {/* 1. Level Name + 2. Programming Concept */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C5C8CE]/15 pb-3">
        <div>
          <p className="font-mono text-xs font-bold tracking-wider text-[#38BDF8] uppercase">
            LEVEL {String(data.levelId).padStart(2, '0')} · {data.conceptLabel}
          </p>
          <h1 id={headingId} className="mt-0.5 font-display text-lg font-bold text-[#FFFFFF] sm:text-xl">
            {data.levelTitle}
          </h1>
        </div>
        <div className="text-left sm:text-right">
          <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
            Concept
          </span>
          <span className="font-display text-xs sm:text-sm font-bold text-[#7DD3FC]">
            {data.conceptLabel}
          </span>
        </div>
      </div>

      {/* 3. Short Objective */}
      <div className="mt-3 space-y-2.5">
        <div className="rounded-xl border border-[#0076AD]/35 bg-[#171A20] p-3 sm:p-3.5">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
            <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Mission Objective</span>
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#E1E4E8] sm:text-sm">
            {data.objective}
          </p>
        </div>

        {/* 4. One Short Main Action Instruction */}
        <div className="rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/80 p-3 sm:p-3.5">
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC]">
            How to Play
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-[#C5C8CE]">
            {data.mainAction}
          </p>
        </div>

        {/* Optional Short Byte Intro */}
        <div className="flex items-center gap-3 rounded-xl border border-[#C5C8CE]/12 bg-[#141821] px-3.5 py-2.5">
          <ByteMascot
            size="sm"
            emotion="HAPPY"
            floating={nonEssentialMotion}
            reducedMotion={reducedMotion}
            showHalo={ambientGlow}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
          />
          <p className="text-xs font-medium text-[#E1E4E8]">
            {data.byteGreeting}
          </p>
        </div>
      </div>

      {/* Clear Action Footer */}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        {onSecondaryAction && secondaryLabel ? (
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onSecondaryAction();
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-4 py-2 text-xs sm:text-sm font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
            <span>{secondaryLabel}</span>
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onPrimaryAction();
          }}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-6 py-2.5 font-display text-xs sm:text-sm font-bold text-[#FFFFFF] shadow-[0_10px_28px_rgba(0,118,173,0.45)] hover:bg-[#0088C7] cursor-pointer"
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>{primaryLabel}</span>
        </button>
      </div>
    </div>
  );
}

interface MissionSummaryScreenProps {
  levelId: number;
  studentState: StudentState;
  reducedMotion: boolean;
  screenReaderSupport: boolean;
  simplifiedInstructions: boolean;
  ambientGlow: boolean;
  nonEssentialMotion: boolean;
  onStartMission: () => void;
  onReviewConcepts: (worldId: number) => void;
  onBackToMaze: () => void;
}

export function MissionSummaryScreen({
  levelId,
  studentState,
  reducedMotion,
  screenReaderSupport,
  simplifiedInstructions,
  ambientGlow,
  nonEssentialMotion,
  onStartMission,
  onReviewConcepts,
  onBackToMaze,
}: MissionSummaryScreenProps) {
  const challenge = selectChallengeForLevel(levelId, studentState);
  const levelMeta = MAZE_LEVELS.find((l) => l.id === levelId) ?? MAZE_LEVELS[0];
  const worldMeta = WORLDS.find((w) => w.id === levelMeta.worldId) ?? WORLDS[0];
  const summaryData = buildSimplifiedMissionSummary(
    levelId,
    challenge,
    simplifiedInstructions
  );
  const readerMuted = voiceReader.isMuted();

  useEffect(() => {
    if (!screenReaderSupport) return;
    const text = `Mission Summary. Level ${summaryData.levelId}: ${summaryData.levelTitle}. Concept: ${summaryData.conceptLabel}. Objective: ${summaryData.objective}. ${summaryData.mainAction}. Select Start Mission to begin.`;
    voiceReader.announce(`mission-summary:${levelId}`, text, { dedupeWindowMs: 1800 });
  }, [levelId, screenReaderSupport, summaryData]);

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -10 }}
      transition={{ duration: reducedMotion ? 0.12 : 0.24 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-4 py-6 sm:px-8 sm:py-10 focus:outline-none"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            voiceReader.stop();
            onBackToMaze();
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/25 bg-[#1D2129]/90 px-4 py-2 text-sm font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Coding Maze</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#7DD3FC]">
            {worldMeta.code} · {worldMeta.name}
          </span>
          {screenReaderSupport && (
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                voiceReader.setMuted(!voiceReader.isMuted());
              }}
              aria-label={readerMuted ? 'Unmute speech' : 'Mute speech'}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-3 py-1.5 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
            >
              {readerMuted ? (
                <VolumeX className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
              )}
              <span>{readerMuted ? 'Unmute Reader' : 'Stop Speech'}</span>
            </button>
          )}
        </div>
      </div>

      <SimplifiedMissionCard
        data={summaryData}
        reducedMotion={reducedMotion}
        ambientGlow={ambientGlow}
        nonEssentialMotion={nonEssentialMotion}
        primaryLabel="Start Mission"
        onPrimaryAction={() => {
          voiceReader.stop();
          onStartMission();
        }}
        secondaryLabel="Concept Guide"
        onSecondaryAction={() => {
          voiceReader.stop();
          onReviewConcepts(worldMeta.id);
        }}
      />
    </motion.main>
  );
}
