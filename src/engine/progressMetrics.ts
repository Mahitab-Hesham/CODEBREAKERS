import {
  CONCEPT_LABELS,
  MAZE_LEVELS,
  WORLDS,
} from '../data/worldsAndChallenges';
import type { ConceptId, StudentState } from '../types/game';

const CONCEPTS: ConceptId[] = ['variables', 'conditions', 'loops', 'functions'];

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  earned: boolean;
}

export interface StudentProgressSummary {
  totalMissions: number;
  completedCount: number;
  completionPct: number;
  currentLevelId: number;
  currentWorldCode: string;
  currentWorldName: string;
  masteredConcepts: ConceptId[];
  conceptsNeedingImprovement: ConceptId[];
  strongestConcept: ConceptId;
  weakestConcept: ConceptId;
  learningStreak: number;
  accuracyPct: number | null;
  achievements: AchievementBadge[];
  earnedAchievements: AchievementBadge[];
  recentAttempts: StudentState['attemptsHistory'];
  recommendedNextLevelId: number;
  recommendedNextTitle: string;
  worldProgress: Array<{
    worldId: number;
    code: string;
    name: string;
    topicLabel: string;
    completed: number;
    total: number;
    pct: number;
    isCurrent: boolean;
  }>;
}

export function computeStudentProgressSummary(
  studentState: StudentState
): StudentProgressSummary {
  const validIds = new Set(MAZE_LEVELS.map((l) => l.id));
  const completedSet = new Set(
    (studentState.completedLevelIds ?? []).filter((id) => validIds.has(id))
  );
  const totalMissions = MAZE_LEVELS.length;
  const completedCount = completedSet.size;
  const completionPct =
    totalMissions > 0 ? Math.round((completedCount / totalMissions) * 100) : 0;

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

  const sortedConcepts = [...CONCEPTS].sort(
    (a, b) => conceptMastery[b] - conceptMastery[a]
  );
  const strongestConcept = sortedConcepts[0];
  const weakestConcept = sortedConcepts[sortedConcepts.length - 1];

  const masteredConcepts = CONCEPTS.filter((c) => conceptMastery[c] >= 75);
  const conceptsNeedingImprovement = CONCEPTS.filter(
    (c) => conceptMastery[c] < 65
  );

  const attempts = Array.isArray(studentState.attemptsHistory)
    ? studentState.attemptsHistory
    : [];
  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const accuracyPct =
    totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : null;

  // Genuine trailing consecutive correct streak from real attempt history
  let learningStreak = 0;
  for (let i = attempts.length - 1; i >= 0; i -= 1) {
    if (attempts[i].isCorrect) {
      learningStreak += 1;
    } else {
      break;
    }
  }

  const worldProgress = WORLDS.map((w) => {
    const levels = MAZE_LEVELS.filter((l) => l.worldId === w.id);
    const completed = levels.filter((l) => completedSet.has(l.id)).length;
    const total = levels.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      worldId: w.id,
      code: w.code,
      name: w.name,
      topicLabel: w.topicLabel,
      completed,
      total,
      pct,
      isCurrent: w.id === currentWorld.id,
    };
  });

  const anyWorldComplete = worldProgress.some(
    (wp) => wp.total > 0 && wp.completed >= wp.total
  );

  const achievements: AchievementBadge[] = [
    {
      id: 'first-step',
      title: 'First Codebreaker Step',
      description: 'Complete your first interactive mission.',
      earned: completedCount >= 1,
    },
    {
      id: 'world-explorer',
      title: 'Sector Explorer',
      description: 'Complete every mission in at least one programming world.',
      earned: anyWorldComplete,
    },
    {
      id: 'streak-3',
      title: 'Steady Momentum',
      description: 'Reach a streak of 3 or more consecutive solved challenges.',
      earned: learningStreak >= 3,
    },
    {
      id: 'debugging-specialist',
      title: 'Debugging Specialist',
      description: 'Clear Mission 21 (Debugging Lab) or master all 4 concepts.',
      earned:
        completedSet.has(21) ||
        masteredConcepts.length === CONCEPTS.length,
    },
    {
      id: 'final-graduate',
      title: 'Codebreaker Graduate',
      description: `Complete all ${totalMissions} CODEBREAKERS missions.`,
      earned: completedCount >= totalMissions && completedSet.has(totalMissions),
    },
  ];

  const earnedAchievements = achievements.filter((a) => a.earned);
  const recentAttempts = [...attempts].slice(-5).reverse();

  const recommendedNextLevelId =
    (studentState.recommendedLevelIds && studentState.recommendedLevelIds[0]) ||
    currentLevel.id;
  const recommendedLevel =
    MAZE_LEVELS.find((l) => l.id === recommendedNextLevelId) ?? currentLevel;

  return {
    totalMissions,
    completedCount,
    completionPct,
    currentLevelId: currentLevel.id,
    currentWorldCode: currentWorld.code,
    currentWorldName: currentWorld.name,
    masteredConcepts,
    conceptsNeedingImprovement,
    strongestConcept,
    weakestConcept,
    learningStreak,
    accuracyPct,
    achievements,
    earnedAchievements,
    recentAttempts,
    recommendedNextLevelId: recommendedLevel.id,
    recommendedNextTitle: recommendedLevel.title,
    worldProgress,
  };
}

export function buildProgressVoiceContext(studentState: StudentState) {
  const s = computeStudentProgressSummary(studentState);
  const conceptMastery = studentState.conceptMastery ?? {
    variables: 0,
    conditions: 0,
    loops: 0,
    functions: 0,
  };

  return {
    completedCount: s.completedCount,
    totalMissions: s.totalMissions,
    overallProgressPct: s.completionPct,
    currentLevelId: s.currentLevelId,
    currentWorldName: `${s.currentWorldCode} ${s.currentWorldName}`,
    worldSummary: s.worldProgress
      .map((w) => `${w.name}: ${w.completed} of ${w.total} (${w.pct}%)`)
      .join(', '),
    achievementsSummary:
      s.earnedAchievements.length > 0
        ? `Earned ${s.earnedAchievements.length} badges (${s.earnedAchievements
            .map((a) => a.title)
            .join(', ')}). Current streak: ${s.learningStreak}.`
        : `No badges earned yet. Current streak: ${s.learningStreak}.`,
    masteredSummary: `Mastered: ${
      s.masteredConcepts.length > 0
        ? s.masteredConcepts
            .map((c) => `${CONCEPT_LABELS[c]} ${conceptMastery[c]}%`)
            .join(', ')
        : 'none at 75% yet'
    }. Needs improvement: ${
      s.conceptsNeedingImprovement.length > 0
        ? s.conceptsNeedingImprovement
            .map((c) => `${CONCEPT_LABELS[c]} ${conceptMastery[c]}%`)
            .join(', ')
        : 'all concepts balanced'
    }.`,
    recentResultsSummary:
      s.recentAttempts.length > 0
        ? s.recentAttempts
            .slice(0, 3)
            .map(
              (a) =>
                `Level ${a.levelId} (${CONCEPT_LABELS[a.concept]}): ${
                  a.isCorrect ? 'Solved' : 'Needs retry'
                }`
            )
            .join(', ')
        : 'No mission attempts recorded yet.',
    recommendedSummary: `Level ${s.recommendedNextLevelId}: ${s.recommendedNextTitle}.`,
  };
}
