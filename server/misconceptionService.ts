export type ConceptKey = 'variables' | 'conditions' | 'loops' | 'functions';

export type MisconceptionClass =
  | 'Variable Misconception'
  | 'Condition Misconception'
  | 'Loop Misconception'
  | 'Function Misconception';

export interface MisconceptionFeatures {
  concept: ConceptKey;
  errorCategory: string;
  repeatedErrors: number;
  attempts: number;
  previousPerformance: number;
}

export interface MisconceptionPrediction {
  predictedClass: MisconceptionClass;
  confidence: number;
  severity: 'low' | 'moderate' | 'high';
  engineMode: 'rule-based-fallback';
  modelStatus: string;
  patternSummary: string;
  recommendedAction: string;
}

const CONCEPT_TO_CLASS: Record<ConceptKey, MisconceptionClass> = {
  variables: 'Variable Misconception',
  conditions: 'Condition Misconception',
  loops: 'Loop Misconception',
  functions: 'Function Misconception',
};

const ERROR_CATEGORY_LABELS: Record<string, string> = {
  assignment_order: 'variable assignment order or right-to-left evaluation',
  overwrite_value: 'how assigning a new value replaces the previous value',
  type_mismatch: 'combining incompatible data types (such as text and numbers)',
  inverted_comparison: 'comparison direction (< vs >) in conditional checks',
  boundary_equality: 'strict boundary comparisons (< vs <= or ==)',
  boolean_logic: 'combining conditions with AND / OR / NOT logic',
  off_by_one: 'loop boundary count (stopping one step too early or late)',
  infinite_or_early_stop: 'when a loop continuation condition becomes false',
  accumulator_reset: 'updating vs resetting a counter or total inside a loop',
  missing_return: 'returning a value back to the caller vs only printing it',
  parameter_order: 'matching argument values to function parameters',
  scope_confusion: 'variables created inside a function vs outside scope',
  syntax_or_logic: 'how each step executes in sequence',
};

/**
 * Transparent rule-based fallback detector aligned with the 5 ML features
 * defined in ml/misconception_classifier.py and ml/prototype_dataset.json.
 * Never claims a trained ML model exists when scikit-learn is unavailable.
 */
export function analyzeMisconception(
  features: MisconceptionFeatures
): MisconceptionPrediction {
  const { concept, errorCategory, repeatedErrors, attempts, previousPerformance } =
    features;

  let predictedClass: MisconceptionClass = CONCEPT_TO_CLASS[concept];

  if (
    errorCategory.includes('assignment') ||
    errorCategory.includes('overwrite') ||
    errorCategory.includes('type')
  ) {
    predictedClass = 'Variable Misconception';
  } else if (
    errorCategory.includes('comparison') ||
    errorCategory.includes('boundary') ||
    errorCategory.includes('boolean')
  ) {
    predictedClass = 'Condition Misconception';
  } else if (
    errorCategory.includes('off_by_one') ||
    errorCategory.includes('infinite') ||
    errorCategory.includes('accumulator')
  ) {
    predictedClass = 'Loop Misconception';
  } else if (
    errorCategory.includes('return') ||
    errorCategory.includes('parameter') ||
    errorCategory.includes('scope')
  ) {
    predictedClass = 'Function Misconception';
  }

  // Transparent rule-based confidence & severity calculation
  const repeatFactor = Math.min(repeatedErrors / 4, 0.35);
  const perfPenalty = Math.max(0, (70 - previousPerformance) / 100) * 0.25;
  const attemptFactor = Math.min(attempts / 6, 0.15);
  const confidence = Number(
    Math.min(0.95, 0.42 + repeatFactor + perfPenalty + attemptFactor).toFixed(2)
  );

  const severity: 'low' | 'moderate' | 'high' =
    repeatedErrors >= 3 || previousPerformance < 40
      ? 'high'
      : repeatedErrors >= 2 || attempts >= 2
      ? 'moderate'
      : 'low';

  const errorReadable =
    ERROR_CATEGORY_LABELS[errorCategory] ??
    'tracing how each instruction changes program state';

  const patternSummary =
    repeatedErrors >= 2
      ? `Recurring pattern (${repeatedErrors} repeated errors across ${attempts} attempts): difficulty with ${errorReadable}.`
      : `Early signal on attempt ${attempts}: watch ${errorReadable}.`;

  const recommendedAction =
    severity === 'high'
      ? `Adaptive Engine recommends stepping down difficulty in ${concept} and reviewing Byte's Concept Explanation.`
      : severity === 'moderate'
      ? `Review ${errorReadable} with Byte's guided hints before advancing.`
      : `Use Hint 1 from Byte to inspect the exact step where your trace diverged.`;

  return {
    predictedClass,
    confidence,
    severity,
    engineMode: 'rule-based-fallback',
    modelStatus:
      'Transparent rule-based fallback using prototype feature rules (Python scikit-learn not installed in runtime).',
    patternSummary,
    recommendedAction,
  };
}
