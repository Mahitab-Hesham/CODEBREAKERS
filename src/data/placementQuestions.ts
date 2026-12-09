import type { PlacementQuestion } from '../types/game';

/**
 * Multi-tier adaptive placement question bank covering Variables, Conditions,
 * Loops, and Functions across Beginner, Intermediate, and Advanced tiers,
 * including two dedicated Code Tracing & Error Detection challenges.
 */
export const PLACEMENT_QUESTIONS: PlacementQuestion[] = [
  // ======================== VARIABLES ========================
  {
    id: 'place-var-1',
    concept: 'variables',
    difficulty: 'beginner',
    type: 'predict-output',
    title: 'Tracking a Variable Update',
    prompt: 'What value will be printed when this code finishes running?',
    simplifiedPrompt:
      'What number does print(energy) show at the end of this code?',
    codeSnippet: [
      'let energy = 10;',
      'energy = energy + 5;',
      'energy = 3;',
      'print(energy);',
    ].join('\n'),
    options: [
      { id: 'a', label: '15', errorCategory: 'overwrite_value' },
      { id: 'b', label: '3' },
      { id: 'c', label: '18', errorCategory: 'overwrite_value' },
      { id: 'd', label: '10', errorCategory: 'assignment_order' },
    ],
    correctOptionId: 'b',
    explanation:
      'Assigning energy = 3 replaces the previous value (15), so print(energy) outputs 3.',
    simplifiedExplanation:
      'Line 3 puts 3 into energy and replaces 15, so it prints 3.',
  },
  {
    id: 'place-var-2',
    concept: 'variables',
    difficulty: 'intermediate',
    type: 'predict-output',
    title: 'Swapping Two Variables Without Losing Data',
    prompt: 'What does print(a + "-" + b) output after these lines finish?',
    simplifiedPrompt: 'After swapping with temp, what does print(a + "-" + b) show?',
    codeSnippet: [
      'let a = 4;',
      'let b = 9;',
      'let temp = a;',
      'a = b;',
      'b = temp;',
      'print(a + "-" + b);',
    ].join('\n'),
    options: [
      { id: 'a', label: '"4-9"', errorCategory: 'assignment_order' },
      { id: 'b', label: '"9-4"' },
      { id: 'c', label: '"9-9"', errorCategory: 'overwrite_value' },
      { id: 'd', label: '"4-4"', errorCategory: 'overwrite_value' },
    ],
    correctOptionId: 'b',
    explanation:
      'temp saves 4 before a is overwritten with 9, then b gets 4 from temp — printing "9-4".',
    simplifiedExplanation:
      'temp saves 4 so a becomes 9 and b becomes 4, printing "9-4".',
  },
  {
    id: 'place-var-3',
    concept: 'variables',
    difficulty: 'advanced',
    type: 'logic-problem',
    title: 'Text vs Arithmetic Precedence',
    prompt: 'What exact result does print(label) display?',
    simplifiedPrompt: 'What does print(label) output here?',
    codeSnippet: [
      'let x = 2;',
      'let y = 3;',
      'let label = "ID:" + (x + y * 2);',
      'print(label);',
    ].join('\n'),
    options: [
      { id: 'a', label: '"ID:10"', errorCategory: 'type_mismatch' },
      { id: 'b', label: '"ID:8"' },
      { id: 'c', label: '"ID:26"', errorCategory: 'type_mismatch' },
      { id: 'd', label: '"ID:232"', errorCategory: 'assignment_order' },
    ],
    correctOptionId: 'b',
    explanation:
      'Inside parentheses, multiplication runs before addition (3 * 2 = 6, then 2 + 6 = 8), so it outputs "ID:8".',
    simplifiedExplanation:
      'Inside ( ), 3 * 2 runs first (6), then 2 + 6 = 8, making "ID:8".',
  },

  // ======================== CONDITIONS ========================
  {
    id: 'place-cond-1',
    concept: 'conditions',
    difficulty: 'beginner',
    type: 'predict-output',
    title: 'Decision Gate Check',
    prompt: 'What message is printed when temperature is 20?',
    simplifiedPrompt: 'If temperature is 20, which word prints?',
    codeSnippet: [
      'let temperature = 20;',
      'if (temperature > 20) {',
      '  print("Warm");',
      '} else {',
      '  print("Cool");',
      '}',
    ].join('\n'),
    options: [
      { id: 'a', label: '"Warm"', errorCategory: 'boundary_equality' },
      { id: 'b', label: '"Cool"' },
      {
        id: 'c',
        label: 'Both "Warm" and "Cool"',
        simplifiedLabel: 'Both "Warm" and "Cool" print',
        errorCategory: 'boolean_logic',
      },
      {
        id: 'd',
        label: 'Nothing is printed',
        simplifiedLabel: 'Nothing prints',
        errorCategory: 'inverted_comparison',
      },
    ],
    correctOptionId: 'b',
    explanation:
      '20 > 20 is false because > requires strictly greater than 20, so the else branch runs and prints "Cool".',
    simplifiedExplanation:
      '20 is not bigger than 20, so the else part runs and prints "Cool".',
  },
  {
    id: 'place-cond-2',
    concept: 'conditions',
    difficulty: 'intermediate',
    type: 'logic-problem',
    title: 'Unlocking the Security Door',
    prompt:
      'A door should open ONLY when the player has a key AND at least 50 coins. Which condition is correct?',
    simplifiedPrompt:
      'Pick the rule that opens the door only if the player has a key AND 50 or more coins.',
    codeSnippet: [
      '// hasKey is true or false',
      '// coins is a number',
    ].join('\n'),
    options: [
      {
        id: 'a',
        label: 'if (hasKey || coins >= 50)',
        errorCategory: 'boolean_logic',
      },
      {
        id: 'b',
        label: 'if (hasKey && coins > 50)',
        errorCategory: 'boundary_equality',
      },
      { id: 'c', label: 'if (hasKey && coins >= 50)' },
      {
        id: 'd',
        label: 'if (hasKey && coins < 50)',
        errorCategory: 'inverted_comparison',
      },
    ],
    correctOptionId: 'c',
    explanation:
      '&& checks that BOTH requirements are true, and >= 50 includes having exactly 50 coins.',
    simplifiedExplanation:
      '&& checks that both rules are true, and >= 50 includes 50 coins or higher.',
  },
  {
    id: 'place-cond-3',
    concept: 'conditions',
    difficulty: 'advanced',
    type: 'predict-output',
    title: 'Nested Gate & Negation',
    prompt: 'What does this code print when shield = 35 and alertMode = false?',
    simplifiedPrompt: 'With shield = 35 and alertMode = false, what word prints?',
    codeSnippet: [
      'let shield = 35;',
      'let alertMode = false;',
      'if (shield >= 30 && !alertMode) {',
      '  print("Cruise");',
      '} else {',
      '  print("Hold");',
      '}',
    ].join('\n'),
    options: [
      { id: 'a', label: '"Cruise"' },
      { id: 'b', label: '"Hold"', errorCategory: 'boolean_logic' },
      { id: 'c', label: 'Both branches run', errorCategory: 'boolean_logic' },
      { id: 'd', label: 'Nothing is printed', errorCategory: 'inverted_comparison' },
    ],
    correctOptionId: 'a',
    explanation:
      'shield >= 30 is true and !alertMode flips false to true, so both sides of && pass and "Cruise" prints.',
    simplifiedExplanation:
      '35 >= 30 is true and !false is true, so the if branch prints "Cruise".',
  },

  // ======================== LOOPS ========================
  {
    id: 'place-loop-1',
    concept: 'loops',
    difficulty: 'beginner',
    type: 'predict-output',
    title: 'Counting Loop Steps',
    prompt: 'How many times will "Step" be printed by this loop?',
    simplifiedPrompt: 'How many times does this loop print "Step"?',
    codeSnippet: [
      'for (let i = 0; i < 4; i++) {',
      '  print("Step");',
      '}',
    ].join('\n'),
    options: [
      { id: 'a', label: '3 times', errorCategory: 'off_by_one' },
      { id: 'b', label: '4 times' },
      { id: 'c', label: '5 times', errorCategory: 'off_by_one' },
      { id: 'd', label: '0 times', errorCategory: 'infinite_or_early_stop' },
    ],
    correctOptionId: 'b',
    explanation:
      'Starting at i = 0 and stopping when i < 4 runs for i = 0, 1, 2, and 3 — that is 4 iterations.',
    simplifiedExplanation:
      'The loop runs for i = 0, 1, 2, and 3. That makes 4 times total.',
  },
  // DEDICATED TRACING & ERROR DETECTION QUESTION 1 (Loop accumulator overwrite bug)
  {
    id: 'place-trace-loop-bug',
    concept: 'loops',
    difficulty: 'intermediate',
    type: 'identify-error',
    isDedicatedTracingErrorQuestion: true,
    title: 'Code Tracing & Error Detection: Sum Loop Bug',
    prompt:
      'Expected behavior: Add 1 + 2 + 3 + 4 so print(total) outputs 10. Currently it outputs 4 instead of 10. Trace the loop and find the single bug.',
    simplifiedPrompt:
      'Expected result: 1 + 2 + 3 + 4 = 10. This code prints 4 instead. Which line causes the bug?',
    codeSnippet: [
      'let total = 0;',
      'for (let i = 1; i <= 4; i++) {',
      '  total = i;',
      '}',
      'print(total);',
    ].join('\n'),
    options: [
      {
        id: 'a',
        label: 'Line 3 overwrites total with i instead of adding (total += i)',
        simplifiedLabel: 'Line 3 sets total = i instead of adding i onto total (total += i)',
      },
      {
        id: 'b',
        label: 'Line 2 should use i < 4 instead of i <= 4',
        simplifiedLabel: 'Line 2 needs i < 4 instead of i <= 4',
        errorCategory: 'off_by_one',
      },
      {
        id: 'c',
        label: 'Line 1 should initialize total to 10',
        simplifiedLabel: 'Line 1 should start total at 10',
        errorCategory: 'accumulator_reset',
      },
      {
        id: 'd',
        label: 'Line 5 must be moved inside the loop braces',
        simplifiedLabel: 'Line 5 belongs inside the loop',
        errorCategory: 'accumulator_reset',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'Because Line 3 uses total = i, each iteration replaces total instead of adding to it, leaving only the last i value (4). Changing Line 3 to total += i fixes it cleanly.',
    simplifiedExplanation:
      'Line 3 replaces total with i on every turn, so only 4 stays at the end. Using total += i adds each number.',
  },
  {
    id: 'place-loop-3',
    concept: 'loops',
    difficulty: 'advanced',
    type: 'predict-output',
    title: 'Tracing Step-By-Two & Skip',
    prompt: 'What final value of sum does this code print?',
    simplifiedPrompt: 'What number does sum equal at the end of this loop?',
    codeSnippet: [
      'let sum = 0;',
      'for (let n = 1; n <= 7; n += 2) {',
      '  if (n === 5) continue;',
      '  sum += n;',
      '}',
      'print(sum);',
    ].join('\n'),
    options: [
      { id: 'a', label: '16', errorCategory: 'infinite_or_early_stop' },
      { id: 'b', label: '11' },
      { id: 'c', label: '4', errorCategory: 'off_by_one' },
      { id: 'd', label: '12', errorCategory: 'off_by_one' },
    ],
    correctOptionId: 'b',
    explanation:
      'n visits 1, 3, 5, 7. When n === 5, continue skips adding 5, so sum = 1 + 3 + 7 = 11.',
    simplifiedExplanation:
      'n visits 1, 3, 5, and 7. Skipping 5 gives 1 + 3 + 7 = 11.',
  },

  // ======================== FUNCTIONS ========================
  {
    id: 'place-fn-1',
    concept: 'functions',
    difficulty: 'beginner',
    type: 'multiple-choice',
    title: 'Returning a Result',
    prompt: 'What will doubled equal after calling doubleValue(6)?',
    simplifiedPrompt:
      'What gets saved inside doubled after doubleValue(6) runs?',
    codeSnippet: [
      'function doubleValue(x) {',
      '  let result = x * 2;',
      '}',
      'let doubled = doubleValue(6);',
    ].join('\n'),
    options: [
      { id: 'a', label: '12', errorCategory: 'missing_return' },
      {
        id: 'b',
        label: 'undefined (nothing returned)',
        simplifiedLabel: 'undefined (nothing is sent back)',
      },
      { id: 'c', label: '6', errorCategory: 'parameter_order' },
      { id: 'd', label: '2', errorCategory: 'scope_confusion' },
    ],
    correctOptionId: 'b',
    explanation:
      'The function computes result = x * 2, but without a return statement it sends nothing back to the caller.',
    simplifiedExplanation:
      'The function does x * 2, but it has no return line, so it sends back nothing (undefined).',
  },
  {
    id: 'place-fn-2',
    concept: 'functions',
    difficulty: 'intermediate',
    type: 'logic-problem',
    title: 'Passing Arguments in Order',
    prompt: 'What does powerScore(2, 5) return?',
    simplifiedPrompt: 'What number does powerScore(2, 5) send back?',
    codeSnippet: [
      'function powerScore(base, bonus) {',
      '  return base * 10 + bonus;',
      '}',
      'print(powerScore(2, 5));',
    ].join('\n'),
    options: [
      { id: 'a', label: '52', errorCategory: 'parameter_order' },
      { id: 'b', label: '25' },
      { id: 'c', label: '70', errorCategory: 'parameter_order' },
      { id: 'd', label: '15', errorCategory: 'scope_confusion' },
    ],
    correctOptionId: 'b',
    explanation:
      'Arguments match parameters left-to-right: base = 2 and bonus = 5, so 2 * 10 + 5 = 25.',
    simplifiedExplanation:
      'The first number (2) goes into base and the second (5) goes into bonus: 2 * 10 + 5 = 25.',
  },
  // DEDICATED TRACING & ERROR DETECTION QUESTION 2 (Function + condition swapped return labels)
  {
    id: 'place-trace-fn-bug',
    concept: 'functions',
    difficulty: 'advanced',
    type: 'identify-error',
    isDedicatedTracingErrorQuestion: true,
    title: 'Code Tracing & Error Detection: Inverted Status Return',
    prompt:
      'Expected behavior: gradeStatus(score) must return "Pass" when score >= 60 and "Retry" when score < 60. Calling gradeStatus(72) prints "Retry" instead of "Pass". Find the single fix.',
    simplifiedPrompt:
      'Expected result: gradeStatus(72) should return "Pass" for 60 or higher, and "Retry" below 60. It returns "Retry" instead. What is the bug?',
    codeSnippet: [
      'function gradeStatus(score) {',
      '  if (score >= 60) {',
      '    return "Retry";',
      '  } else {',
      '    return "Pass";',
      '  }',
      '}',
      'print(gradeStatus(72));',
    ].join('\n'),
    options: [
      {
        id: 'a',
        label: 'Swap the two return strings: "Pass" belongs inside if (score >= 60) and "Retry" inside else',
        simplifiedLabel: 'Lines 3 and 5 swapped "Pass" and "Retry"',
      },
      {
        id: 'b',
        label: 'Change score >= 60 to score === 60 and keep both return lines unchanged',
        simplifiedLabel: 'Change >= 60 to === 60',
        errorCategory: 'boundary_equality',
      },
      {
        id: 'c',
        label: 'Functions cannot use if/else statements',
        simplifiedLabel: 'if/else does not work inside a function',
        errorCategory: 'scope_confusion',
      },
      {
        id: 'd',
        label: 'Pass "72" as a quoted string argument instead of 72',
        simplifiedLabel: 'Put quotes around 72',
        errorCategory: 'type_mismatch',
      },
    ],
    correctOptionId: 'a',
    explanation:
      'When score is 72, 72 >= 60 is true, so Line 3 executes immediately and returns "Retry". Swapping "Pass" into the if branch and "Retry" into else makes score >= 60 return "Pass".',
    simplifiedExplanation:
      '72 >= 60 is true, so Line 3 runs first and wrongly returns "Retry". Putting "Pass" on Line 3 and "Retry" on Line 5 fixes it.',
  },
];
