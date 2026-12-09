import type { AdaptiveChallenge, ConceptId } from '../types/game';
import type { TutorResponseState } from '../components/tutor/ByteTutorPanel';

export interface LocalFallbackInput {
  challenge: AdaptiveChallenge;
  hintLevel: 1 | 2 | 3;
  submittedAnswer?: string;
  errorCategory?: string;
  detectedMisconception?: string;
  previousMistakes?: string[];
  simplifiedInstructions?: boolean;
}

const CONCEPT_EXPLANATIONS: Record<ConceptId, string> = {
  variables:
    'A variable is a labeled storage box created with let. Each assignment (=) stores the right-hand value into the left-hand variable name, overwriting whatever was inside before.',
  conditions:
    'An if / else check tests whether a condition is true or false. Only the first matching branch runs, and comparisons like < and <= behave differently right on the boundary number.',
  loops:
    'A loop repeats its body while its test condition stays true. Every iteration updates the loop variable first and then re-checks the boundary before running again.',
  functions:
    'A function packages reusable steps that accept inputs (parameters) in order, keep inner let variables private (local scope), and send a value back only when return is executed.',
};

const SIMPLIFIED_CONCEPT_EXPLANATIONS: Record<ConceptId, string> = {
  variables:
    'A variable is a labeled box made with let. Using = puts the new value from the right into the box on the left and replaces the old value.',
  conditions:
    'An if / else check asks a true-or-false question. Only one matching path runs. Remember: < stops before a number, while <= includes that number.',
  loops:
    'A loop repeats code while a check stays true. Each turn updates the counter and checks the rule again.',
  functions:
    'A function is a named block of steps. Inputs match left to right, inner let variables stay private, and return sends a value back.',
};

const ERROR_WHY_TEMPLATES: Record<string, (answer: string) => string> = {
  type_mismatch: (answer) =>
    `"${answer}" treats text and numbers as if they always add mathematically. When quotes wrap a value (like "5"), + joins characters side by side instead of doing arithmetic.`,
  overwrite_value: (answer) =>
    `"${answer}" misses one of the updates along the way. Whenever a variable is reassigned (like x = ...), JavaScript replaces its old value and keeps the newest result for the next line.`,
  assignment_order: (answer) =>
    `"${answer}" does not match the top-to-bottom order of assignments. Always evaluate the right-hand side first and save values before overwriting them.`,
  inverted_comparison: (answer) =>
    `"${answer}" follows the opposite branch of the comparison. Check the direction of > / < and verify whether the expression evaluates to true or false.`,
  boundary_equality: (answer) =>
    `"${answer}" runs into the boundary condition! Remember that < is strictly smaller (excluding the exact number), whereas <= includes equal values.`,
  boolean_logic: (answer) =>
    `"${answer}" misreads how boolean operators combine values: && needs BOTH sides true, || needs AT LEAST ONE side true, and ! flips true/false.`,
  off_by_one: (answer) =>
    `"${answer}" is off by one cycle. List each counter value from the starting number and check whether the final boundary uses < (excludes end) or <= (includes end).`,
  infinite_or_early_stop: (answer) =>
    `"${answer}" stops at the wrong moment. Check the while/for condition right after each update — the loop exits the instant the condition becomes false.`,
  accumulator_reset: (answer) =>
    `"${answer}" does not reflect how the running total accumulates across every pass. Make sure you add each step's value into the existing sum.`,
  missing_return: (answer) =>
    `"${answer}" assumes a local calculation automatically escapes the function. Without a return statement, a function sends back undefined.`,
  parameter_order: (answer) =>
    `"${answer}" mixes up parameter order or operator precedence. Match each argument left-to-right to its parameter slot before computing.`,
  scope_confusion: (answer) =>
    `"${answer}" mixes inner and outer variables. A let variable declared inside a function stays isolated inside that function's local scope.`,
  syntax_or_logic: (answer) =>
    `"${answer}" does not match what the code outputs when each line executes in sequence.`,
};

const SIMPLIFIED_ERROR_WHY_TEMPLATES: Record<string, (answer: string) => string> = {
  type_mismatch: (answer) =>
    `"${answer}" treats text like a number. Quotes around "5" make it text, so + joins characters side by side instead of adding.`,
  overwrite_value: (answer) =>
    `"${answer}" missed a value change. When a variable gets a new value with =, the old value is replaced.`,
  assignment_order: (answer) =>
    `"${answer}" does not follow top-to-bottom order. Work out the right side of = first, line by line.`,
  inverted_comparison: (answer) =>
    `"${answer}" picks the wrong branch. Check which way > or < points and see if the check is true or false.`,
  boundary_equality: (answer) =>
    `"${answer}" misses the edge number. < means smaller only, while <= also includes equal numbers.`,
  boolean_logic: (answer) =>
    `"${answer}" mixes up logic signs: && means both must be true, || means at least one is true, and ! flips true/false.`,
  off_by_one: (answer) =>
    `"${answer}" is off by 1 step. Write down each number the counter hits and check < vs <= at the end.`,
  infinite_or_early_stop: (answer) =>
    `"${answer}" stops at the wrong step. Check the loop rule after each change — it ends as soon as the rule is false.`,
  accumulator_reset: (answer) =>
    `"${answer}" misses how the total adds up on each turn. Keep adding each new value into the running sum.`,
  missing_return: (answer) =>
    `"${answer}" thinks the function sends its value out on its own. Without return, the result is undefined.`,
  parameter_order: (answer) =>
    `"${answer}" mixes up the input order or math order. Match inputs from left to right first.`,
  scope_confusion: (answer) =>
    `"${answer}" mixes up inside and outside variables. A let variable made inside a function stays private inside it.`,
  syntax_or_logic: (answer) =>
    `"${answer}" does not match what the code prints when you read it line by line.`,
};

function resolveChosenErrorCategory(
  challenge: AdaptiveChallenge,
  submittedAnswer?: string,
  explicitCategory?: string
): string {
  if (explicitCategory) return explicitCategory;
  if (submittedAnswer && challenge.options) {
    const matched = challenge.options.find(
      (opt) =>
        opt.id === submittedAnswer ||
        opt.label.replace(/"/g, '').toLowerCase() ===
          submittedAnswer.replace(/"/g, '').toLowerCase()
    );
    if (matched?.errorCategory) return matched.errorCategory;
  }
  return challenge.defaultErrorCategory;
}

function buildStepByStepGuide(
  challenge: AdaptiveChallenge,
  simplified?: boolean
): string {
  const lines = challenge.codeSnippet
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('//'));

  const previewSteps = lines
    .slice(0, 3)
    .map((line, i) => `Step ${i + 1}: Check \`${line}\``)
    .join(' -> ');

  const clue3 =
    simplified && challenge.simplifiedFallbackClues?.[2]
      ? challenge.simplifiedFallbackClues[2]
      : challenge.fallbackClues[2];

  return `${clue3} (${previewSteps})`;
}

/**
 * Rich, zero-cost local tutoring fallback that adapts to the active challenge,
 * programming concept, student's wrong answer, error category, and 3-stage hint tier.
 * Never reveals the exact expected answer directly.
 */
export function generateLocalFallbackHint(
  input: LocalFallbackInput
): TutorResponseState {
  const {
    challenge,
    hintLevel,
    submittedAnswer,
    detectedMisconception,
    previousMistakes,
    simplifiedInstructions = false,
  } = input;

  const trimmedAnswer = submittedAnswer?.trim() ?? '';
  const hasRealAttempt =
    Boolean(trimmedAnswer) &&
    trimmedAnswer !== '(student asked for a hint before submitting)';

  const category = resolveChosenErrorCategory(
    challenge,
    trimmedAnswer,
    input.errorCategory
  );

  // Build mistake-aware whyIncorrect
  let whyIncorrect = '';
  if (hasRealAttempt) {
    const templates = simplifiedInstructions
      ? SIMPLIFIED_ERROR_WHY_TEMPLATES
      : ERROR_WHY_TEMPLATES;
    const formatter = templates[category];
    whyIncorrect = formatter
      ? formatter(trimmedAnswer)
      : simplifiedInstructions
      ? `Your answer "${trimmedAnswer}" does not match how ${challenge.concept} works in "${challenge.title}".`
      : `Your answer "${trimmedAnswer}" diverges from the ${challenge.concept} behavior in "${challenge.title}".`;

    if (
      previousMistakes &&
      previousMistakes.length >= 2 &&
      previousMistakes.includes(trimmedAnswer)
    ) {
      whyIncorrect += simplifiedInstructions
        ? ` You tried "${trimmedAnswer}" before. Try tracing each line again.`
        : ` Notice you tried "${trimmedAnswer}" earlier — let's test a different trace path this time.`;
    }
  } else {
    whyIncorrect = simplifiedInstructions
      ? `Before you answer "${challenge.title}", trace each ${challenge.concept} line one by one.`
      : `Before submitting on "${challenge.title}", let's trace the ${challenge.concept} lines carefully so you catch any tricky step first.`;
  }

  const clues =
    simplifiedInstructions && challenge.simplifiedFallbackClues
      ? challenge.simplifiedFallbackClues
      : challenge.fallbackClues;

  // Build stage-specific educational hint without spoiling expectedAnswer
  let hint = '';
  if (hintLevel === 1) {
    hint = clues[0];
  } else if (hintLevel === 2) {
    const conceptRule = simplifiedInstructions
      ? SIMPLIFIED_CONCEPT_EXPLANATIONS[challenge.concept]
      : CONCEPT_EXPLANATIONS[challenge.concept];
    const patternNote = detectedMisconception
      ? simplifiedInstructions
        ? `Tip for ${detectedMisconception.toLowerCase()}: `
        : `Watch for a ${detectedMisconception.toLowerCase()}: `
      : '';
    hint = `${patternNote}${conceptRule} ${
      simplifiedInstructions ? 'Here:' : 'Applied here:'
    } ${clues[1]}`;
  } else {
    hint = buildStepByStepGuide(challenge, simplifiedInstructions);
  }

  const encouragementByTier: Record<1 | 2 | 3, string> = simplifiedInstructions
    ? {
        1: 'You can do this! Look closely at that line and try again.',
        2: 'Follow each line from top to bottom. You are getting closer!',
        3: 'Go step by step in order — you almost have it!',
      }
    : {
        1: "You've got this, Codebreaker — inspect that spot closely and give it another try!",
        2: 'Once the core rule clicks, trace line by line from the top. You are getting closer!',
        3: 'Walk through each step in order — you are right at the solution!',
      };

  return {
    whyIncorrect,
    hint,
    encouragement: encouragementByTier[hintLevel],
    hintLevel,
    source: 'local-fallback',
  };
}

export type ExplanationStyle = 'simple' | 'practical' | 'code' | 'stepByStep';

export interface StyledExplanationInput {
  challenge: AdaptiveChallenge;
  style: ExplanationStyle;
  submittedAnswer?: string;
  errorCategory?: string;
  detectedMisconception?: string;
  simplifiedInstructions?: boolean;
}

export interface StyledExplanation {
  style: ExplanationStyle;
  title: string;
  body: string;
  codeExample?: string;
  codeCaption?: string;
  takeaway: string;
}

const PRACTICAL_ANALOGIES: Record<ConceptId, { body: string; simpleBody: string; takeaway: string }> = {
  variables: {
    body: 'Think of a variable like a labeled locker in a hallway: writing `let points = 10` puts 10 inside the locker. Writing `points = 15` swaps out 10 and keeps only 15 in that locker.',
    simpleBody: 'A variable is like a labeled box. Put a new item inside with =, and the old item is replaced.',
    takeaway: 'Always check the most recent assignment (`=`) to a variable from top to bottom.',
  },
  conditions: {
    body: 'Think of `if / else` like a railway track switch: JavaScript checks the true-or-false condition at the junction and sends execution down only the first matching track.',
    simpleBody: 'An `if / else` check is like a fork in the road: only one matching path runs.',
    takeaway: 'Check exact boundary symbols carefully: `<` excludes the equal number, while `<=` includes it.',
  },
  loops: {
    body: 'Think of a loop like doing laps around a track: before starting each lap, the runner checks the scoreboard rule. The instant the rule turns false, the runner stops.',
    simpleBody: 'A loop is like running laps: check the rule, run one step, update the counter, and repeat.',
    takeaway: 'Write down each counter value turn by turn so you catch off-by-one boundaries.',
  },
  functions: {
    body: 'Think of a function like a coffee machine recipe: you pass ingredients in through parameters in order, the internal steps stay private inside the machine, and `return` hands back the finished drink.',
    simpleBody: 'A function is like a recipe machine: inputs go in, steps run privately inside, and `return` sends the result out.',
    takeaway: 'Match arguments left to right and check whether a `return` line actually sends a value back.',
  },
};

const PARALLEL_CODE_EXAMPLES: Record<ConceptId, { code: string; caption: string }> = {
  variables: {
    caption: 'Parallel example (different values):',
    code: [
      'let coins = 4;',
      'coins = coins + 3; // coins becomes 7',
      'coins = 2;         // old value 7 is replaced by 2',
      'console.log(coins); // prints 2',
    ].join('\n'),
  },
  conditions: {
    caption: 'Parallel example (boundary check):',
    code: [
      'let battery = 20;',
      'if (battery < 20) {',
      '  console.log("Low");',
      '} else {',
      '  console.log("Ready"); // runs because 20 is NOT < 20',
      '}',
    ].join('\n'),
  },
  loops: {
    caption: 'Parallel example (counting laps):',
    code: [
      'let step = 0;',
      'while (step < 3) {',
      '  console.log(step); // prints 0, then 1, then 2',
      '  step = step + 1;',
      '}',
    ].join('\n'),
  },
  functions: {
    caption: 'Parallel example (parameters & return):',
    code: [
      'function doubleScore(base, bonus) {',
      '  let total = base * 2 + bonus;',
      '  return total;',
      '}',
      'console.log(doubleScore(3, 1)); // prints 7',
    ].join('\n'),
  },
};

/**
 * Produces locally styled explanations (Simple, Practical Example, Code Example,
 * Step-by-Step) with zero Gemini API quota usage and strict non-spoiler rules.
 */
export function generateStyledExplanation(
  input: StyledExplanationInput
): StyledExplanation {
  const {
    challenge,
    style,
    submittedAnswer,
    errorCategory,
    detectedMisconception,
    simplifiedInstructions = false,
  } = input;

  const trimmed = submittedAnswer?.trim() ?? '';
  const hasRealAttempt =
    Boolean(trimmed) &&
    trimmed !== '(student asked for a hint before submitting)';

  const clues =
    simplifiedInstructions && challenge.simplifiedFallbackClues
      ? challenge.simplifiedFallbackClues
      : challenge.fallbackClues;

  const resolvedCategory = resolveChosenErrorCategory(
    challenge,
    trimmed,
    errorCategory
  );

  if (style === 'practical') {
    const analogy = PRACTICAL_ANALOGIES[challenge.concept];
    const focusLine = detectedMisconception
      ? ` Watch especially for ${detectedMisconception.toLowerCase()}.`
      : '';
    return {
      style: 'practical',
      title: 'Practical Everyday Analogy',
      body: `${simplifiedInstructions ? analogy.simpleBody : analogy.body}${focusLine}`,
      takeaway: analogy.takeaway,
    };
  }

  if (style === 'code') {
    const parallel = PARALLEL_CODE_EXAMPLES[challenge.concept];
    return {
      style: 'code',
      title: 'Side-by-Side Code Example',
      body: simplifiedInstructions
        ? `Compare this similar ${challenge.concept} snippet with "${challenge.title}" without giving away your puzzle answer.`
        : `Compare how this parallel ${challenge.concept} snippet behaves line by line, then apply the exact same rule to "${challenge.title}".`,
      codeExample: parallel.code,
      codeCaption: parallel.caption,
      takeaway: clues[1] ?? clues[0],
    };
  }

  if (style === 'stepByStep') {
    const codeLines = challenge.codeSnippet
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && !line.startsWith('//'))
      .slice(0, 4);

    const traceList =
      codeLines.length > 0
        ? codeLines
            .map((line, i) => `Step ${i + 1}: Trace \`${line}\``)
            .join(' · ')
        : clues[2] ?? clues[0];

    const categoryWhy =
      hasRealAttempt && ERROR_WHY_TEMPLATES[resolvedCategory]
        ? (simplifiedInstructions
            ? SIMPLIFIED_ERROR_WHY_TEMPLATES[resolvedCategory]
            : ERROR_WHY_TEMPLATES[resolvedCategory])(trimmed)
        : '';

    return {
      style: 'stepByStep',
      title: 'Step-by-Step Guided Trace',
      body: categoryWhy
        ? `${categoryWhy} ${traceList}`
        : `Follow the code top to bottom: ${traceList}`,
      takeaway: clues[2] ?? clues[1] ?? clues[0],
    };
  }

  // 'simple' style
  const coreRule = simplifiedInstructions
    ? SIMPLIFIED_CONCEPT_EXPLANATIONS[challenge.concept]
    : CONCEPT_EXPLANATIONS[challenge.concept];

  return {
    style: 'simple',
    title: 'Simple Explanation',
    body: `${coreRule} Clue for this mission: ${clues[0]}`,
    takeaway: clues[1] ?? clues[0],
  };
}

