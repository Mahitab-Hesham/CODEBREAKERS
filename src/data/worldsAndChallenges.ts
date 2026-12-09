import type {
  AdaptiveChallenge,
  ConceptId,
  MazeLevel,
  WorldConfig,
} from '../types/game';

export const CONCEPT_LABELS: Record<ConceptId, string> = {
  variables: 'Variables',
  conditions: 'Conditions',
  loops: 'Loops',
  functions: 'Functions',
};

export const WORLDS: WorldConfig[] = [
  {
    id: 1,
    code: 'WORLD 01',
    name: 'THE BEGINNING',
    topic: 'variables',
    topicLabel: 'Variables',
    levelRange: [1, 5],
    description:
      'Store, update, and combine data inside Byte’s foundational memory sector.',
    simplifiedDescription:
      'Save, change, and combine values in Byte’s starter memory area.',
  },
  {
    id: 2,
    code: 'WORLD 02',
    name: 'LOGIC GATES',
    topic: 'conditions',
    topicLabel: 'Conditions',
    levelRange: [6, 10],
    description:
      'Route signals across branching pathways using comparisons and boolean checks.',
    simplifiedDescription:
      'Pick which code path runs using true-or-false checks and comparisons.',
  },
  {
    id: 3,
    code: 'WORLD 03',
    name: 'LOOP DIMENSION',
    topic: 'loops',
    topicLabel: 'Loops',
    levelRange: [11, 15],
    description:
      'Master repeating cycles, counters, and loop boundaries across orbital platforms.',
    simplifiedDescription:
      'Practice repeating actions, counters, and knowing when a loop stops.',
  },
  {
    id: 4,
    code: 'WORLD 04',
    name: 'FUNCTION LAB',
    topic: 'functions',
    topicLabel: 'Functions',
    levelRange: [16, 22],
    description:
      'Build reusable code modules with parameters, return values, and clean scope.',
    simplifiedDescription:
      'Create reusable code blocks that take inputs and return answers.',
  },
];

// 22 connected 3D maze platforms organized across 4 distinct spatial worlds
export const MAZE_LEVELS: MazeLevel[] = [
  // WORLD 01 - THE BEGINNING (Variables: Levels 1-5) -> Left-front sector
  { id: 1, worldId: 1, topic: 'variables', title: 'Memory Cell', summary: 'Create and read your first variable.', simplifiedSummary: 'Make a variable and read the value inside it.', position: [-10.5, 0.0, 2.2] },
  { id: 2, worldId: 1, topic: 'variables', title: 'Value Swap', summary: 'Update a variable without losing data.', simplifiedSummary: 'Change a variable value step by step.', position: [-8.6, 0.25, 0.2] },
  { id: 3, worldId: 1, topic: 'variables', title: 'Score Counter', summary: 'Modify values using arithmetic expressions.', simplifiedSummary: 'Add numbers and copy values between variables.', position: [-6.8, 0.5, 1.8] },
  { id: 4, worldId: 1, topic: 'variables', title: 'Type Signal', summary: 'Distinguish text strings from numbers.', simplifiedSummary: 'Tell text in quotes apart from numbers.', position: [-5.0, 0.75, -0.3] },
  { id: 5, worldId: 1, topic: 'variables', title: 'Core Calibration', summary: 'Trace multi-step variable updates.', simplifiedSummary: 'Follow a variable through several changes.', position: [-3.3, 1.0, 1.2] },

  // WORLD 02 - LOGIC GATES (Conditions: Levels 6-10) -> Center-left elevated sector
  { id: 6, worldId: 2, topic: 'conditions', title: 'First Gate', summary: 'Evaluate true and false comparisons.', simplifiedSummary: 'Check if a comparison is true or false.', position: [-1.4, 1.3, -1.6] },
  { id: 7, worldId: 2, topic: 'conditions', title: 'Borderline Check', summary: 'Handle < vs <= boundary conditions.', simplifiedSummary: 'Compare < and <= on the exact edge number.', position: [0.4, 1.6, -3.5] },
  { id: 8, worldId: 2, topic: 'conditions', title: 'Else Pathway', summary: 'Choose between fallback execution branches.', simplifiedSummary: 'Pick the matching branch in an if / else chain.', position: [2.2, 1.85, -1.9] },
  { id: 9, worldId: 2, topic: 'conditions', title: 'Dual Lock', summary: 'Combine conditions with AND and OR.', simplifiedSummary: 'Use && (AND) and || (OR) rules together.', position: [3.9, 2.1, -3.9] },
  { id: 10, worldId: 2, topic: 'conditions', title: 'Gatekeeper Trial', summary: 'Trace nested if / else logic.', simplifiedSummary: 'Follow one if check placed inside another if.', position: [5.5, 2.35, -2.0] },

  // WORLD 03 - LOOP DIMENSION (Loops: Levels 11-15) -> Right-mid orbital sector
  { id: 11, worldId: 3, topic: 'loops', title: 'First Cycle', summary: 'Count exact iterations in a for loop.', simplifiedSummary: 'Count how many times a for loop repeats.', position: [7.4, 2.2, 0.6] },
  { id: 12, worldId: 3, topic: 'loops', title: 'Off-By-One Fix', summary: 'Repair loop bounds that stop too soon.', simplifiedSummary: 'Fix a loop that stops one step too early.', position: [9.2, 2.0, 2.6] },
  { id: 13, worldId: 3, topic: 'loops', title: 'Accumulator Core', summary: 'Sum values cleanly across iterations.', simplifiedSummary: 'Add numbers together inside a loop.', position: [10.8, 1.8, 0.4] },
  { id: 14, worldId: 3, topic: 'loops', title: 'While Sentinel', summary: 'Predict when a while condition ends.', simplifiedSummary: 'Find the final value when a while loop stops.', position: [12.5, 1.65, 2.4] },
  { id: 15, worldId: 3, topic: 'loops', title: 'Orbital Matrix', summary: 'Trace step increments and early exits.', simplifiedSummary: 'Follow a loop that counts up by 2 each step.', position: [14.2, 1.85, 0.3] },

  // WORLD 04 - FUNCTION LAB (Functions: Levels 16-22) -> Far-right apex lab sector
  { id: 16, worldId: 4, topic: 'functions', title: 'Module Spark', summary: 'Define and invoke a simple function.', simplifiedSummary: 'Run a simple function and read its answer.', position: [16.0, 2.3, -2.0] },
  { id: 17, worldId: 4, topic: 'functions', title: 'Return Conduit', summary: 'Send computed values back with return.', simplifiedSummary: 'Learn why return sends a result out.', position: [17.7, 2.65, -3.8] },
  { id: 18, worldId: 4, topic: 'functions', title: 'Parameter Link', summary: 'Match multiple arguments in exact order.', simplifiedSummary: 'Match two inputs in order from left to right.', position: [19.4, 3.0, -1.9] },
  { id: 19, worldId: 4, topic: 'functions', title: 'Local Scope', summary: 'Keep inner function variables isolated.', simplifiedSummary: 'See why variables inside a function stay private.', position: [21.1, 3.35, -3.6] },
  { id: 20, worldId: 4, topic: 'functions', title: 'Master Decoder', summary: 'Compose helper functions to unlock the core.', simplifiedSummary: 'Use one function inside another to get the answer.', position: [22.9, 3.7, -1.6] },
  { id: 21, worldId: 4, topic: 'functions', title: 'Debugging Lab', summary: 'Diagnose and fix a logic defect inside a reusable function.', simplifiedSummary: 'Find and fix a bug inside a function.', position: [24.6, 4.0, -3.3] },
  { id: 22, worldId: 4, topic: 'functions', title: 'The Final Codebreaker Challenge', summary: 'Unite variables, conditions, loops, and functions to unlock the final core.', simplifiedSummary: 'Use variables, checks, loops, and functions together in the final mission.', position: [26.4, 4.35, -1.4] },
];

/**
 * Adaptive challenge bank spanning all 4 concepts and all 3 difficulty tiers
 * (1 = Foundations, 2 = Applied, 3 = Mastery).
 */
export const CHALLENGES_BANK: AdaptiveChallenge[] = [
  // ======================== VARIABLES (Levels 1-5) ========================
  {
    id: 'var-d1-1',
    levelId: 1,
    concept: 'variables',
    difficulty: 1,
    interactionType: 'choice',
    questionTypeLabel: 'Predict the Output',
    title: 'Memory Cell: Reading a Stored Value',
    prompt: 'What will print(lives) display on screen?',
    simplifiedPrompt: 'What does print(lives) show on the screen?',
    scenario:
      'Byte just powered on in Sector 01 and needs to restore its health counter before opening the first gate.',
    simplifiedScenario:
      'Byte woke up in Sector 01 and needs to check how many lives are saved.',
    taskDescription:
      'Collect the two working memory statements and assemble them in order so Byte first creates the variable lives with 3, then prints the stored number without quotes.',
    simplifiedTaskDescription:
      'Collect the two real code blocks and place them in order: first save 3 in lives, then print lives.',
    requirements: [
      'Declare the variable lives and assign it the numeric value 3.',
      'Print the variable lives (no quotes around lives) after declaring it.',
      'Leave out any distractor blocks that store text or print the literal word "lives".',
    ],
    expectedBehavior: 'Creates lives = 3 in memory and prints the number 3 to the console.',
    successCondition: 'Assemble the 2 required statements in top-to-bottom order with zero distractor blocks.',
    distractors: ['print("lives");', 'let lives = "three";'],
    codeSnippet: 'let lives = 3;\nprint(lives);',
    options: [
      { id: '3', label: '3' },
      { id: 'lives', label: '"lives"', errorCategory: 'type_mismatch' },
      { id: '0', label: '0', errorCategory: 'assignment_order' },
      { id: 'error', label: 'Error', errorCategory: 'syntax_or_logic' },
    ],
    expectedAnswer: '3',
    defaultErrorCategory: 'assignment_order',
    fallbackClues: [
      'Check what value is stored inside lives on line 1.',
      'Without quotes, print(lives) displays the value inside the variable, not the word "lives".',
      'Line 1 places the number 3 inside lives. Line 2 prints whatever number lives holds right now.',
    ],
    simplifiedFallbackClues: [
      'Look at line 1 to see what number lives holds.',
      'No quotes means print shows the value stored in lives, not the word "lives".',
      'Line 1 saves 3 in lives. Line 2 prints what is saved inside lives.',
    ],
  },
  {
    id: 'var-d1-2',
    levelId: 2,
    concept: 'variables',
    difficulty: 1,
    interactionType: 'code-input',
    questionTypeLabel: 'Complete the Code',
    title: 'Value Swap: Updating Energy',
    prompt: 'Type the final number stored in power after line 2 runs.',
    simplifiedPrompt: 'What number is saved in power after line 2 finishes?',
    scenario:
      'Byte’s battery starts at 4 units, and a nearby charger adds 6 more units into the same variable.',
    simplifiedScenario:
      'Byte’s power starts at 4 and gains 6 more units.',
    taskDescription:
      'Assemble the variable initialization followed by the update statement so power reads its current value, adds 6, and saves the new total.',
    simplifiedTaskDescription:
      'Place the starter line first, then the line that adds 6 to power.',
    requirements: [
      'Start by declaring let power = 4; before modifying it.',
      'Reassign power using power = power + 6; to add 6 to the existing value.',
      'Skip distractor blocks that overwrite power with 6 directly or declare a second variable.',
    ],
    expectedBehavior: 'Initializes power to 4 and updates power to 10.',
    successCondition: 'Snap the 2 matching power statements in order into the Code Builder.',
    distractors: ['power = 6;', 'let power = power + 6;'],
    codeSnippet: 'let power = 4;\npower = power + 6;\n// What is power now?',
    expectedAnswer: '10',
    acceptableAnswers: ['10'],
    defaultErrorCategory: 'overwrite_value',
    fallbackClues: [
      'Start with power = 4, then read the right side of line 2 first.',
      'power + 6 adds 6 to the current value of power before storing the result back into power.',
      'Replace power on the right side with 4: 4 + 6 gives the new number stored in power.',
    ],
    simplifiedFallbackClues: [
      'Start with power equal to 4. Read the right side of line 2 first.',
      'power + 6 adds 6 to the old value of power, then saves it back into power.',
      'Plug 4 into power on the right side: work out 4 + 6.',
    ],
  },
  {
    id: 'var-d2-1',
    levelId: 3,
    concept: 'variables',
    difficulty: 2,
    interactionType: 'choice',
    questionTypeLabel: 'Predict the Output',
    title: 'Score Counter: Copying Between Variables',
    prompt: 'What does print(a + b) output at the end?',
    simplifiedPrompt: 'What number does print(a + b) show at the end?',
    scenario:
      'Byte needs to back up register a into b, update a to a new value, and add both registers together.',
    simplifiedScenario:
      'Byte saves a into b, changes a to 2, and prints a + b.',
    taskDescription:
      'Collect the 4 statements in exact execution order: create a = 5, copy a into b, reassign a = 2, and print the combined sum a + b.',
    simplifiedTaskDescription:
      'Put the 4 steps in order: make a = 5, copy a into b, set a = 2, then print a + b.',
    requirements: [
      'Copy a into b while a still holds 5 so b keeps the backup value.',
      'Update a = 2 only after b = a has run.',
      'Finish with print(a + b); and ignore distractor blocks.',
    ],
    expectedBehavior: 'Keeps b as 5 while a becomes 2, outputting 7.',
    successCondition: 'Order all 4 valid statements top-to-bottom without distractors.',
    distractors: ['b = 2;', 'print(b - a);'],
    codeSnippet: 'let a = 5;\nlet b = a;\na = 2;\nprint(a + b);',
    options: [
      { id: '4', label: '4', errorCategory: 'overwrite_value' },
      { id: '7', label: '7' },
      { id: '10', label: '10', errorCategory: 'overwrite_value' },
      { id: '5', label: '5', errorCategory: 'assignment_order' },
    ],
    expectedAnswer: '7',
    defaultErrorCategory: 'overwrite_value',
    fallbackClues: [
      'Look closely at when b copies the value from a.',
      'Setting b = a copies the value 5 at that moment; changing a later does not change b.',
      'After line 2, b holds 5. On line 3, a changes to 2 while b stays 5. Now add a and b.',
    ],
    simplifiedFallbackClues: [
      'Check which line copies a into b.',
      'b = a copies the number 5 right then. Changing a later does not change b.',
      'On line 3, a becomes 2, and b is still 5. Add a + b.',
    ],
  },
  {
    id: 'var-d2-2',
    levelId: 4,
    concept: 'variables',
    difficulty: 2,
    interactionType: 'choice',
    questionTypeLabel: 'Identify the Error',
    title: 'Type Signal: String vs Number',
    prompt: 'What happens when "5" (in quotes) is added to 2?',
    simplifiedPrompt: 'What prints when text "5" is joined with 2 using +?',
    scenario:
      'A keypad signal arrived wrapped in quotation marks as text instead of a numeric value.',
    simplifiedScenario:
      'A signal arrived in quotes as text "5" instead of a plain number.',
    taskDescription:
      'Build the two-line signal check that stores the text string "5" in code and prints code + 2 so you can observe string concatenation.',
    simplifiedTaskDescription:
      'Put the two lines in order: save text "5" in code, then print code + 2.',
    requirements: [
      'Store the quoted string "5" inside the variable code.',
      'Print code + 2 on the second line to test text-plus-number behavior.',
      'Reject distractor blocks that use numeric 5 or add wrong variables.',
    ],
    expectedBehavior: 'Joins text "5" with 2 to produce "52".',
    successCondition: 'Snap the 2 matching string-type statements in sequence.',
    distractors: ['let code = 5;', 'print(code * 2);'],
    codeSnippet: 'let code = "5";\nprint(code + 2);',
    options: [
      { id: '7', label: '7', errorCategory: 'type_mismatch' },
      { id: '52', label: '"52"' },
      { id: '3', label: '3', errorCategory: 'type_mismatch' },
      { id: '5', label: '5', errorCategory: 'overwrite_value' },
    ],
    expectedAnswer: '52',
    defaultErrorCategory: 'type_mismatch',
    fallbackClues: [
      'Notice the quotation marks around "5" on line 1.',
      'Values inside quotes are text strings, so + joins characters together instead of doing math.',
      'Joining the text "5" with 2 places the digits side by side as a string.',
    ],
    simplifiedFallbackClues: [
      'Look at the quotes around "5" on line 1.',
      'Quotes mean text. With text, + puts pieces side by side instead of adding numbers.',
      'Put "5" and 2 side by side as text.',
    ],
  },
  {
    id: 'var-d3-1',
    levelId: 5,
    concept: 'variables',
    difficulty: 3,
    interactionType: 'code-input',
    questionTypeLabel: 'Trace the Swap',
    title: 'Core Calibration: Three-Variable Swap',
    prompt: 'What value is stored in x after these four lines finish?',
    simplifiedPrompt: 'What number is inside x after all 5 lines run?',
    scenario:
      'Two memory cores x (12) and y (20) must trade values cleanly without erasing either number mid-swap.',
    simplifiedScenario:
      'Byte needs to swap the values of x (12) and y (20) using a helper variable temp.',
    taskDescription:
      'Assemble all 5 swap statements in exact order: initialize x = 12 and y = 20, save x into temp, copy y into x, then restore temp into y.',
    simplifiedTaskDescription:
      'Place all 5 swap blocks in order: set x and y, back up x in temp, copy y to x, then copy temp to y.',
    requirements: [
      'Declare let x = 12; and let y = 20; at the start.',
      'Back up x into let temp = x; before overwriting x with y.',
      'Complete the swap with y = temp; and skip any direct overwrite traps.',
    ],
    expectedBehavior: 'Cleanly swaps values so x becomes 20 and y becomes 12.',
    successCondition: 'Arrange all 5 variable swap statements in exact sequential order.',
    distractors: ['x = temp;', 'let temp = 0;'],
    codeSnippet: 'let x = 12;\nlet y = 20;\nlet temp = x;\nx = y;\ny = temp;',
    expectedAnswer: '20',
    acceptableAnswers: ['20'],
    defaultErrorCategory: 'assignment_order',
    fallbackClues: [
      'Trace each assignment line from top to bottom and write down x, y, and temp.',
      'temp saves x so it is not lost when x is overwritten by y.',
      'On line 4, x receives y’s value (20). Line 5 updates y, leaving x untouched.',
    ],
    simplifiedFallbackClues: [
      'Follow each line from top to bottom and write down x, y, and temp.',
      'temp holds x safely before x gets the value from y.',
      'Line 4 puts y (20) into x. Line 5 only changes y, not x.',
    ],
  },
  {
    id: 'var-d3-2',
    levelId: 5,
    concept: 'variables',
    difficulty: 3,
    interactionType: 'choice',
    questionTypeLabel: 'Logic Problem',
    title: 'Core Calibration: Chain Reassignment',
    prompt: 'Which final value is printed?',
    simplifiedPrompt: 'What number prints on the last line?',
    scenario:
      'Byte’s calibration sequence doubles a seed signal n and then trims 1 unit before broadcasting the result.',
    simplifiedScenario:
      'Byte starts n at 3, doubles it, subtracts 1, and prints n.',
    taskDescription:
      'Collect the 4 calibration steps and arrange them so n starts at 3, doubles via n * 2, subtracts 1, and finally prints.',
    simplifiedTaskDescription:
      'Put the 4 steps in order: start n at 3, multiply by 2, subtract 1, then print n.',
    requirements: [
      'Initialize let n = 3; first.',
      'Multiply n = n * 2; before subtracting 1 with n = n - 1;.',
      'End with print(n); and omit extra distractor blocks.',
    ],
    expectedBehavior: 'Updates n from 3 -> 6 -> 5 and prints 5.',
    successCondition: 'Snap the 4 calibration statements in top-to-bottom order.',
    distractors: ['n = n + 2;', 'print(3);'],
    codeSnippet: 'let n = 3;\nn = n * 2;\nn = n - 1;\nprint(n);',
    options: [
      { id: '5', label: '5' },
      { id: '4', label: '4', errorCategory: 'assignment_order' },
      { id: '6', label: '6', errorCategory: 'overwrite_value' },
      { id: '2', label: '2', errorCategory: 'overwrite_value' },
    ],
    expectedAnswer: '5',
    defaultErrorCategory: 'overwrite_value',
    fallbackClues: [
      'Update n after line 2 before moving to line 3.',
      'Each assignment uses the newest value of n from the line directly above it.',
      'Line 2 turns 3 into 6. Then line 3 subtracts 1 from that 6.',
    ],
    simplifiedFallbackClues: [
      'Find the new n on line 2 first, then do line 3.',
      'Each line uses the newest number saved in n.',
      'Line 2 does 3 * 2 = 6. Next, line 3 subtracts 1 from 6.',
    ],
  },

  // ======================== CONDITIONS (Levels 6-10) ========================
  {
    id: 'cond-d1-1',
    levelId: 6,
    concept: 'conditions',
    difficulty: 1,
    interactionType: 'choice',
    questionTypeLabel: 'Predict the Output',
    title: 'First Gate: Simple Shield Threshold',
    prompt: 'What does this code print when shield is 80?',
    simplifiedPrompt: 'If shield is 80, which message prints?',
    scenario:
      'Byte enters the Logic Gates sector where a safety barrier checks whether shield energy meets the 50-unit minimum.',
    simplifiedScenario:
      'A gate checks if Byte’s shield (80) is at least 50.',
    taskDescription:
      'Assemble the complete if / else shield check in order: set shield to 80, test if shield >= 50 to print "Protected", otherwise print "Low".',
    simplifiedTaskDescription:
      'Put the if / else blocks in order: set shield = 80, check >= 50 for "Protected", else print "Low".',
    requirements: [
      'Set let shield = 80; before the condition check.',
      'Place the if (shield >= 50) { branch with print("Protected"); first.',
      'Follow with } else {, print("Low");, and closing } (skip any wrong operators).',
    ],
    expectedBehavior: 'Evaluates 80 >= 50 as true and prints "Protected".',
    successCondition: 'Interlock all 6 if / else lines in valid JavaScript block structure.',
    distractors: ['if (shield < 50) {', 'print("Both");'],
    codeSnippet: 'let shield = 80;\nif (shield >= 50) {\n  print("Protected");\n} else {\n  print("Low");\n}',
    options: [
      { id: 'Protected', label: '"Protected"' },
      { id: 'Low', label: '"Low"', errorCategory: 'inverted_comparison' },
      { id: 'Both', label: 'Both messages', simplifiedLabel: 'Both messages print', errorCategory: 'boolean_logic' },
      { id: 'None', label: 'Nothing', simplifiedLabel: 'Nothing prints', errorCategory: 'syntax_or_logic' },
    ],
    expectedAnswer: 'Protected',
    defaultErrorCategory: 'inverted_comparison',
    fallbackClues: [
      'Check whether 80 >= 50 is true or false.',
      'When an if condition is true, only the if block runs and the else block is skipped.',
      'Since 80 is greater than or equal to 50, look inside the first set of curly braces.',
    ],
    simplifiedFallbackClues: [
      'Check if 80 >= 50 is true or false.',
      'When the if check is true, only the if block runs. The else block is skipped.',
      '80 is greater than 50, so check what is inside the first { } block.',
    ],
  },
  {
    id: 'cond-d1-2',
    levelId: 7,
    concept: 'conditions',
    difficulty: 1,
    interactionType: 'choice',
    questionTypeLabel: 'Boundary Check',
    title: 'Borderline Check: Exact Match Boundary',
    prompt: 'If level is 10, which message prints?',
    simplifiedPrompt: 'When level is 10, which word prints?',
    scenario:
      'A rank scanner separates pilots strictly below level 10 ("Apprentice") from pilots at level 10 or above ("Decoder").',
    simplifiedScenario:
      'A scanner checks if level (10) is strictly smaller than 10.',
    taskDescription:
      'Collect and interlock the rank-check program using the strict less-than (<) operator so level 10 falls into the else branch.',
    simplifiedTaskDescription:
      'Build the rank check using level = 10 and if (level < 10) in exact order.',
    requirements: [
      'Start with let level = 10;.',
      'Use if (level < 10) { to print "Apprentice" only for levels below 10.',
      'Include } else { with print("Decoder"); and closing }.',
    ],
    expectedBehavior: 'Evaluates 10 < 10 as false and prints "Decoder".',
    successCondition: 'Assemble all 6 rank-check statements cleanly without distractors.',
    distractors: ['if (level <= 10) {', 'else if (level == 0) {'],
    codeSnippet: 'let level = 10;\nif (level < 10) {\n  print("Apprentice");\n} else {\n  print("Decoder");\n}',
    options: [
      { id: 'Apprentice', label: '"Apprentice"', errorCategory: 'boundary_equality' },
      { id: 'Decoder', label: '"Decoder"' },
      { id: '10', label: '10', errorCategory: 'syntax_or_logic' },
      { id: 'Error', label: 'Error', errorCategory: 'boundary_equality' },
    ],
    expectedAnswer: 'Decoder',
    defaultErrorCategory: 'boundary_equality',
    fallbackClues: [
      'Pay attention to the < symbol versus <=.',
      '< means strictly smaller than 10, so 10 itself makes 10 < 10 false.',
      'Because 10 < 10 is false, execution jumps straight to the else branch.',
    ],
    simplifiedFallbackClues: [
      'Look closely at the < sign.',
      '< means smaller than 10. It does not include 10, so 10 < 10 is false.',
      'Since the if check is false, the else block runs.',
    ],
  },
  {
    id: 'cond-d2-1',
    levelId: 8,
    concept: 'conditions',
    difficulty: 2,
    interactionType: 'code-input',
    questionTypeLabel: 'Predict the Output',
    title: 'Else Pathway: Tiered Score Chain',
    prompt: 'Type the exact word printed when score is 75 (without quotes).',
    simplifiedPrompt: 'Type the word that prints when score is 75 (do not type quotes).',
    scenario:
      'The Logic Gates prize dispenser assigns Gold (>= 90), Silver (>= 70), or Bronze using a top-down else-if chain.',
    simplifiedScenario:
      'A prize machine checks score (75) for Gold, Silver, or Bronze.',
    taskDescription:
      'Assemble the 8-line tiered condition chain from highest threshold (>= 90) down to >= 70 and the fallback else branch.',
    simplifiedTaskDescription:
      'Place score = 75 first, then check >= 90 (Gold), else if >= 70 (Silver), and else (Bronze).',
    requirements: [
      'Declare let score = 75; at the top.',
      'Order the checks from highest threshold (score >= 90) to middle (score >= 70).',
      'Include the fallback } else { printing "Bronze" and matching closing braces.',
    ],
    expectedBehavior: 'Skips Gold (75 >= 90 is false), matches Silver (75 >= 70), and prints "Silver".',
    successCondition: 'Snap all 8 statements of the Gold/Silver/Bronze ladder in top-to-bottom order.',
    distractors: ['} else if (score < 70) {', 'print("Platinum");'],
    codeSnippet: 'let score = 75;\nif (score >= 90) {\n  print("Gold");\n} else if (score >= 70) {\n  print("Silver");\n} else {\n  print("Bronze");\n}',
    expectedAnswer: 'Silver',
    acceptableAnswers: ['Silver', 'silver', '"Silver"'],
    defaultErrorCategory: 'boundary_equality',
    fallbackClues: [
      'Test each condition from top to bottom and stop at the first true branch.',
      '75 >= 90 is false, so move down to check the else if condition.',
      '75 >= 70 is true! That branch prints its word and skips the final else.',
    ],
    simplifiedFallbackClues: [
      'Check each rule from top to bottom. Stop at the first true rule.',
      '75 >= 90 is false, so check the next rule: 75 >= 70.',
      '75 >= 70 is true, so that middle branch prints its word.',
    ],
  },
  {
    id: 'cond-d2-2',
    levelId: 9,
    concept: 'conditions',
    difficulty: 2,
    interactionType: 'choice',
    questionTypeLabel: 'Boolean Logic',
    title: 'Dual Lock: AND vs OR Gate',
    prompt: 'What prints when isAdmin = false and hasPass = true?',
    simplifiedPrompt: 'If isAdmin is false and hasPass is true, what prints?',
    scenario:
      'A security door opens when a visitor holds EITHER admin clearance OR a valid pass.',
    simplifiedScenario:
      'A door opens if isAdmin OR hasPass is true.',
    taskDescription:
      'Build the dual-flag access check using the OR operator (||) after declaring isAdmin = false and hasPass = true.',
    simplifiedTaskDescription:
      'Set isAdmin and hasPass first, then build the if (isAdmin || hasPass) gate.',
    requirements: [
      'Declare let isAdmin = false; and let hasPass = true; before the if check.',
      'Use the OR operator || inside if (isAdmin || hasPass) {.',
      'Place print("Access Granted"); in the if branch and print("Denied"); in else.',
    ],
    expectedBehavior: 'Since hasPass is true, isAdmin || hasPass is true and prints "Access Granted".',
    successCondition: 'Assemble all 7 boolean gate lines in order without the && trap.',
    distractors: ['if (isAdmin && hasPass) {', 'hasPass = false;'],
    codeSnippet: 'let isAdmin = false;\nlet hasPass = true;\nif (isAdmin || hasPass) {\n  print("Access Granted");\n} else {\n  print("Denied");\n}',
    options: [
      { id: 'Access Granted', label: '"Access Granted"' },
      { id: 'Denied', label: '"Denied"', errorCategory: 'boolean_logic' },
      { id: 'Error', label: 'Error', errorCategory: 'syntax_or_logic' },
      { id: 'None', label: 'Nothing', simplifiedLabel: 'Nothing prints', errorCategory: 'boolean_logic' },
    ],
    expectedAnswer: 'Access Granted',
    defaultErrorCategory: 'boolean_logic',
    fallbackClues: [
      'Check what the || operator means in programming.',
      '|| means OR: the whole condition is true if AT LEAST ONE side is true.',
      'Even though isAdmin is false, hasPass is true — so the OR gate lets you through.',
    ],
    simplifiedFallbackClues: [
      'Look at the || sign in the if line.',
      '|| means OR: only ONE side needs to be true for the whole check to pass.',
      'Since hasPass is true, the OR check is true.',
    ],
  },
  {
    id: 'cond-d3-1',
    levelId: 10,
    concept: 'conditions',
    difficulty: 3,
    interactionType: 'choice',
    questionTypeLabel: 'Nested Conditions',
    title: 'Gatekeeper Trial: Nested Power Mode',
    prompt: 'What is printed when charge = 40 and ecoMode = true?',
    simplifiedPrompt: 'If charge is 40 and ecoMode is true, which word prints?',
    scenario:
      'Byte’s drive controller checks battery charge first, and inside that check decides between Turbo (!ecoMode) and Cruise mode.',
    simplifiedScenario:
      'Byte checks charge > 20 first, then checks !ecoMode inside to pick Turbo or Cruise.',
    taskDescription:
      'Assemble the nested if / else structure: declare charge = 40 and ecoMode = true, wrap the inner !ecoMode check inside charge > 20, and end with the outer Recharge fallback.',
    simplifiedTaskDescription:
      'Put charge and ecoMode first, then nest the !ecoMode check inside if (charge > 20).',
    requirements: [
      'Declare let charge = 40; and let ecoMode = true; at the top.',
      'Check if (charge > 20) { on the outer block and if (!ecoMode) { inside it.',
      'Match print("Turbo");, inner } else { print("Cruise"); }, and outer } else { print("Recharge"); }.',
    ],
    expectedBehavior: 'Enters charge > 20, sees !ecoMode is false, and prints "Cruise".',
    successCondition: 'Interlock all 10 lines of the nested condition cleanly.',
    distractors: ['if (ecoMode) {', 'print("Standby");'],
    codeSnippet: 'let charge = 40;\nlet ecoMode = true;\nif (charge > 20) {\n  if (!ecoMode) {\n    print("Turbo");\n  } else {\n    print("Cruise");\n  }\n} else {\n  print("Recharge");\n}',
    options: [
      { id: 'Turbo', label: '"Turbo"', errorCategory: 'boolean_logic' },
      { id: 'Cruise', label: '"Cruise"' },
      { id: 'Recharge', label: '"Recharge"', errorCategory: 'inverted_comparison' },
      { id: 'None', label: 'Nothing', simplifiedLabel: 'Nothing prints', errorCategory: 'syntax_or_logic' },
    ],
    expectedAnswer: 'Cruise',
    defaultErrorCategory: 'boolean_logic',
    fallbackClues: [
      'Check the outer condition (charge > 20) first, then notice the ! before ecoMode.',
      'The ! operator flips true to false. Since ecoMode is true, !ecoMode evaluates to false.',
      'Outer check 40 > 20 is true, then inner check !true is false, so the inner else branch runs.',
    ],
    simplifiedFallbackClues: [
      'Check the first rule (charge > 20), then look at ! before ecoMode.',
      '! flips true to false. Since ecoMode is true, !ecoMode is false.',
      '40 > 20 is true, then !true is false, so the inner else block runs.',
    ],
  },

  // ======================== LOOPS (Levels 11-15) ========================
  {
    id: 'loop-d1-1',
    levelId: 11,
    concept: 'loops',
    difficulty: 1,
    interactionType: 'code-input',
    questionTypeLabel: 'Predict the Count',
    title: 'First Cycle: Counting Loop Cycles',
    prompt: 'How many times does "Ping" print? Enter a number.',
    simplifiedPrompt: 'How many times does this loop print "Ping"? Type a number.',
    scenario:
      'In the Loop Dimension, Byte needs to broadcast a beacon pulse exactly 3 times using a compact for loop.',
    simplifiedScenario:
      'Byte needs to send a "Ping" signal 3 times with a for loop.',
    taskDescription:
      'Collect the 3 parts of the repeating beacon loop: the for header starting at 0 while i < 3, the print("Ping") body, and the closing brace.',
    simplifiedTaskDescription:
      'Put the 3 loop parts in order: for header (0 to < 3), print("Ping"), and closing }.',
    requirements: [
      'Begin with for (let i = 0; i < 3; i++) {.',
      'Place print("Ping"); inside the loop body.',
      'Close the loop with } and leave out off-by-one distractor headers.',
    ],
    expectedBehavior: 'Runs for i = 0, 1, 2 and prints "Ping" 3 times.',
    successCondition: 'Snap the 3 loop statements together in top-to-bottom order.',
    distractors: ['for (let i = 0; i <= 3; i++) {', 'i = i + 99;'],
    codeSnippet: 'for (let i = 0; i < 3; i++) {\n  print("Ping");\n}',
    expectedAnswer: '3',
    acceptableAnswers: ['3'],
    defaultErrorCategory: 'off_by_one',
    fallbackClues: [
      'List every value i takes starting from 0 while i < 3 stays true.',
      'i starts at 0, then becomes 1, then 2. When i reaches 3, is 3 < 3 true?',
      'Count the valid values: 0, 1, and 2. That gives the exact number of prints.',
    ],
    simplifiedFallbackClues: [
      'Write down each number i gets, starting at 0 while i < 3 is true.',
      'i goes 0, then 1, then 2. When i hits 3, 3 < 3 is false so it stops.',
      'Count how many numbers i used: 0, 1, and 2.',
    ],
  },
  {
    id: 'loop-d1-2',
    levelId: 12,
    concept: 'loops',
    difficulty: 1,
    interactionType: 'choice',
    questionTypeLabel: 'Identify the Error',
    title: 'Off-By-One Fix: Stopped Too Early',
    prompt: 'This loop should print 1, 2, 3, 4, 5, but it stops at 4. Which fix works?',
    simplifiedPrompt: 'This loop stops at 4 instead of 5. Pick the fix that prints 1 to 5.',
    scenario:
      'An orbital counter stops at 4 because its loop boundary uses < 5 instead of including 5.',
    simplifiedScenario:
      'A counter stops at 4 instead of 5 because of its loop rule.',
    taskDescription:
      'Reconstruct the existing buggy loop (starting at i = 1 with i < 5) so you can inspect why 5 is skipped.',
    simplifiedTaskDescription:
      'Put the 3 lines of the counting loop in order to inspect the i < 5 boundary.',
    requirements: [
      'Place for (let i = 1; i < 5; i++) { as the loop header.',
      'Put print(i); inside the loop body and finish with }.',
      'Ignore distractor blocks that break out early or jump by 2.',
    ],
    expectedBehavior: 'Prints 1, 2, 3, 4 and stops before 5 (revealing why <= 5 is needed).',
    successCondition: 'Assemble all 3 loop lines cleanly in order.',
    distractors: ['for (let i = 1; i > 5; i++) {', 'break;'],
    codeSnippet: 'for (let i = 1; i < 5; i++) {\n  print(i);\n}',
    options: [
      { id: 'le5', label: 'Change i < 5 to i <= 5' },
      { id: 'start0', label: 'Change let i = 1 to let i = 0', errorCategory: 'off_by_one' },
      { id: 'gt5', label: 'Change i < 5 to i > 5', errorCategory: 'infinite_or_early_stop' },
      { id: 'plus2', label: 'Change i++ to i += 2', errorCategory: 'off_by_one' },
    ],
    expectedAnswer: 'le5',
    defaultErrorCategory: 'off_by_one',
    fallbackClues: [
      'Look at the condition i < 5 when i equals 5.',
      'Because 5 < 5 is false, the loop exits right before printing 5.',
      'Use an inclusive comparison operator so 5 is included before stopping.',
    ],
    simplifiedFallbackClues: [
      'Check what happens to i < 5 when i reaches 5.',
      '5 < 5 is false, so the loop quits before printing 5.',
      'Pick the operator that also allows i to equal 5.',
    ],
  },
  {
    id: 'loop-d2-1',
    levelId: 13,
    concept: 'loops',
    difficulty: 2,
    interactionType: 'code-input',
    questionTypeLabel: 'Trace the Accumulator',
    title: 'Accumulator Core: Running Total',
    prompt: 'What number is printed at the end of this loop?',
    simplifiedPrompt: 'What final total prints after the loop finishes?',
    scenario:
      'Byte’s energy accumulator must sum charge packets 1, 2, 3, and 4 without resetting sum inside the loop.',
    simplifiedScenario:
      'Byte adds 1 + 2 + 3 + 4 into sum using a for loop.',
    taskDescription:
      'Assemble the 5-line accumulator: initialize sum = 0 before the loop, run i from 1 to <= 4 adding i into sum, close the loop, and print(sum) afterward.',
    simplifiedTaskDescription:
      'Set sum = 0 first, loop i from 1 to 4 adding sum + i, close the loop, then print(sum).',
    requirements: [
      'Declare let sum = 0; outside and before the for loop.',
      'Inside for (let i = 1; i <= 4; i++) {, accumulate with sum = sum + i;.',
      'Place print(sum); after the closing } so only the final total prints.',
    ],
    expectedBehavior: 'Accumulates 0 + 1 + 2 + 3 + 4 and prints 10.',
    successCondition: 'Snap all 5 accumulator statements in valid order without reset traps.',
    distractors: ['sum = i;', 'let sum = 100;'],
    codeSnippet: 'let sum = 0;\nfor (let i = 1; i <= 4; i++) {\n  sum = sum + i;\n}\nprint(sum);',
    expectedAnswer: '10',
    acceptableAnswers: ['10'],
    defaultErrorCategory: 'accumulator_reset',
    fallbackClues: [
      'Track sum after each step: i = 1, i = 2, i = 3, and i = 4.',
      'sum starts at 0 and keeps adding each new value of i without resetting.',
      'Add 1 + 2 + 3 + 4 step by step to get the final total.',
    ],
    simplifiedFallbackClues: [
      'Follow sum as i goes 1, 2, 3, and 4.',
      'sum starts at 0 and adds each i onto the running total.',
      'Add 1 + 2 + 3 + 4.',
    ],
  },
  {
    id: 'loop-d2-2',
    levelId: 14,
    concept: 'loops',
    difficulty: 2,
    interactionType: 'choice',
    questionTypeLabel: 'Predict the Output',
    title: 'While Sentinel: Countdown Drain',
    prompt: 'What is printed after the while loop finishes?',
    simplifiedPrompt: 'What number does fuel hold after the while loop stops?',
    scenario:
      'Byte’s thruster burns 3 fuel units per hop while fuel remains strictly above the 4-unit safety reserve.',
    simplifiedScenario:
      'A thruster subtracts 3 from fuel (10) while fuel > 4 is true.',
    taskDescription:
      'Collect and arrange the 5 while-loop blocks: start fuel = 10, test while (fuel > 4), subtract 3 each pass, close the loop, and print(fuel).',
    simplifiedTaskDescription:
      'Start fuel = 10, repeat fuel = fuel - 3 while fuel > 4, close }, then print(fuel).',
    requirements: [
      'Start with let fuel = 10; before while (fuel > 4) {.',
      'Update fuel = fuel - 3; inside the while loop so it terminates.',
      'Close the while block with } and finish with print(fuel);.',
    ],
    expectedBehavior: 'Drains 10 -> 7 -> 4, stops when 4 > 4 is false, and prints 4.',
    successCondition: 'Interlock all 5 while-loop lines in execution order.',
    distractors: ['while (fuel >= 4) {', 'fuel = fuel + 3;'],
    codeSnippet: 'let fuel = 10;\nwhile (fuel > 4) {\n  fuel = fuel - 3;\n}\nprint(fuel);',
    options: [
      { id: '4', label: '4' },
      { id: '1', label: '1', errorCategory: 'off_by_one' },
      { id: '7', label: '7', errorCategory: 'infinite_or_early_stop' },
      { id: '0', label: '0', errorCategory: 'infinite_or_early_stop' },
    ],
    expectedAnswer: '4',
    defaultErrorCategory: 'infinite_or_early_stop',
    fallbackClues: [
      'Subtract 3 from fuel only while fuel > 4 is true.',
      '10 > 4 (becomes 7), then 7 > 4 (becomes 4). Now check 4 > 4.',
      'Since 4 > 4 is false, the loop stops immediately before subtracting again.',
    ],
    simplifiedFallbackClues: [
      'Take away 3 from fuel only while fuel > 4 is true.',
      '10 goes to 7, then 7 goes to 4. Next check: is 4 > 4 true?',
      '4 > 4 is false, so the loop stops right away without subtracting 3 again.',
    ],
  },
  {
    id: 'loop-d3-1',
    levelId: 15,
    concept: 'loops',
    difficulty: 3,
    interactionType: 'code-input',
    questionTypeLabel: 'Trace Step Increments',
    title: 'Orbital Matrix: Stepping by Twos',
    prompt: 'What final value of count is printed?',
    simplifiedPrompt: 'What final number is saved in count at the end?',
    scenario:
      'Byte’s scanner hops across even orbital rings (2, 4, 6, 8) and increments count by 1 for each ring visited.',
    simplifiedScenario:
      'A loop jumps i by 2 from 2 to 8 and adds 1 to count each time.',
    taskDescription:
      'Build the 5-line step-increment counter: initialize count = 0, step i from 2 to <= 8 using i += 2, increment count by 1, close }, and print(count).',
    simplifiedTaskDescription:
      'Set count = 0, loop i from 2 to 8 by +2, add 1 to count inside, close }, then print(count).',
    requirements: [
      'Declare let count = 0; before the loop.',
      'Use for (let i = 2; i <= 8; i += 2) { and count = count + 1; inside.',
      'Close with } and finish with print(count);.',
    ],
    expectedBehavior: 'Visits i = 2, 4, 6, 8 and prints final count 4.',
    successCondition: 'Snap all 5 loop-counter statements in exact order.',
    distractors: ['count = count + i;', 'for (let i = 2; i < 8; i += 2) {'],
    codeSnippet: 'let count = 0;\nfor (let i = 2; i <= 8; i += 2) {\n  count = count + 1;\n}\nprint(count);',
    expectedAnswer: '4',
    acceptableAnswers: ['4'],
    defaultErrorCategory: 'off_by_one',
    fallbackClues: [
      'Notice i increases by 2 each iteration (i += 2), while count increases by 1.',
      'Write down the values i takes: 2, 4, 6, 8. Each valid i adds 1 to count.',
      'Count how many even steps happen from 2 through 8 inclusive.',
    ],
    simplifiedFallbackClues: [
      'i goes up by 2 each turn (i += 2), while count goes up by 1.',
      'i takes these values: 2, 4, 6, 8. Each one adds 1 to count.',
      'Count how many steps happen from 2 up to 8.',
    ],
  },

  // ======================== FUNCTIONS (Levels 16-22) ========================
  {
    id: 'fn-d1-1',
    levelId: 16,
    concept: 'functions',
    difficulty: 1,
    interactionType: 'code-input',
    questionTypeLabel: 'Predict the Output',
    title: 'Module Spark: Calling a Function',
    prompt: 'What number does print(addFive(7)) output?',
    simplifiedPrompt: 'What number prints when addFive(7) runs?',
    scenario:
      'In the Function Lab, Byte builds its first reusable booster module addFive(n) and tests it with 7.',
    simplifiedScenario:
      'Byte creates a function addFive(n) that adds 5 and runs it with 7.',
    taskDescription:
      'Assemble the function definition first (header, return n + 5;, closing }), then invoke print(addFive(7)); afterward.',
    simplifiedTaskDescription:
      'Build function addFive(n) with return n + 5; first, then call print(addFive(7));.',
    requirements: [
      'Define function addFive(n) { with return n + 5; inside and closing }.',
      'Call print(addFive(7)); after the closing brace.',
      'Reject distractors that forget return or pass wrong arguments.',
    ],
    expectedBehavior: 'Passes 7 into n, returns 12, and prints 12.',
    successCondition: 'Snap all 4 function definition and call blocks in order.',
    distractors: ['n + 5;', 'print(addFive());'],
    codeSnippet: 'function addFive(n) {\n  return n + 5;\n}\nprint(addFive(7));',
    expectedAnswer: '12',
    acceptableAnswers: ['12'],
    defaultErrorCategory: 'parameter_order',
    fallbackClues: [
      'When addFive(7) is called, parameter n takes the value 7.',
      'Inside the function, n + 5 runs and return sends that result back.',
      'Substitute 7 in place of n inside return n + 5.',
    ],
    simplifiedFallbackClues: [
      'Calling addFive(7) puts 7 into n.',
      'The function adds 5 to n and sends the answer back with return.',
      'Put 7 in for n and work out 7 + 5.',
    ],
  },
  {
    id: 'fn-d1-2',
    levelId: 17,
    concept: 'functions',
    difficulty: 1,
    interactionType: 'choice',
    questionTypeLabel: 'Identify the Error',
    title: 'Return Conduit: Missing Return Value',
    prompt: 'Why does result equal undefined instead of 15?',
    simplifiedPrompt: 'Why is result empty (undefined) instead of 15?',
    scenario:
      'A multiplier module computes a * b into a local variable total, yet result outside receives undefined.',
    simplifiedScenario:
      'multiply(3, 5) multiplies a * b, but result ends up undefined.',
    taskDescription:
      'Assemble the 4-line multiply snippet in order so you can trace why missing return leaves result undefined.',
    simplifiedTaskDescription:
      'Put the 4 lines of multiply(a, b) in order to see what is missing inside.',
    requirements: [
      'Define function multiply(a, b) { with let total = a * b; and }.',
      'Assign let result = multiply(3, 5); after the function.',
      'Exclude distractor blocks that add a fake return or use wrong math.',
    ],
    expectedBehavior: 'Computes total = 15 locally, returns nothing, leaving result as undefined.',
    successCondition: 'Assemble the 4 statements matching the defective multiply module.',
    distractors: ['return a + b;', 'let result = a * b;'],
    codeSnippet: 'function multiply(a, b) {\n  let total = a * b;\n}\nlet result = multiply(3, 5);',
    options: [
      {
        id: 'no-return',
        label: 'The function computes total but never uses return',
        simplifiedLabel: 'The function does the math but forgets to return the answer',
      },
      {
        id: 'wrong-args',
        label: '3 and 5 are in the wrong order',
        simplifiedLabel: '3 and 5 are swapped',
        errorCategory: 'parameter_order',
      },
      {
        id: 'let-keyword',
        label: 'let cannot be used inside a function',
        simplifiedLabel: 'let does not work inside functions',
        errorCategory: 'scope_confusion',
      },
      {
        id: 'times-op',
        label: '* does not multiply numbers',
        simplifiedLabel: '* cannot multiply two numbers',
        errorCategory: 'syntax_or_logic',
      },
    ],
    expectedAnswer: 'no-return',
    defaultErrorCategory: 'missing_return',
    fallbackClues: [
      'Look at the last line inside multiply(a, b).',
      'Without a return statement, a local variable stays trapped inside the function.',
      'A function must explicitly return a value for let result = multiply(3, 5) to receive it.',
    ],
    simplifiedFallbackClues: [
      'Check what is missing at the end of multiply(a, b).',
      'Without return, the answer stays trapped inside the function.',
      'A function needs return to send its answer back to result.',
    ],
  },
  {
    id: 'fn-d2-1',
    levelId: 18,
    concept: 'functions',
    difficulty: 2,
    interactionType: 'code-input',
    questionTypeLabel: 'Argument Mapping',
    title: 'Parameter Link: Order Matters',
    prompt: 'What value is returned by calc(10, 3)?',
    simplifiedPrompt: 'What number does calc(10, 3) send back?',
    scenario:
      'Byte’s parameter router feeds 10 into first and 3 into second, where order and multiplication precedence both matter.',
    simplifiedScenario:
      'calc(first, second) receives 10 and 3 and returns first - second * 2.',
    taskDescription:
      'Interlock the 4 blocks for calc(first, second): function header, return first - second * 2;, closing brace, and print(calc(10, 3));.',
    simplifiedTaskDescription:
      'Build function calc(first, second) returning first - second * 2, then print(calc(10, 3));.',
    requirements: [
      'Define function calc(first, second) { with return first - second * 2;.',
      'Close the function body before calling print(calc(10, 3));.',
      'Skip distractor blocks with swapped parameters.',
    ],
    expectedBehavior: 'Maps first=10, second=3, computes 10 - (3 * 2) = 4, and prints 4.',
    successCondition: 'Snap all 4 parameter-mapping statements in top-to-bottom order.',
    distractors: ['return second - first * 2;', 'print(calc(3, 10));'],
    codeSnippet: 'function calc(first, second) {\n  return first - second * 2;\n}\nprint(calc(10, 3));',
    expectedAnswer: '4',
    acceptableAnswers: ['4'],
    defaultErrorCategory: 'parameter_order',
    fallbackClues: [
      'Match first = 10 and second = 3, and remember multiplication happens before subtraction.',
      'Multiply second * 2 before subtracting from first.',
      'Compute 3 * 2 = 6, then subtract that from 10.',
    ],
    simplifiedFallbackClues: [
      'Put 10 into first and 3 into second. Multiply before subtracting.',
      'Work out second * 2 first, then subtract from first.',
      'First do 3 * 2 = 6. Then subtract 6 from 10.',
    ],
  },
  {
    id: 'fn-d2-2',
    levelId: 19,
    concept: 'functions',
    difficulty: 2,
    interactionType: 'choice',
    questionTypeLabel: 'Scope Check',
    title: 'Local Scope: Inside vs Outside',
    prompt: 'What does print(points) output on the final line?',
    simplifiedPrompt: 'What number prints on the last line?',
    scenario:
      'Byte tests whether declaring let points = 50 inside boost() stays isolated from the outer points = 10.',
    simplifiedScenario:
      'Outer points is 10, while boost() creates its own private let points = 50.',
    taskDescription:
      'Assemble the 7-line scope experiment: declare outer points = 10, define boost() with its local let points = 50, call boost(), and finish with print(points).',
    simplifiedTaskDescription:
      'Set points = 10, build boost() with local points = 50 and return, call boost(), then print(points).',
    requirements: [
      'Declare let points = 10; first in outer scope.',
      'Inside function boost() {, declare let points = 50; and return points;.',
      'Call boost(); and then print(points); at the end.',
    ],
    expectedBehavior: 'Keeps outer points isolated at 10 even after boost() runs and prints 10.',
    successCondition: 'Order all 7 local-scope statements cleanly without overwriting outer points.',
    distractors: ['points = 50;', 'print(boost);'],
    codeSnippet: 'let points = 10;\nfunction boost() {\n  let points = 50;\n  return points;\n}\nboost();\nprint(points);',
    options: [
      { id: '10', label: '10' },
      { id: '50', label: '50', errorCategory: 'scope_confusion' },
      { id: '60', label: '60', errorCategory: 'scope_confusion' },
      { id: 'undefined', label: 'undefined', errorCategory: 'missing_return' },
    ],
    expectedAnswer: '10',
    defaultErrorCategory: 'scope_confusion',
    fallbackClues: [
      'Notice the keyword let inside boost() creates a separate local variable.',
      'A local variable declared with let inside a function does not overwrite the outer variable.',
      'Even though boost() returns 50, outer points was never reassigned and remains unchanged.',
    ],
    simplifiedFallbackClues: [
      'Notice let points inside boost() makes a separate private variable.',
      'A let variable made inside a function does not change the outer variable.',
      'The outer points starts at 10 and is never changed.',
    ],
  },
  {
    id: 'fn-d3-1',
    levelId: 20,
    concept: 'functions',
    difficulty: 3,
    interactionType: 'code-input',
    questionTypeLabel: 'Function Composition',
    title: 'Master Decoder Core: Composing Functions',
    prompt: 'What final value does print(decode(4)) output?',
    simplifiedPrompt: 'What final number prints when decode(4) runs?',
    scenario:
      'At the apex of Function Lab, Byte links helper function step(n) inside decode(x) to unlock the Master Core.',
    simplifiedScenario:
      'decode(x) calls helper step(x) and multiplies the answer by 2.',
    taskDescription:
      'Assemble both functions (step(n) returning n + 3, then decode(x) returning step(x) * 2) and finish with print(decode(4));.',
    simplifiedTaskDescription:
      'Build step(n) first, then decode(x) using step(x) * 2, and end with print(decode(4));.',
    requirements: [
      'Define function step(n) { returning n + 3; with its closing }.',
      'Define function decode(x) { returning step(x) * 2; with its closing }.',
      'Invoke print(decode(4)); on the final line and skip distractor math.',
    ],
    expectedBehavior: 'step(4) returns 7, decode(4) multiplies 7 * 2, and prints 14.',
    successCondition: 'Snap all 7 composed function lines in exact execution sequence.',
    distractors: ['return step(x + 2);', 'print(step(4));'],
    codeSnippet: 'function step(n) {\n  return n + 3;\n}\nfunction decode(x) {\n  return step(x) * 2;\n}\nprint(decode(4));',
    expectedAnswer: '14',
    acceptableAnswers: ['14'],
    defaultErrorCategory: 'missing_return',
    fallbackClues: [
      'Evaluate the inner function call step(4) before multiplying by 2.',
      'decode(4) calls step(4), which returns 4 + 3 = 7.',
      'Take the value returned by step(4) and multiply it by 2.',
    ],
    simplifiedFallbackClues: [
      'Solve the inner call step(4) first, then multiply by 2.',
      'step(4) runs 4 + 3 and returns 7.',
      'Take 7 from step(4) and multiply it by 2.',
    ],
  },
  {
    id: 'fn-d3-debug-21',
    levelId: 21,
    concept: 'functions',
    difficulty: 3,
    interactionType: 'choice',
    questionTypeLabel: 'Debugging & Repair',
    title: 'Debugging Lab: Repair the Gate Function',
    prompt: 'Expected behavior: getGate(level) must return "Open" when level > 10, and "Locked" otherwise. Right now getGate(15) prints "Locked". Which change fixes the bug?',
    simplifiedPrompt: 'getGate(15) should return "Open" when level > 10, but it returns "Locked". Pick the fix.',
    scenario:
      'A defective gate function in the Debugging Lab flips its return labels: high-level pilots above 10 are getting locked out while low levels pass.',
    simplifiedScenario:
      'getGate(level) returns the wrong status message when level > 10.',
    taskDescription:
      'Collect the 5 defective gate-module cubes in execution order on the 3D platform, leave out the distractors, then test and identify the exact repair.',
    simplifiedTaskDescription:
      'Place the 5 lines of getGate(level) in order on the platform, skip distractors, and run the module.',
    requirements: [
      'Start with function getGate(level) { and place if (level > 10) return "Locked"; inside.',
      'Follow with return "Open";, closing }, and print(getGate(15));.',
      'Exclude distractor blocks that alter the math instead of reconstructing the faulty module.',
    ],
    expectedBehavior: 'Identifies that "Locked" and "Open" are reversed inside getGate(level).',
    successCondition: 'Snap all 5 gate-module cubes in order without distractor blocks.',
    distractors: ['if (level < 10) return "Open";', 'return level + 10;'],
    codeSnippet: 'function getGate(level) {\n  if (level > 10) return "Locked";\n  return "Open";\n}\nprint(getGate(15));',
    options: [
      {
        id: 'swap-labels',
        label: 'Swap "Locked" and "Open" so level > 10 returns "Open"',
        simplifiedLabel: 'Swap "Locked" and "Open" return strings',
      },
      {
        id: 'use-eq',
        label: 'Change level > 10 to level === 10',
        simplifiedLabel: 'Change > 10 to === 10',
        errorCategory: 'boundary_equality',
      },
      {
        id: 'let-local',
        label: 'Add let level = 15; at the top of the file',
        simplifiedLabel: 'Add let level = 15 before the function',
        errorCategory: 'scope_confusion',
      },
      {
        id: 'no-return',
        label: 'Replace return with print inside getGate',
        simplifiedLabel: 'Remove return and only use print',
        errorCategory: 'missing_return',
      },
    ],
    expectedAnswer: 'swap-labels',
    defaultErrorCategory: 'inverted_comparison',
    fallbackClues: [
      'Trace getGate(15): 15 > 10 is true, so the first return statement executes immediately.',
      'Because return exits the function right away, returning "Locked" when level > 10 triggers the opposite behavior.',
      'Check which two output strings are in swapped positions inside getGate.',
    ],
    simplifiedFallbackClues: [
      'When level is 15, 15 > 10 is true so the first return runs right away.',
      'That first return currently sends back "Locked" instead of "Open".',
      'Look at how the two words inside return statements were swapped.',
    ],
  },
  {
    id: 'fn-d3-final-22',
    levelId: 22,
    concept: 'functions',
    difficulty: 3,
    interactionType: 'code-input',
    questionTypeLabel: 'Final Capstone Trace',
    title: 'The Final Codebreaker Challenge: Full System Core',
    prompt: 'What final number does print(decodeCore(5)) output?',
    simplifiedPrompt: 'What final number prints when decodeCore(5) runs?',
    scenario:
      'At the apex of World 04, Byte combines a variable accumulator, a for loop, a threshold condition, and a return function to unlock the master vault.',
    simplifiedScenario:
      'decodeCore(5) loops i from 1 to 5 and adds only values above 2 into total.',
    taskDescription:
      'Assemble all 8 blocks uniting variables (total = 0), loops (i = 1 to <= max), conditions (if i > 2), and return inside decodeCore(max), then finish with print(decodeCore(5));.',
    simplifiedTaskDescription:
      'Put the 8 blocks in order: decodeCore(max), total = 0, for loop, if (i > 2) add i, return total, and print(decodeCore(5)).',
    requirements: [
      'Define function decodeCore(max) { and initialize let total = 0; at the start of the body.',
      'Loop for (let i = 1; i <= max; i++) { and add i only when if (i > 2) total = total + i;.',
      'Close the loop, return total;, close the function, and invoke print(decodeCore(5)); without distractors.',
    ],
    expectedBehavior: 'Sums only loop values strictly greater than 2 (3 + 4 + 5) and prints 12.',
    successCondition: 'Assemble all 8 multi-concept statements in top-to-bottom sequence without distractors.',
    distractors: ['total = i;', 'if (i < 2) total = total + i;'],
    codeSnippet: 'function decodeCore(max) {\n  let total = 0;\n  for (let i = 1; i <= max; i++) {\n    if (i > 2) total = total + i;\n  }\n  return total;\n}\nprint(decodeCore(5));',
    expectedAnswer: '12',
    acceptableAnswers: ['12'],
    defaultErrorCategory: 'accumulator_reset',
    fallbackClues: [
      'List i from 1 to 5 and check the condition i > 2 for each iteration before updating total.',
      'Values 1 and 2 fail i > 2, so only 3, 4, and 5 get added onto total.',
      'Accumulate 0 + 3 + 4 + 5 step by step before return total sends back the result.',
    ],
    simplifiedFallbackClues: [
      'Check i for 1, 2, 3, 4, and 5 against the rule i > 2.',
      '1 and 2 are not > 2, so only 3, 4, and 5 get added to total.',
      'Add 3 + 4 + 5 to find what total returns.',
    ],
  },
];
