import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Compass,
  Flame,
  History,
  Lock,
  Play,
  RotateCcw,
  Square,
  Table2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { getDisplayFirstName } from '../../context/ByteEmotionContext';
import {
  CONCEPT_LABELS,
  MAZE_LEVELS,
  WORLDS,
} from '../../data/worldsAndChallenges';
import { getLevelState } from '../../engine/adaptiveEngine';
import {
  buildProgressVoiceContext,
  computeStudentProgressSummary,
} from '../../engine/progressMetrics';
import { voiceReader } from '../../services/voiceReader';
import { soundEngine } from '../../audio/soundEngine';
import type {
  ByteEmotion,
  ConceptId,
  StudentState,
  UserProfile,
} from '../../types/game';

interface ProgressReportScreenProps {
  user?: UserProfile | null;
  studentState: StudentState;
  reducedMotion: boolean;
  screenReaderSupport?: boolean;
  simplifiedInstructions?: boolean;
  onJumpToMission: (levelId: number) => void;
  onBackToMaze: () => void;
  onRetakePlacement: () => void;
}

const CONCEPTS: ConceptId[] = ['variables', 'conditions', 'loops', 'functions'];

function buildByteReportSummary(
  firstName: string,
  totalCompleted: number,
  totalLevels: number,
  overallPct: number,
  currentLevelId: number,
  currentMissionLabel: string,
  strongest: ConceptId,
  weakest: ConceptId,
  conceptMastery: Record<ConceptId, number>,
  totalAttempts: number,
  simplified: boolean
): { emotion: ByteEmotion; headline: string; body: string } {
  if (totalCompleted === 0 && totalAttempts === 0) {
    return {
      emotion: 'HAPPY',
      headline: simplified
        ? `Hi ${firstName}! You are on Level ${currentLevelId}.`
        : `Hey ${firstName}! 👋 You're currently at Level ${currentLevelId}. Let's see how far you've come!`,
      body: simplified
        ? `Start your first mission in ${currentMissionLabel} (Level ${currentLevelId}) to record your progress.`
        : `You're right at the starting gate of ${currentMissionLabel} (Level ${currentLevelId}). Launch your first mission in the Coding Maze and I'll track every milestone and mastery gain with you!`,
    };
  }

  if (totalCompleted >= totalLevels) {
    return {
      emotion: 'PROUD',
      headline: simplified
        ? `Hi ${firstName}! You finished all ${totalLevels} levels!`
        : `Hey ${firstName}! 👋 You're currently at Level ${currentLevelId}. Let's see how far you've come!`,
      body: simplified
        ? `Great job! You finished 100% of levels. Top skill: ${CONCEPT_LABELS[strongest]} (${conceptMastery[strongest]}%).`
        : `Incredible work — 100% of all ${totalLevels} CODEBREAKERS levels are complete! Your mastery shines brightest in ${CONCEPT_LABELS[strongest]} (${conceptMastery[strongest]}%). Feel free to replay any mission for extra mastery polish.`,
    };
  }

  if (overallPct >= 60) {
    return {
      emotion: 'PROUD',
      headline: simplified
        ? `Hi ${firstName}! You are on Level ${currentLevelId}.`
        : `Hey ${firstName}! 👋 You're currently at Level ${currentLevelId}. Let's see how far you've come!`,
      body: simplified
        ? `You finished ${totalCompleted} of ${totalLevels} levels (${overallPct}%). Best topic: ${CONCEPT_LABELS[strongest]} (${conceptMastery[strongest]}%). Next practice: ${CONCEPT_LABELS[weakest]} (${conceptMastery[weakest]}%).`
        : `You've cleared ${totalCompleted} of ${totalLevels} levels (${overallPct}% overall), with ${CONCEPT_LABELS[strongest]} leading at ${conceptMastery[strongest]}%. Next up: ${currentMissionLabel} at Level ${currentLevelId}—and a little extra focus on ${CONCEPT_LABELS[weakest]} (${conceptMastery[weakest]}%) will keep your streak unstoppable.`,
    };
  }

  return {
    emotion: 'HAPPY',
    headline: simplified
      ? `Hi ${firstName}! You are on Level ${currentLevelId}.`
      : `Hey ${firstName}! 👋 You're currently at Level ${currentLevelId}. Let's see how far you've come!`,
    body: simplified
      ? `You finished ${totalCompleted} of ${totalLevels} levels (${overallPct}%). Best topic: ${CONCEPT_LABELS[strongest]} (${conceptMastery[strongest]}%). Try Level ${currentLevelId} to practice ${CONCEPT_LABELS[weakest]} (${conceptMastery[weakest]}%).`
      : `Great momentum so far — you've completed ${totalCompleted} of ${totalLevels} levels (${overallPct}%). Your strongest skill right now is ${CONCEPT_LABELS[strongest]} (${conceptMastery[strongest]}%), and tackling Level ${currentLevelId} in ${currentMissionLabel} will build up ${CONCEPT_LABELS[weakest]} (${conceptMastery[weakest]}%).`,
  };
}

export function ProgressReportScreen({
  user,
  studentState,
  reducedMotion,
  screenReaderSupport = false,
  simplifiedInstructions = false,
  onJumpToMission,
  onBackToMaze,
  onRetakePlacement,
}: ProgressReportScreenProps) {
  const [showMasteryTable, setShowMasteryTable] = useState(false);
  const [showTimelineTable, setShowTimelineTable] = useState(false);
  const [isSpeechMuted, setIsSpeechMuted] = useState<boolean>(() =>
    voiceReader.isMuted()
  );
  const [srStatusMessage, setSrStatusMessage] = useState('');

  const firstName = getDisplayFirstName(user?.fullName);

  const summary = computeStudentProgressSummary(studentState);
  const {
    totalMissions: totalLevels,
    completedCount: totalCompleted,
    completionPct: overallProgressPct,
    strongestConcept,
    weakestConcept,
    learningStreak,
    accuracyPct,
    achievements,
    earnedAchievements,
    recentAttempts,
    masteredConcepts,
    conceptsNeedingImprovement,
  } = summary;

  const validLevelIds = new Set(MAZE_LEVELS.map((l) => l.id));
  const completedSet = new Set(
    (studentState.completedLevelIds ?? []).filter((id) => validLevelIds.has(id))
  );

  const attempts = Array.isArray(studentState.attemptsHistory)
    ? studentState.attemptsHistory
    : [];
  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;

  const currentLevel =
    MAZE_LEVELS.find((l) => l.id === studentState.currentLevelId) ??
    MAZE_LEVELS[0];
  const currentWorld =
    WORLDS.find((w) => w.id === currentLevel.worldId) ?? WORLDS[0];

  const conceptMastery: Record<ConceptId, number> = {
    variables: studentState.conceptMastery?.variables ?? 0,
    conditions: studentState.conceptMastery?.conditions ?? 0,
    loops: studentState.conceptMastery?.loops ?? 0,
    functions: studentState.conceptMastery?.functions ?? 0,
  };
  const conceptDifficulty = studentState.conceptDifficulty ?? {
    variables: 1,
    conditions: 1,
    loops: 1,
    functions: 1,
  };

  useEffect(() => {
    const unsubMute = voiceReader.subscribeMuted((muted) =>
      setIsSpeechMuted(muted)
    );
    return () => unsubMute();
  }, []);

  // Auto-announce Student Progress summary when Screen Reader Support is enabled
  useEffect(() => {
    if (!screenReaderSupport) return;
    const ctx = buildProgressVoiceContext(studentState);
    const introText = `Student Progress Report loaded. Currently at Level ${ctx.currentLevelId} in ${ctx.currentWorldName}. Overall completion ${ctx.overallProgressPct} percent, ${ctx.completedCount} of ${ctx.totalMissions} missions complete. ${ctx.achievementsSummary} ${ctx.recommendedSummary}`;
    setSrStatusMessage(introText);
    voiceReader.announce(
      `progress:overview:${ctx.completedCount}:${ctx.currentLevelId}`,
      introText,
      { dedupeWindowMs: 2500 }
    );
  }, [screenReaderSupport, studentState]);

  const jumpToSectionHeading = (headingId: string, label: string) => {
    soundEngine.play('click');
    if (typeof document !== 'undefined') {
      const target = document.getElementById(headingId);
      if (target) {
        target.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
        if (typeof target.focus === 'function') {
          target.focus({ preventScroll: true });
        }
      }
    }
    const msg = `Moved to section: ${label}.`;
    setSrStatusMessage(msg);
    if (screenReaderSupport) {
      voiceReader.announce(`progress:jump:${headingId}`, msg, {
        dedupeWindowMs: 800,
      });
    }
  };

  const missionProgress = WORLDS.map((world) => {
    const levelsInMission = MAZE_LEVELS.filter((l) => l.worldId === world.id);
    const totalInMission = levelsInMission.length;
    const completedInMission = levelsInMission.filter((l) =>
      completedSet.has(l.id)
    ).length;
    const missionPct =
      totalInMission > 0
        ? Math.round((completedInMission / totalInMission) * 100)
        : 0;
    const isCurrentMission = currentWorld.id === world.id;

    return {
      world,
      missionTitle: `${world.topicLabel} Mission`,
      completedInMission,
      totalInMission,
      missionPct,
      isCurrentMission,
    };
  });

  const byteSummary = buildByteReportSummary(
    firstName,
    totalCompleted,
    totalLevels,
    overallProgressPct,
    currentLevel.id,
    `${currentWorld.topicLabel} Mission`,
    strongestConcept,
    weakestConcept,
    conceptMastery,
    totalAttempts,
    simplifiedInstructions
  );

  const masteryChartData = CONCEPTS.map((c) => ({
    concept: CONCEPT_LABELS[c],
    mastery: conceptMastery[c],
    tier: conceptDifficulty[c],
  }));

  const timelineData = attempts.map((att, index) => ({
    attempt: `#${index + 1}`,
    overallMastery: att.overallMasteryAfter,
    conceptMastery: att.masteryAfter,
    label: `L${att.levelId} (${CONCEPT_LABELS[att.concept]})`,
  }));

  const masterySummaryText = simplifiedInstructions
    ? `Highest topic is ${CONCEPT_LABELS[strongestConcept]} at ${conceptMastery[strongestConcept]}%. Lowest topic is ${CONCEPT_LABELS[weakestConcept]} at ${conceptMastery[weakestConcept]}%.`
    : `Bar chart comparing current mastery across all 4 topics: ${CONCEPT_LABELS[strongestConcept]} leads at ${conceptMastery[strongestConcept]}%, while ${CONCEPT_LABELS[weakestConcept]} is at ${conceptMastery[weakestConcept]}%.`;

  const timelineSummaryText =
    timelineData.length >= 2
      ? simplifiedInstructions
        ? `Across ${timelineData.length} attempts, overall mastery moved from ${timelineData[0].overallMastery}% to ${timelineData[timelineData.length - 1].overallMastery}%.`
        : `Area chart tracking ${timelineData.length} recorded challenge attempts: overall mastery started at ${timelineData[0].overallMastery}% on ${timelineData[0].label} and stands at ${timelineData[timelineData.length - 1].overallMastery}% after ${timelineData[timelineData.length - 1].label}.`
      : simplifiedInstructions
      ? 'Finish 2 challenges in the maze to see your progress graph.'
      : 'No timeline curve available yet because at least 2 recorded challenge attempts are required.';

  const misconceptionEntries = Object.entries(
    studentState.misconceptionCounts ?? {}
  );

  const recommendedMissions = (studentState.recommendedLevelIds ?? [currentLevel.id])
    .map((id) => MAZE_LEVELS.find((l) => l.id === id))
    .filter((lvl): lvl is NonNullable<typeof lvl> => Boolean(lvl));

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.3 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-6 py-8 sm:px-10 focus:outline-none"
    >
      {/* Polite Live Region for state & navigation updates */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {srStatusMessage}
      </div>

      {/* Top Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onBackToMaze();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-4 py-2 text-sm font-medium text-[#E1E4E8] transition-colors hover:border-[#0076AD] cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
          <span>Back to Coding Maze</span>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              onRetakePlacement();
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-3.5 py-2 text-xs font-semibold text-[#AEB4BE] transition-colors hover:border-[#0076AD] hover:text-[#E1E4E8] cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
            <span>Retake Placement</span>
          </button>
          <span className="font-display text-sm font-bold tracking-[0.14em] text-[#0076AD]">
            STUDENT PROGRESS REPORT
          </span>
        </div>
      </div>

      {/* Runtime Narration Control Bar (Session-only Stop / Mute without altering saved Accessibility setting) */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#0076AD]/35 bg-[#1D2129]/92 px-4 py-3">
        <div>
          <p className="text-xs font-bold text-[#FFFFFF]">
            Built-in Speech Narration {screenReaderSupport ? '(Auto-Enabled)' : '(On Demand)'}
          </p>
          <p className="text-[11px] text-[#AEB4BE]">
            Stop or Mute only pauses CODEBREAKERS in-app narration for this session — your saved Accessibility preference and OS screen reader (NVDA, JAWS, VoiceOver) stay unchanged.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              voiceReader.readCurrentScreen(
                'PROGRESS_REPORT',
                buildProgressVoiceContext(studentState)
              );
            }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#0076AD] px-3 py-1.5 text-xs font-bold text-[#FFFFFF] hover:bg-[#0088C7] cursor-pointer"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Read Summary</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('click');
              voiceReader.stop();
              setSrStatusMessage('Stopped built-in speech narration.');
            }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/35 px-3 py-1.5 text-xs font-semibold text-red-200 hover:border-red-500 cursor-pointer"
          >
            <Square className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Stop Speech</span>
          </button>
          <button
            type="button"
            aria-pressed={isSpeechMuted}
            onClick={() => {
              soundEngine.play('click');
              const nextMuted = !isSpeechMuted;
              voiceReader.setMuted(nextMuted);
              setSrStatusMessage(
                nextMuted
                  ? 'Built-in app narration muted for this session.'
                  : 'Built-in app narration unmuted.'
              );
            }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              isSpeechMuted
                ? 'border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FDE68A]'
                : 'border-[#C5C8CE]/25 bg-[#171A20] text-[#E1E4E8] hover:border-[#0076AD]'
            }`}
          >
            {isSpeechMuted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
            )}
            <span>{isSpeechMuted ? 'Unmute Speech' : 'Mute Speech'}</span>
          </button>
        </div>
      </div>

      {/* Semantic Section Jump Navigation */}
      <nav
        aria-label="Progress report sections"
        className="mb-6 flex flex-wrap items-center gap-2 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20]/90 p-2"
      >
        {[
          { id: 'progress-overview-heading', label: 'Overview' },
          { id: 'progress-worlds-heading', label: 'World Progress' },
          { id: 'progress-achievements-heading', label: 'Achievements' },
          { id: 'progress-insights-heading', label: 'Learning Insights' },
          { id: 'progress-recent-heading', label: 'Recent Results' },
          { id: 'progress-missions-heading', label: 'Mission List' },
          { id: 'progress-recommended-heading', label: 'Next Recommended' },
        ].map((sec) => (
          <button
            key={sec.id}
            type="button"
            onClick={() => jumpToSectionHeading(sec.id, sec.label)}
            className="min-h-8 rounded-lg border border-[#C5C8CE]/15 bg-[#1D2129] px-3 py-1 text-xs font-semibold text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
          >
            {sec.label}
          </button>
        ))}
      </nav>

      {/* Overview Section */}
      <section aria-labelledby="progress-overview-heading" className="mb-8">
        <div className="mb-6 flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 sm:flex-row sm:items-center">
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <ByteMascot
              size="md"
              emotion={byteSummary.emotion}
              floating
              reducedMotion={reducedMotion}
              showHalo
            />
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0076AD]">
                Byte&apos;s Personalized Progress Check-In
              </p>
              <h1
                id="progress-overview-heading"
                tabIndex={-1}
                className="mt-1 font-display text-xl font-bold text-[#E1E4E8] sm:text-2xl focus:outline-none"
              >
                {byteSummary.headline}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C5C8CE]">
                {byteSummary.body}
              </p>
            </div>
          </div>

          <div className="shrink-0 rounded-xl border border-[#0076AD]/35 bg-[#171A20] px-4 py-3 text-left sm:text-right">
            <p className="text-xs font-semibold tracking-wider text-[#0076AD]">
              Current Level &amp; Mission
            </p>
            <p className="mt-1 font-display text-lg font-bold text-[#E1E4E8]">
              Level {currentLevel.id}
            </p>
            <p className="text-xs text-[#AEB4BE]">
              {currentWorld.topicLabel} Mission · {currentWorld.code}
            </p>
          </div>
        </div>

        {/* KPI Summary Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#0076AD]/35 bg-[#1D2129]/92 p-5">
            <p className="text-xs font-medium text-[#AEB4BE]">
              Your Overall Game Progress
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#E1E4E8]">
              {overallProgressPct}%
            </p>
            <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#171A20]">
              <div
                className="h-full rounded-full bg-[#0076AD] transition-all duration-300"
                style={{
                  width: `${overallProgressPct > 0 ? Math.max(4, overallProgressPct) : 0}%`,
                }}
              />
            </div>
            <p className="mt-2 text-[11px] text-[#858D99]">
              Your Overall Game Progress: {overallProgressPct}%
            </p>
          </div>

          <div className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-5">
            <p className="text-xs font-medium text-[#AEB4BE]">
              Completed Missions
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-[#E1E4E8]">
              {totalCompleted}{' '}
              <span className="text-base font-normal text-[#858D99]">
                / {totalLevels}
              </span>
            </p>
            <p className="mt-2 text-xs text-[#AEB4BE]">
              Unlocked: {(studentState.unlockedLevelIds ?? [1]).length} of {totalLevels} missions
            </p>
          </div>

          <div className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-5">
            <p className="text-xs font-medium text-[#AEB4BE]">
              Accuracy &amp; Learning Streak
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <p className="font-display text-3xl font-bold tabular-nums text-[#E1E4E8]">
                {accuracyPct !== null ? `${accuracyPct}%` : '—'}
              </p>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/30 bg-[#0076AD]/15 px-2 py-0.5 font-mono text-xs font-semibold text-[#7DD3FC]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{learningStreak} streak</span>
              </span>
            </div>
            <p className="mt-2 text-xs text-[#AEB4BE]">
              {totalAttempts > 0
                ? `${correctAttempts} correct of ${totalAttempts} attempts`
                : 'No challenge attempts recorded yet'}
            </p>
          </div>

          <div className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-5">
            <p className="text-xs font-medium text-[#AEB4BE]">
              Strongest &amp; Focus Area
            </p>
            <p className="mt-2 text-base font-bold text-[#C5C8CE]">
              Top: {CONCEPT_LABELS[strongestConcept]} (
              <span className="font-mono tabular-nums text-[#0076AD]">
                {conceptMastery[strongestConcept]}%
              </span>
              )
            </p>
            <p className="mt-1 text-xs text-[#AEB4BE]">
              Focus: {CONCEPT_LABELS[weakestConcept]} (
              <span className="font-mono tabular-nums text-[#C5C8CE]">
                {conceptMastery[weakestConcept]}%
              </span>
              )
            </p>
          </div>
        </div>
      </section>

      {/* World / Mission-by-Mission Progress */}
      <section
        aria-labelledby="progress-worlds-heading"
        className="mb-8 rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="progress-worlds-heading"
              tabIndex={-1}
              className="font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
            >
              Mission-by-Mission Progress
            </h2>
            <p className="mt-0.5 text-xs text-[#858D99]">
              Completion breakdown across all four CODEBREAKERS programming worlds.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0076AD]">
            {totalCompleted} / {totalLevels} Total Levels
          </span>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {missionProgress.map(
            ({
              world,
              missionTitle,
              completedInMission,
              totalInMission,
              missionPct,
              isCurrentMission,
            }) => {
              const isDone = missionPct === 100;
              return (
                <div
                  key={world.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isDone
                      ? 'border-[#22C55E]/45 bg-[#171A20]'
                      : isCurrentMission
                      ? 'border-[#0076AD]/55 bg-[#171A20]'
                      : 'border-[#C5C8CE]/12 bg-[#171A20]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-[#0076AD]">
                        {world.code} · {world.name}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#E1E4E8]">
                        {missionTitle} – {missionPct}% Completed
                      </h3>
                    </div>

                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-mono text-xs font-bold ${
                        isDone
                          ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'bg-[#0076AD]/15 text-[#C5C8CE]'
                      }`}
                    >
                      {isDone && (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {completedInMission}/{totalInMission}
                      </span>
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-valuenow={missionPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${missionTitle} completion`}
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#1D2129]"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isDone ? 'bg-[#22C55E]' : 'bg-[#0076AD]'
                      }`}
                      style={{
                        width: `${missionPct > 0 ? Math.max(4, missionPct) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* Earned Achievements & Badges */}
      <section
        aria-labelledby="progress-achievements-heading"
        className="mb-8 rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
            <h2
              id="progress-achievements-heading"
              tabIndex={-1}
              className="font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
            >
              Achievements &amp; Badges
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0076AD]">
            {earnedAchievements.length} / {achievements.length} Earned
          </span>
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {achievements.map((badge) => (
            <li
              key={badge.id}
              className={`rounded-xl border p-3.5 ${
                badge.earned
                  ? 'border-[#22C55E]/45 bg-[#171A20]'
                  : 'border-[#C5C8CE]/12 bg-[#171A20]/60 opacity-75'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-[#FFFFFF]">{badge.title}</p>
                <span
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                    badge.earned
                      ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                      : 'bg-[#1D2129] text-[#858D99]'
                  }`}
                >
                  {badge.earned ? 'Earned' : 'Locked'}
                </span>
              </div>
              <p className="mt-1 text-xs text-[#AEB4BE]">{badge.description}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Charts Grid */}
      <div className="mb-8 grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Mastery Score per Concept */}
        <figure
          role="region"
          aria-labelledby="chart-mastery-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="chart-mastery-heading"
                className="font-display text-lg font-bold text-[#E1E4E8]"
              >
                Mastery Score per Concept
              </h2>
              <p className="mt-1 text-xs text-[#858D99]">
                {simplifiedInstructions
                  ? 'Shows your score (0% to 100%) in each coding topic.'
                  : 'Live concept mastery (0–100%) combined from placement and maze missions.'}
              </p>
            </div>
            <button
              type="button"
              aria-expanded={showMasteryTable}
              aria-controls="mastery-data-table-container"
              onClick={() => {
                soundEngine.play('toggle');
                const next = !showMasteryTable;
                setShowMasteryTable(next);
                const msg = next
                  ? 'Concept mastery data table opened.'
                  : 'Concept mastery data table collapsed.';
                setSrStatusMessage(msg);
                if (screenReaderSupport) {
                  voiceReader.announce('progress:mastery-table', msg, {
                    dedupeWindowMs: 600,
                  });
                }
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-1.5 text-xs font-semibold text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
            >
              <Table2 className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
              <span>{showMasteryTable ? 'Hide Data Table' : 'View Data Table'}</span>
            </button>
          </div>

          <figcaption className="mt-3 rounded-lg border border-[#C5C8CE]/10 bg-[#171A20]/70 px-3 py-2 text-xs leading-relaxed text-[#AEB4BE]">
            {masterySummaryText}
          </figcaption>

          <div aria-hidden="true" className="mt-5 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={masteryChartData}
                margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="rgba(197,200,206,0.12)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="concept"
                  stroke="#858D99"
                  tick={{ fill: '#AEB4BE', fontSize: 12 }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#858D99"
                  tick={{ fill: '#AEB4BE', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(0, 118, 173, 0.12)' }}
                  contentStyle={{
                    backgroundColor: '#171A20',
                    borderColor: '#0076AD',
                    borderRadius: '10px',
                    color: '#E1E4E8',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="mastery"
                  name="Mastery %"
                  fill="#0076AD"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Accessible Data Table Alternative */}
          <div
            id="mastery-data-table-container"
            className={
              showMasteryTable
                ? 'mt-5 overflow-x-auto rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]'
                : 'sr-only'
            }
          >
            <table className="w-full text-left text-xs text-[#E1E4E8]">
              <caption
                className={
                  showMasteryTable
                    ? 'border-b border-[#C5C8CE]/15 px-4 py-2.5 text-left font-semibold text-[#C5C8CE]'
                    : 'sr-only'
                }
              >
                Mastery score and adaptive difficulty tier per programming concept
              </caption>
              <thead>
                <tr className="border-b border-[#C5C8CE]/15 bg-[#1D2129]/80 text-[#AEB4BE]">
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Concept
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Mastery Score
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">
                    Adaptive Tier
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#C5C8CE]/10">
                {masteryChartData.map((row) => (
                  <tr key={row.concept}>
                    <th scope="row" className="px-4 py-2.5 font-semibold text-[#FFFFFF]">
                      {row.concept}
                    </th>
                    <td className="px-4 py-2.5 font-mono tabular-nums">{row.mastery}%</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums">Tier {row.tier}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>

        {/* Learning Progress Over Time */}
        <figure
          role="region"
          aria-labelledby="chart-timeline-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2
                id="chart-timeline-heading"
                className="font-display text-lg font-bold text-[#E1E4E8]"
              >
                Learning Progress Over Time
              </h2>
              <p className="mt-1 text-xs text-[#858D99]">
                {simplifiedInstructions
                  ? 'Shows how your overall score changed after each challenge.'
                  : 'Tracks overall mastery after each recorded challenge submission.'}
              </p>
            </div>
            {timelineData.length > 0 && (
              <button
                type="button"
                aria-expanded={showTimelineTable}
                aria-controls="timeline-data-table-container"
                onClick={() => {
                  soundEngine.play('toggle');
                  const next = !showTimelineTable;
                  setShowTimelineTable(next);
                  const msg = next
                    ? 'Timeline progress data table opened.'
                    : 'Timeline progress data table collapsed.';
                  setSrStatusMessage(msg);
                  if (screenReaderSupport) {
                    voiceReader.announce('progress:timeline-table', msg, {
                      dedupeWindowMs: 600,
                    });
                  }
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-3 py-1.5 text-xs font-semibold text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
              >
                <Table2 className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
                <span>{showTimelineTable ? 'Hide Data Table' : 'View Data Table'}</span>
              </button>
            )}
          </div>

          <figcaption className="mt-3 rounded-lg border border-[#C5C8CE]/10 bg-[#171A20]/70 px-3 py-2 text-xs leading-relaxed text-[#AEB4BE]">
            {timelineSummaryText}
          </figcaption>

          {timelineData.length >= 2 ? (
            <div aria-hidden="true" className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={timelineData}
                  margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="rgba(197,200,206,0.12)"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="attempt"
                    stroke="#858D99"
                    tick={{ fill: '#AEB4BE', fontSize: 12 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    stroke="#858D99"
                    tick={{ fill: '#AEB4BE', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#171A20',
                      borderColor: '#0076AD',
                      borderRadius: '10px',
                      color: '#E1E4E8',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="overallMastery"
                    name="Overall Mastery %"
                    stroke="#0076AD"
                    strokeWidth={2.5}
                    fill="rgba(0, 118, 173, 0.28)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-5 flex h-64 flex-col items-center justify-center rounded-xl border border-[#C5C8CE]/12 bg-[#171A20] p-6 text-center">
              <p className="text-sm font-semibold text-[#C5C8CE]">
                {simplifiedInstructions
                  ? 'Finish 2 challenges to unlock this chart'
                  : 'Not enough attempts yet to plot a timeline'}
              </p>
              <p className="mt-1.5 max-w-sm text-xs text-[#858D99]">
                {simplifiedInstructions
                  ? 'Complete at least 2 challenges in the Coding Maze and your progress chart will appear here.'
                  : 'Complete at least 2 challenge attempts inside the Coding Maze to visualize your real mastery trajectory over time.'}
              </p>
            </div>
          )}

          {/* Accessible Data Table Alternative */}
          {timelineData.length > 0 && (
            <div
              id="timeline-data-table-container"
              className={
                showTimelineTable
                  ? 'mt-5 max-h-64 overflow-auto rounded-xl border border-[#C5C8CE]/20 bg-[#171A20]'
                  : 'sr-only'
              }
            >
              <table className="w-full text-left text-xs text-[#E1E4E8]">
                <caption
                  className={
                    showTimelineTable
                      ? 'border-b border-[#C5C8CE]/15 px-4 py-2.5 text-left font-semibold text-[#C5C8CE]'
                      : 'sr-only'
                  }
                >
                  Chronological challenge attempts and overall mastery progression
                </caption>
                <thead>
                  <tr className="border-b border-[#C5C8CE]/15 bg-[#1D2129]/80 text-[#AEB4BE]">
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Attempt
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Level &amp; Concept
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Overall Mastery
                    </th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">
                      Topic Mastery
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#C5C8CE]/10">
                  {timelineData.map((row) => (
                    <tr key={row.attempt}>
                      <th scope="row" className="px-4 py-2.5 font-mono font-semibold text-[#FFFFFF]">
                        {row.attempt}
                      </th>
                      <td className="px-4 py-2.5">{row.label}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.overallMastery}%
                      </td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">
                        {row.conceptMastery}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </figure>
      </div>

      {/* Learning Insights (Mastered Concepts, Concepts Needing Improvement, Misconceptions) + Recent Mission Results */}
      <div className="mb-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section
          aria-labelledby="progress-insights-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 lg:col-span-6"
        >
          <h2
            id="progress-insights-heading"
            tabIndex={-1}
            className="font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
          >
            Learning Insights
          </h2>
          <p className="mt-1 text-xs text-[#858D99]">
            {simplifiedInstructions
              ? 'Topics you have mastered, topics to practice next, and common mistakes.'
              : 'Mastered skills (>= 75%), topics needing reinforcement, and recorded error patterns.'}
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#22C55E]/30 bg-[#171A20] p-3.5">
              <p className="text-xs font-bold text-[#4ADE80]">Mastered Concepts</p>
              <p className="mt-1.5 text-sm font-medium text-[#FFFFFF]">
                {masteredConcepts.length > 0
                  ? masteredConcepts.map((c) => CONCEPT_LABELS[c]).join(' · ')
                  : 'Complete missions to master topics (75%+)'}
              </p>
            </div>
            <div className="rounded-xl border border-[#0076AD]/30 bg-[#171A20] p-3.5">
              <p className="text-xs font-bold text-[#38BDF8]">
                Concepts Needing Improvement
              </p>
              <p className="mt-1.5 text-sm font-medium text-[#FFFFFF]">
                {conceptsNeedingImprovement.length > 0
                  ? conceptsNeedingImprovement
                      .map((c) => CONCEPT_LABELS[c])
                      .join(' · ')
                  : 'All concepts above baseline'}
              </p>
            </div>
          </div>

          <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-[#C5C8CE]">
            Detected Misconceptions
          </h3>
          {misconceptionEntries.length > 0 ? (
            <ul className="mt-2 divide-y divide-[#C5C8CE]/12">
              {misconceptionEntries.map(([name, count]) => (
                <li
                  key={name}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <span className="font-medium text-[#C5C8CE]">{name}</span>
                  <span className="font-mono font-bold tabular-nums text-[#0076AD]">
                    {count} {count === 1 ? 'time' : 'times'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-2 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20] p-4 text-xs leading-relaxed text-[#AEB4BE]">
              {simplifiedInstructions
                ? 'No repeated mistakes found yet. If Byte spots a pattern you keep missing, it will show up here.'
                : 'No recurring error patterns recorded yet. Whenever a misconception is detected during a challenge, it appears here.'}
            </div>
          )}
        </section>

        <section
          aria-labelledby="progress-recent-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 lg:col-span-6"
        >
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#38BDF8]" aria-hidden="true" />
            <h2
              id="progress-recent-heading"
              tabIndex={-1}
              className="font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
            >
              Recent Mission Results
            </h2>
          </div>
          <p className="mt-1 text-xs text-[#858D99]">
            Latest submitted challenge outcomes across your sessions.
          </p>

          {recentAttempts.length > 0 ? (
            <ul className="mt-4 space-y-2.5">
              {recentAttempts.map((att) => {
                const lvl = MAZE_LEVELS.find((l) => l.id === att.levelId);
                return (
                  <li
                    key={att.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#FFFFFF]">
                        Level {att.levelId}: {lvl?.title ?? CONCEPT_LABELS[att.concept]}
                      </p>
                      <p className="text-[#AEB4BE]">
                        {CONCEPT_LABELS[att.concept]} · Mastery after: {att.masteryAfter}%
                      </p>
                    </div>
                    <span
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold ${
                        att.isCorrect
                          ? 'bg-[#22C55E]/15 text-[#4ADE80]'
                          : 'bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {att.isCorrect ? 'Solved' : 'Retry Needed'}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20] p-4 text-xs text-[#AEB4BE]">
              No recent mission attempts recorded yet. Launch a mission to build your history!
            </div>
          )}
        </section>
      </div>

      {/* Interactive Mission List & Recommended Next Missions */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section
          aria-labelledby="progress-recommended-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 lg:col-span-5"
        >
          <h2
            id="progress-recommended-heading"
            tabIndex={-1}
            className="flex items-center gap-2 font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
          >
            <Compass className="h-5 w-5 text-[#0076AD]" aria-hidden="true" />
            <span>Recommended Next Missions</span>
          </h2>
          <p className="mt-1 text-xs text-[#858D99]">
            {simplifiedInstructions
              ? 'Suggested next levels based on your scores.'
              : 'Selected dynamically by the Adaptive Engine from your concept mastery and recent errors.'}
          </p>

          <div className="mt-4 flex flex-col gap-3">
            {recommendedMissions.map((lvl) => {
              const world = WORLDS.find((w) => w.id === lvl.worldId);
              return (
                <div
                  key={lvl.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] px-4 py-3.5"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-[#0076AD]">
                      {world?.code} · Level {lvl.id} ·{' '}
                      {CONCEPT_LABELS[lvl.topic]}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-[#C5C8CE]">
                      {lvl.title}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('start');
                      onJumpToMission(lvl.id);
                    }}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#0076AD] px-4 py-2 text-xs font-bold text-[#FFFFFF] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Start Mission</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="progress-missions-heading"
          className="rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 lg:col-span-7"
        >
          <h2
            id="progress-missions-heading"
            tabIndex={-1}
            className="font-display text-lg font-bold text-[#E1E4E8] focus:outline-none"
          >
            All {totalLevels} Missions Directory
          </h2>
          <p className="mt-1 text-xs text-[#858D99]">
            Semantic mission list showing status for all {totalLevels} interactive missions.
          </p>

          <ul className="mt-4 grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
            {MAZE_LEVELS.map((lvl) => {
              const status = getLevelState(lvl.id, studentState);
              const isLocked = status === 'locked';
              const isDone = status === 'completed';
              return (
                <li
                  key={lvl.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#FFFFFF]">
                      M{lvl.id}: {lvl.title}
                    </p>
                    <p className="text-[11px] text-[#AEB4BE]">
                      {CONCEPT_LABELS[lvl.topic]} ·{' '}
                      {isDone ? 'Completed' : isLocked ? 'Locked' : 'Unlocked'}
                    </p>
                  </div>
                  {isLocked ? (
                    <Lock className="h-3.5 w-3.5 shrink-0 text-[#858D99]" aria-hidden="true" />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('start');
                        onJumpToMission(lvl.id);
                      }}
                      className="shrink-0 rounded-md border border-[#0076AD]/50 bg-[#0076AD]/15 px-2.5 py-1 font-semibold text-[#7DD3FC] hover:bg-[#0076AD]/30 cursor-pointer"
                    >
                      {isDone ? 'Replay' : 'Open'}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </motion.main>
  );
}
