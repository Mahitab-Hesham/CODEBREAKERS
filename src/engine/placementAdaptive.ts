import type {
  ConceptId,
  PlacementAnswerRecord,
  PlacementDifficulty,
  PlacementQuestion,
  UserProfile,
} from '../types/game';

export const PLACEMENT_MIN_QUESTIONS = 6;
export const PLACEMENT_TARGET_QUESTIONS = 7;
export const PLACEMENT_MAX_QUESTIONS = 8;

const CONCEPT_SEQUENCE: ConceptId[] = [
  'variables',
  'conditions',
  'loops',
  'functions',
];

const DIFFICULTY_RANK: Record<PlacementDifficulty, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

/**
 * Calibrates ONLY the initial starting difficulty from registration background &
 * stated programming experience. Final placement level is ALWAYS decided by
 * actual answers on the assessment.
 */
export function getInitialPlacementDifficulty(
  userProfile?: Partial<UserProfile> | null
): PlacementDifficulty {
  if (!userProfile) return 'beginner';

  const exp = userProfile.programmingExperience;
  const studied = Array.isArray(userProfile.previouslyStudiedTopics)
    ? userProfile.previouslyStudiedTopics.filter((t) => t !== 'none')
    : [];

  if (exp === 'small_projects') return 'advanced';
  if (exp === 'practiced') {
    return studied.length >= 3 ? 'advanced' : 'intermediate';
  }
  if (exp === 'school_university' || exp === 'basics') {
    return 'intermediate';
  }
  if (exp === 'never') {
    return 'beginner';
  }

  // Legacy accounts without explicit programmingExperience
  if (userProfile.educationalBackground === 'university' && studied.length >= 2) {
    return 'intermediate';
  }
  return 'beginner';
}

export function stepPlacementDifficulty(
  current: PlacementDifficulty,
  isCorrect: boolean
): PlacementDifficulty {
  const rank = DIFFICULTY_RANK[current] ?? 0;
  const nextRank = isCorrect ? Math.min(2, rank + 1) : Math.max(0, rank - 1);
  if (nextRank === 2) return 'advanced';
  if (nextRank === 1) return 'intermediate';
  return 'beginner';
}

/**
 * Determines the current adaptive difficulty tier based on initial calibration
 * and the sequence of answered records so far.
 */
export function getAdaptiveTargetDifficulty(
  answeredRecords: PlacementAnswerRecord[],
  userProfile?: Partial<UserProfile> | null
): PlacementDifficulty {
  let diff = getInitialPlacementDifficulty(userProfile);
  for (const record of answeredRecords) {
    diff = stepPlacementDifficulty(diff, record.isCorrect);
  }
  return diff;
}

/**
 * Selects the next unanswered question while:
 * 1. Never repeating a question ID
 * 2. Adapting difficulty up/down based on student responses
 * 3. Ensuring all 4 concepts (variables, conditions, loops, functions) are sampled
 * 4. Guaranteeing both dedicated Code Tracing & Error Detection questions appear
 */
export function selectNextPlacementQuestion({
  bank,
  answeredRecords,
  userProfile,
}: {
  bank: PlacementQuestion[];
  answeredRecords: PlacementAnswerRecord[];
  userProfile?: Partial<UserProfile> | null;
}): PlacementQuestion | null {
  const answeredIds = new Set(answeredRecords.map((a) => a.questionId));
  const remaining = bank.filter((q) => !answeredIds.has(q.id));
  if (remaining.length === 0) return null;

  const targetDifficulty = getAdaptiveTargetDifficulty(
    answeredRecords,
    userProfile
  );
  const targetRank = DIFFICULTY_RANK[targetDifficulty];

  // First question respects initial difficulty calibration (and Q0 when beginner)
  if (answeredRecords.length === 0) {
    const exactMatch = remaining.find(
      (q) =>
        q.concept === 'variables' &&
        (q.difficulty ?? 'beginner') === targetDifficulty
    );
    if (exactMatch) return exactMatch;
    const anyDiffMatch = remaining.find(
      (q) => (q.difficulty ?? 'beginner') === targetDifficulty
    );
    if (anyDiffMatch) return anyDiffMatch;
    return remaining[0];
  }

  const coveredConcepts = new Set(answeredRecords.map((a) => a.concept));
  const uncoveredConcepts = CONCEPT_SEQUENCE.filter(
    (c) => !coveredConcepts.has(c)
  );

  const unansweredTracingQuestions = remaining.filter(
    (q) => q.isDedicatedTracingErrorQuestion
  );
  const totalTracingDone = answeredRecords.filter((a) => a.isTracingError).length;

  // Decide priority candidates:
  // If approaching minimum 6 questions and dedicated tracing questions remain, prioritize them smoothly
  const questionsRemainingBeforeMin =
    PLACEMENT_MIN_QUESTIONS - answeredRecords.length;

  let candidatePool = remaining;

  if (
    unansweredTracingQuestions.length > 0 &&
    (questionsRemainingBeforeMin <= unansweredTracingQuestions.length + 1 ||
      (uncoveredConcepts.length === 0 && totalTracingDone < 2))
  ) {
    // Prefer a dedicated tracing question whose concept is not yet covered if available
    const tracingUncovered = unansweredTracingQuestions.filter((q) =>
      uncoveredConcepts.includes(q.concept)
    );
    candidatePool =
      tracingUncovered.length > 0
        ? tracingUncovered
        : unansweredTracingQuestions;
  } else if (uncoveredConcepts.length > 0) {
    // Cover unattempted concepts to avoid blind spots
    const conceptCandidates = remaining.filter((q) =>
      uncoveredConcepts.includes(q.concept)
    );
    if (conceptCandidates.length > 0) {
      candidatePool = conceptCandidates;
    }
  } else {
    // All 4 concepts + tracing covered -> drill into borderline or high-signal concepts
    const conceptCounts: Record<ConceptId, number> = {
      variables: 0,
      conditions: 0,
      loops: 0,
      functions: 0,
    };
    for (const r of answeredRecords) {
      conceptCounts[r.concept] += 1;
    }
    const minAskedCount = Math.min(...Object.values(conceptCounts));
    const leastAskedConcepts = CONCEPT_SEQUENCE.filter(
      (c) => conceptCounts[c] === minAskedCount
    );
    const drillCandidates = remaining.filter((q) =>
      leastAskedConcepts.includes(q.concept)
    );
    if (drillCandidates.length > 0) {
      candidatePool = drillCandidates;
    }
  }

  // Pick candidate with difficulty closest to targetDifficulty
  const scored = [...candidatePool].sort((a, b) => {
    const rankA = DIFFICULTY_RANK[a.difficulty ?? 'beginner'];
    const rankB = DIFFICULTY_RANK[b.difficulty ?? 'beginner'];
    const distA = Math.abs(rankA - targetRank);
    const distB = Math.abs(rankB - targetRank);
    if (distA !== distB) return distA - distB;
    // Slight preference for dedicated tracing questions when tied on remaining uncovered concepts
    const traceScoreA = a.isDedicatedTracingErrorQuestion ? 0 : 1;
    const traceScoreB = b.isDedicatedTracingErrorQuestion ? 0 : 1;
    return traceScoreA - traceScoreB;
  });

  return scored[0] ?? remaining[0];
}

/**
 * Decides whether the adaptive placement session should finish cleanly:
 * - Minimum 6 questions
 * - Must cover all 4 core concepts and both dedicated code-tracing/error questions
 * - Stops early at 6-7 when clearly settled (strong mastery OR foundational struggle)
 * - Extends up to 8 max when evidence is mixed/borderline
 */
export function shouldStopPlacementEarly(
  answeredRecords: PlacementAnswerRecord[]
): boolean {
  const count = answeredRecords.length;
  if (count >= PLACEMENT_MAX_QUESTIONS) return true;
  if (count < PLACEMENT_MIN_QUESTIONS) return false;

  const coveredConcepts = new Set(answeredRecords.map((a) => a.concept));
  const tracingCount = answeredRecords.filter((a) => a.isTracingError).length;

  // Wait up to max if coverage of core concepts or dedicated tracing questions is incomplete
  if (coveredConcepts.size < 4 || tracingCount < 2) {
    return false;
  }

  const correctCount = answeredRecords.filter((a) => a.isCorrect).length;
  const accuracy = correctCount / count;

  if (count === PLACEMENT_MIN_QUESTIONS) {
    // Early completion at 6 if performance is decisive (<= 2/6 or >= 5/6)
    const tracingCorrect = answeredRecords.filter(
      (a) => a.isTracingError && a.isCorrect
    ).length;
    if (accuracy <= 0.34) return true;
    if (accuracy >= 0.83 && tracingCorrect >= 1) return true;
    return false; // Mixed (3/6 or 4/6) -> probe 1-2 more questions
  }

  if (count === PLACEMENT_TARGET_QUESTIONS) {
    // Settle at 7 unless still right on the 50% boundary (3/7 vs 4/7 borderline with tracing split)
    if (correctCount <= 2 || correctCount >= 5) return true;
    const lastTwoSame =
      answeredRecords[count - 1]?.isCorrect ===
      answeredRecords[count - 2]?.isCorrect;
    return lastTwoSame;
  }

  return true;
}

export function getPlacementProgressDisplay(answeredCount: number): {
  currentStepNumber: number;
  estimatedTotal: number;
  label: string;
} {
  const currentStepNumber = Math.min(
    PLACEMENT_MAX_QUESTIONS,
    answeredCount + 1
  );
  const estimatedTotal =
    currentStepNumber > PLACEMENT_TARGET_QUESTIONS
      ? PLACEMENT_MAX_QUESTIONS
      : PLACEMENT_TARGET_QUESTIONS;

  return {
    currentStepNumber,
    estimatedTotal,
    label: `Question ${currentStepNumber} (Adaptive ${PLACEMENT_MIN_QUESTIONS}–${PLACEMENT_MAX_QUESTIONS})`,
  };
}
