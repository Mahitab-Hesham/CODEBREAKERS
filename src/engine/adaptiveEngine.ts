import { PLACEMENT_QUESTIONS } from '../data/placementQuestions';
import { CHALLENGES_BANK, MAZE_LEVELS, WORLDS } from '../data/worldsAndChallenges';
import type {
  AdaptiveChallenge,
  ChallengeAttemptRecord,
  ChallengeDifficulty,
  ConceptId,
  LevelState,
  PlacementAnswerRecord,
  PlacementDifficulty,
  PlacementResult,
  StudentState,
} from '../types/game';

const ALL_CONCEPTS: ConceptId[] = [
  'variables',
  'conditions',
  'loops',
  'functions',
];

export const STUDENT_STORAGE_KEY = 'codebreakers_student_state_v1';

export function createInitialStudentState(): StudentState {
  return {
    hasCompletedPlacement: false,
    placementResult: null,
    conceptMastery: {
      variables: 0,
      conditions: 0,
      loops: 0,
      functions: 0,
    },
    conceptDifficulty: {
      variables: 1,
      conditions: 1,
      loops: 1,
      functions: 1,
    },
    completedLevelIds: [],
    unlockedLevelIds: [1],
    currentLevelId: 1,
    recommendedLevelIds: [1],
    adaptiveNotice: null,
    attemptsHistory: [],
    consecutiveFailures: {
      variables: 0,
      conditions: 0,
      loops: 0,
      functions: 0,
    },
    consecutiveSuccesses: {
      variables: 0,
      conditions: 0,
      loops: 0,
      functions: 0,
    },
    misconceptionCounts: {},
  };
}

export function loadStudentState(): StudentState {
  if (typeof window === 'undefined') return createInitialStudentState();
  try {
    const raw = window.localStorage.getItem(STUDENT_STORAGE_KEY);
    if (!raw) return createInitialStudentState();
    const parsed = JSON.parse(raw) as Partial<StudentState>;
    return {
      ...createInitialStudentState(),
      ...parsed,
    };
  } catch {
    return createInitialStudentState();
  }
}

export function saveStudentState(state: StudentState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

const DIFFICULTY_WEIGHT: Record<PlacementDifficulty, number> = {
  beginner: 1.0,
  intermediate: 1.35,
  advanced: 1.75,
};

/**
 * Evaluates adaptive Smart Placement Assessment answers using concept mastery,
 * difficulty weighting, and dedicated code-tracing/error signals without ever
 * treating unattempted concepts as weak or erasing prior mission progress on retake.
 */
export function evaluatePlacement(
  answers: PlacementAnswerRecord[],
  existingState?: StudentState
): { result: PlacementResult; nextState: StudentState } {
  const questionById = new Map(PLACEMENT_QUESTIONS.map((q) => [q.id, q]));

  const normalizedAnswers = answers.map((ans) => {
    const q = questionById.get(ans.questionId);
    const difficulty: PlacementDifficulty =
      ans.difficulty ?? q?.difficulty ?? 'beginner';
    const isTracingError =
      ans.isTracingError ?? Boolean(q?.isDedicatedTracingErrorQuestion);
    return {
      ...ans,
      difficulty,
      isTracingError,
    };
  });

  const conceptScores: Record<ConceptId, number> = {
    variables: 0,
    conditions: 0,
    loops: 0,
    functions: 0,
  };
  const attemptedConcepts: ConceptId[] = [];
  const unattemptedConcepts: ConceptId[] = [];

  for (const concept of ALL_CONCEPTS) {
    const relevant = normalizedAnswers.filter((a) => a.concept === concept);
    if (relevant.length === 0) {
      conceptScores[concept] = 0;
      unattemptedConcepts.push(concept);
    } else {
      attemptedConcepts.push(concept);
      let conceptEarnedWeight = 0;
      let conceptTotalWeight = 0;
      for (const item of relevant) {
        const w = DIFFICULTY_WEIGHT[item.difficulty] ?? 1.0;
        conceptTotalWeight += w;
        if (item.isCorrect) conceptEarnedWeight += w;
      }
      conceptScores[concept] =
        conceptTotalWeight > 0
          ? Math.round((conceptEarnedWeight / conceptTotalWeight) * 100)
          : 0;
    }
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  for (const item of normalizedAnswers) {
    const baseWeight = DIFFICULTY_WEIGHT[item.difficulty] ?? 1.0;
    const w = item.isTracingError ? baseWeight + 0.2 : baseWeight;
    totalWeight += w;
    if (item.isCorrect) earnedWeight += w;
  }

  const weightedOverallScore =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  const totalCorrect = normalizedAnswers.filter((a) => a.isCorrect).length;

  const tracingItems = normalizedAnswers.filter((a) => a.isTracingError);
  const tracingCorrect = tracingItems.filter((a) => a.isCorrect).length;
  const codeTracingScore =
    tracingItems.length > 0
      ? Math.round((tracingCorrect / tracingItems.length) * 100)
      : null;

  const advancedCorrectCount = normalizedAnswers.filter(
    (a) => a.isCorrect && a.difficulty === 'advanced'
  ).length;
  const intermediateOrHigherCorrectCount = normalizedAnswers.filter(
    (a) =>
      a.isCorrect &&
      (a.difficulty === 'intermediate' || a.difficulty === 'advanced')
  ).length;

  // Attempted concepts ONLY when deciding strongest vs weakest (unattempted != weak)
  const attemptedSorted = [...attemptedConcepts].sort(
    (a, b) => conceptScores[b] - conceptScores[a]
  );

  const strongestConcepts =
    attemptedSorted.length > 0
      ? attemptedSorted.filter(
          (c) => conceptScores[c] >= 65 || conceptScores[c] === conceptScores[attemptedSorted[0]]
        ).filter((c) => conceptScores[c] > 0)
      : [];

  const weakestConcepts = attemptedSorted.filter((c) => conceptScores[c] < 70);

  // Conservative, balanced placement tier assignment:
  // - Never jump to Advanced from a single correct hard question
  // - Never drop an otherwise capable student to Beginner from a single mistake
  // - Fall back conservatively when coverage or evidence is sparse
  const uncertainCoverage =
    attemptedConcepts.length < 3 || normalizedAnswers.length < 4;

  let placementLevel: PlacementResult['placementLevel'] = 'Beginner';
  const meetsAdvancedEvidence =
    !uncertainCoverage &&
    weightedOverallScore >= 82 &&
    totalCorrect >= Math.min(5, normalizedAnswers.length) &&
    advancedCorrectCount >= 1 &&
    intermediateOrHigherCorrectCount >= 2 &&
    (tracingItems.length === 0 || tracingCorrect >= 1);

  const meetsIntermediateEvidence =
    !uncertainCoverage &&
    (weightedOverallScore >= 48 ||
      (totalCorrect >= 3 && intermediateOrHigherCorrectCount >= 1));

  if (meetsAdvancedEvidence) {
    placementLevel = 'Advanced';
  } else if (meetsIntermediateEvidence) {
    placementLevel = 'Intermediate';
  } else {
    placementLevel = 'Beginner';
  }

  const evidenceConfidence: PlacementResult['evidenceConfidence'] =
    attemptedConcepts.length === 4 &&
    normalizedAnswers.length >= 6 &&
    (weightedOverallScore >= 78 || weightedOverallScore <= 35)
      ? 'high'
      : attemptedConcepts.length >= 3 && normalizedAnswers.length >= 5
      ? 'moderate'
      : 'conservative';

  // Choose personalized starting world conservatively
  let startWorld = WORLDS[0];
  if (placementLevel === 'Advanced') {
    if (
      conceptScores.variables >= 75 &&
      conceptScores.conditions >= 75 &&
      conceptScores.loops >= 75 &&
      (codeTracingScore === null || codeTracingScore >= 50)
    ) {
      startWorld = WORLDS[3]; // World 04 (Level 16)
    } else {
      startWorld = WORLDS[2]; // World 03 (Level 11)
    }
  } else if (placementLevel === 'Intermediate') {
    if (!attemptedConcepts.includes('variables') || conceptScores.variables < 65) {
      startWorld = WORLDS[0]; // World 01 (Level 1)
    } else if (
      attemptedConcepts.includes('conditions') &&
      conceptScores.conditions >= 80 &&
      attemptedConcepts.includes('loops') &&
      conceptScores.loops >= 65
    ) {
      startWorld = WORLDS[2]; // World 03 (Level 11)
    } else {
      startWorld = WORLDS[1]; // World 02 (Level 6)
    }
  } else {
    startWorld = WORLDS[0]; // World 01 (Level 1)
  }

  const recommendedStartingLevel = startWorld.levelRange[0];

  const recommendedStartingDifficulty: PlacementResult['recommendedStartingDifficulty'] =
    placementLevel === 'Advanced'
      ? 'Accelerated'
      : placementLevel === 'Intermediate'
      ? 'Intermediate'
      : 'Foundations';

  const recommendedLearningPath =
    weakestConcepts.length > 0
      ? `Placed at ${placementLevel} tier. Begin at ${startWorld.code} (${startWorld.name}) to build confidence in ${weakestConcepts
          .map((c) => c.charAt(0).toUpperCase() + c.slice(1))
          .join(' & ')}.`
      : placementLevel === 'Advanced'
      ? `Strong mastery and debugging verified! Begin in ${startWorld.code} (${startWorld.name}) at accelerated depth.`
      : `Solid foundations verified! Begin in ${startWorld.code} (${startWorld.name}) and grow upward step by step.`;

  const result: PlacementResult = {
    completedAt: new Date().toISOString(),
    overallScore: weightedOverallScore,
    placementLevel,
    conceptScores,
    unattemptedConcepts,
    codeTracingScore,
    evidenceConfidence,
    strongestConcepts:
      strongestConcepts.length > 0 ? strongestConcepts : attemptedSorted.slice(0, 1),
    weakestConcepts,
    recommendedStartingDifficulty,
    recommendedStartingLevel,
    recommendedWorldId: startWorld.id,
    recommendedLearningPath,
    answers: normalizedAnswers,
  };

  // Unlock up to the personalized starting level without ever erasing existing unlocked/completed missions
  const placementUnlockedIds: number[] = [];
  const placementClearedIds: number[] = [];
  for (let id = 1; id <= recommendedStartingLevel; id++) {
    placementUnlockedIds.push(id);
    if (id < recommendedStartingLevel) {
      placementClearedIds.push(id);
    }
  }

  const preservedCompleted = Array.isArray(existingState?.completedLevelIds)
    ? existingState.completedLevelIds
    : [];
  const preservedUnlocked = Array.isArray(existingState?.unlockedLevelIds)
    ? existingState.unlockedLevelIds
    : [];

  const unlockedLevelIds = Array.from(
    new Set([...preservedUnlocked, ...placementUnlockedIds])
  ).sort((a, b) => a - b);

  const completedLevelIds = Array.from(
    new Set([...preservedCompleted, ...placementClearedIds])
  ).sort((a, b) => a - b);

  // Calibrate initial difficulty per concept from placement score (only update attempted concepts)
  const conceptDifficulty: Record<ConceptId, ChallengeDifficulty> = {
    variables: attemptedConcepts.includes('variables')
      ? conceptScores.variables >= 85
        ? 3
        : conceptScores.variables >= 50
        ? 2
        : 1
      : existingState?.conceptDifficulty?.variables ?? 1,
    conditions: attemptedConcepts.includes('conditions')
      ? conceptScores.conditions >= 85
        ? 3
        : conceptScores.conditions >= 50
        ? 2
        : 1
      : existingState?.conceptDifficulty?.conditions ?? 1,
    loops: attemptedConcepts.includes('loops')
      ? conceptScores.loops >= 85
        ? 3
        : conceptScores.loops >= 50
        ? 2
        : 1
      : existingState?.conceptDifficulty?.loops ?? 1,
    functions: attemptedConcepts.includes('functions')
      ? conceptScores.functions >= 85
        ? 3
        : conceptScores.functions >= 50
        ? 2
        : 1
      : existingState?.conceptDifficulty?.functions ?? 1,
  };

  // Seed initial mastery baseline cleanly without wiping earned mastery on retake
  const conceptMastery: Record<ConceptId, number> = {
    variables: Math.max(
      existingState?.conceptMastery?.variables ?? 0,
      attemptedConcepts.includes('variables')
        ? Math.round(conceptScores.variables * 0.75)
        : 0
    ),
    conditions: Math.max(
      existingState?.conceptMastery?.conditions ?? 0,
      attemptedConcepts.includes('conditions')
        ? Math.round(conceptScores.conditions * 0.75)
        : 0
    ),
    loops: Math.max(
      existingState?.conceptMastery?.loops ?? 0,
      attemptedConcepts.includes('loops')
        ? Math.round(conceptScores.loops * 0.75)
        : 0
    ),
    functions: Math.max(
      existingState?.conceptMastery?.functions ?? 0,
      attemptedConcepts.includes('functions')
        ? Math.round(conceptScores.functions * 0.75)
        : 0
    ),
  };

  const baseState = existingState ?? createInitialStudentState();
  const nextCurrentLevel =
    existingState && existingState.completedLevelIds.length > 0
      ? unlockedLevelIds.find((id) => !completedLevelIds.includes(id)) ??
        Math.max(existingState.currentLevelId, recommendedStartingLevel)
      : recommendedStartingLevel;

  const nextState: StudentState = {
    ...baseState,
    hasCompletedPlacement: true,
    placementResult: result,
    conceptMastery,
    conceptDifficulty,
    completedLevelIds,
    unlockedLevelIds,
    currentLevelId: nextCurrentLevel,
    recommendedLevelIds: [recommendedStartingLevel],
    adaptiveNotice: recommendedLearningPath,
  };

  return { result, nextState };
}

/**
 * Selects the best adaptive challenge for a selected maze level based on
 * the student's current difficulty tier and prior attempts (never random).
 */
export function selectChallengeForLevel(
  levelId: number,
  state: StudentState
): AdaptiveChallenge {
  const level = MAZE_LEVELS.find((l) => l.id === levelId) ?? MAZE_LEVELS[0];
  const concept = level.topic;
  const targetDiff = state.conceptDifficulty[concept];

  const levelMatch = CHALLENGES_BANK.find((c) => c.levelId === levelId);
  const conceptPool = CHALLENGES_BANK.filter((c) => c.concept === concept);

  // Check if student struggled recently on this concept -> prioritize lower-difficulty match
  const failedRecently = state.consecutiveFailures[concept] >= 2;
  if (failedRecently) {
    const remediation = conceptPool.find(
      (c) => c.difficulty <= targetDiff && !isChallengeMastered(c.id, state)
    );
    if (remediation) return remediation;
  }

  // If level's native challenge matches difficulty or is unmastered, serve it
  if (
    levelMatch &&
    (Math.abs(levelMatch.difficulty - targetDiff) <= 1 ||
      !isChallengeMastered(levelMatch.id, state))
  ) {
    return levelMatch;
  }

  // Otherwise choose closest challenge matching targetDiff that hasn't been mastered yet
  const unmasteredByDiff = conceptPool
    .filter((c) => !isChallengeMastered(c.id, state))
    .sort(
      (a, b) =>
        Math.abs(a.difficulty - targetDiff) - Math.abs(b.difficulty - targetDiff)
    );

  if (unmasteredByDiff.length > 0) {
    return unmasteredByDiff[0];
  }

  return levelMatch ?? conceptPool[0] ?? CHALLENGES_BANK[0];
}

function isChallengeMastered(challengeId: string, state: StudentState): boolean {
  return state.attemptsHistory.some(
    (a) => a.challengeId === challengeId && a.isCorrect
  );
}

/**
 * Updates student mastery, difficulty tier, unlocked levels, and adaptive
 * recommendations after an actual challenge submission.
 */
export function recordChallengeAttempt(
  state: StudentState,
  challenge: AdaptiveChallenge,
  isCorrect: boolean,
  submittedAnswer: string,
  errorCategory?: string,
  detectedMisconception?: string
): StudentState {
  const concept = challenge.concept;
  const prevMastery = state.conceptMastery[concept];
  const prevDiff = state.conceptDifficulty[concept];

  let nextFailures = isCorrect ? 0 : state.consecutiveFailures[concept] + 1;
  let nextSuccesses = isCorrect ? state.consecutiveSuccesses[concept] + 1 : 0;

  let nextDiff: ChallengeDifficulty = prevDiff;
  let nextMastery = prevMastery;
  let adaptiveNotice = state.adaptiveNotice;

  const world = WORLDS.find((w) => w.topic === concept) ?? WORLDS[0];

  if (isCorrect) {
    const gain = challenge.difficulty === 3 ? 14 : challenge.difficulty === 2 ? 11 : 8;
    nextMastery = Math.min(100, prevMastery + gain);
    if (nextSuccesses >= 2 && prevDiff < 3) {
      nextDiff = (prevDiff + 1) as ChallengeDifficulty;
      nextSuccesses = 0;
      adaptiveNotice = `Strong streak in ${world.topicLabel}! Challenge difficulty increased to Tier ${nextDiff}.`;
    } else {
      adaptiveNotice = `Mission Level ${challenge.levelId} cleared. ${world.topicLabel} mastery is now ${nextMastery}%.`;
    }
  } else {
    const penalty = challenge.difficulty === 1 ? 4 : 7;
    nextMastery = Math.max(0, prevMastery - penalty);
    if (nextFailures >= 2 && prevDiff > 1) {
      nextDiff = (prevDiff - 1) as ChallengeDifficulty;
      adaptiveNotice = `Byte detected repeated mistakes in ${world.topicLabel}. Difficulty lowered to Tier ${nextDiff} and ${world.code} (${world.name}) is marked as Recommended.`;
    } else if (nextFailures >= 2) {
      adaptiveNotice = `Extra practice recommended in ${world.code} (${world.name}). Use Byte's hints to trace step-by-step.`;
    }
  }

  const nextMasteryMap: Record<ConceptId, number> = {
    ...state.conceptMastery,
    [concept]: nextMastery,
  };

  const overallMasteryAfter = Math.round(
    (nextMasteryMap.variables +
      nextMasteryMap.conditions +
      nextMasteryMap.loops +
      nextMasteryMap.functions) /
      4
  );

  const attempt: ChallengeAttemptRecord = {
    id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    levelId: challenge.levelId,
    challengeId: challenge.id,
    concept,
    difficulty: challenge.difficulty,
    submittedAnswer,
    expectedAnswer: challenge.expectedAnswer,
    isCorrect,
    errorCategory,
    detectedMisconception,
    masteryAfter: nextMastery,
    overallMasteryAfter,
  };

  const completedLevelIds = isCorrect
    ? Array.from(new Set([...state.completedLevelIds, challenge.levelId]))
    : state.completedLevelIds;

  const maxLevelId = MAZE_LEVELS[MAZE_LEVELS.length - 1]?.id ?? 22;

  const unlockedSet = new Set(state.unlockedLevelIds);
  if (isCorrect && challenge.levelId < maxLevelId) {
    unlockedSet.add(challenge.levelId + 1);
  }
  const unlockedLevelIds = Array.from(unlockedSet).sort((a, b) => a - b);

  // Determine next current and recommended levels dynamically
  let currentLevelId = state.currentLevelId;
  if (isCorrect) {
    const nextUncompleted = unlockedLevelIds.find(
      (id) => !completedLevelIds.includes(id)
    );
    currentLevelId = nextUncompleted ?? Math.min(maxLevelId, challenge.levelId + 1);
  } else {
    currentLevelId = challenge.levelId;
  }

  // Recommend weakest unlocked world's next uncompleted level if struggling, else current level
  const recommendedSet = new Set<number>();
  if (!isCorrect && nextFailures >= 2) {
    recommendedSet.add(challenge.levelId);
  }
  const weakestConcept = [...ALL_CONCEPTS].sort(
    (a, b) => nextMasteryMap[a] - nextMasteryMap[b]
  )[0];
  const weakestWorld = WORLDS.find((w) => w.topic === weakestConcept);
  if (weakestWorld) {
    const recInWeakest = unlockedLevelIds.find(
      (id) =>
        id >= weakestWorld.levelRange[0] &&
        id <= weakestWorld.levelRange[1] &&
        !completedLevelIds.includes(id)
    );
    if (recInWeakest) recommendedSet.add(recInWeakest);
  }
  recommendedSet.add(currentLevelId);

  const nextMisconceptionCounts = { ...state.misconceptionCounts };
  if (detectedMisconception) {
    nextMisconceptionCounts[detectedMisconception] =
      (nextMisconceptionCounts[detectedMisconception] ?? 0) + 1;
  }

  return {
    ...state,
    conceptMastery: nextMasteryMap,
    conceptDifficulty: {
      ...state.conceptDifficulty,
      [concept]: nextDiff,
    },
    completedLevelIds,
    unlockedLevelIds,
    currentLevelId,
    recommendedLevelIds: Array.from(recommendedSet),
    adaptiveNotice,
    attemptsHistory: [...state.attemptsHistory, attempt],
    consecutiveFailures: {
      ...state.consecutiveFailures,
      [concept]: nextFailures,
    },
    consecutiveSuccesses: {
      ...state.consecutiveSuccesses,
      [concept]: nextSuccesses,
    },
    misconceptionCounts: nextMisconceptionCounts,
  };
}

export function getLevelState(levelId: number, state: StudentState): LevelState {
  if (state.completedLevelIds.includes(levelId)) {
    return 'completed';
  }
  if (state.recommendedLevelIds.includes(levelId)) {
    return levelId === state.currentLevelId ? 'current' : 'recommended';
  }
  if (state.currentLevelId === levelId) {
    return 'current';
  }
  if (state.unlockedLevelIds.includes(levelId)) {
    return 'unlocked';
  }
  return 'locked';
}
