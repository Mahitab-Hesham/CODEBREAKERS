import type { ByteEmotion, ConceptId } from '../types/game';

export interface MissionConceptDoc {
  id: string;
  title: string;
  explanation: string;
  simplifiedExplanation: string;
  codeTitle: string;
  code: string;
  realLifeExample: string;
  simplifiedRealLifeExample?: string;
  keyTakeaway: string;
  simplifiedTakeaway?: string;
  byteEmotion: ByteEmotion;
  byteReaction: string;
}

export interface MissionDocumentation {
  worldId: number;
  topic: ConceptId;
  worldCode: string;
  worldName: string;
  missionLabel: string;
  introMessage: string;
  simplifiedIntroMessage?: string;
  readyMessage: string;
  simplifiedReadyMessage?: string;
  concepts: MissionConceptDoc[];
}

export const MISSION_DOCS_BY_WORLD: Record<number, MissionDocumentation> = {
  1: {
    worldId: 1,
    topic: 'variables',
    worldCode: 'WORLD 01',
    worldName: 'THE BEGINNING',
    missionLabel: 'Variables',
    introMessage:
      "Hey Codebreaker! Before we enter this mission, let's learn a few important concepts together. Don't worry, I'll guide you!",
    simplifiedIntroMessage:
      "Hi Codebreaker! Let's review 5 short steps about Variables before you start the puzzle.",
    readyMessage:
      "Your memory cells are calibrated! Tap 'I'm Ready – Start Mission' whenever you want to begin!",
    simplifiedReadyMessage:
      "Great job reviewing! Click 'I'm Ready – Start Mission' when you want to play.",
    concepts: [
      {
        id: 'var-what',
        title: 'What Is a Variable?',
        explanation:
          'A variable is a named container in your program that stores a piece of information so you can read or reuse it later. Programmers use variables to remember scores, player names, lives, and settings instead of repeating fixed numbers everywhere.',
        simplifiedExplanation:
          'A variable is a labeled box that holds a value. You give the box a name so your code can remember and use that value anytime.',
        codeTitle: 'Reading a Variable',
        code: `let lives = 3;\nlet player = "Byte";\n\nconsole.log(lives);   // Shows: 3\nconsole.log(player);  // Shows: "Byte"`,
        realLifeExample:
          'Think of labeled storage jars in a kitchen: a jar labeled "Sugar" holds sugar, and a jar labeled "Lives" holds how many lives you have left in a game.',
        simplifiedRealLifeExample:
          'Think of a jar with a name tag on it: the tag is the variable name, and what is inside is the value.',
        keyTakeaway:
          'Writing console.log(lives) without quotes prints the value stored inside lives (3), not the word "lives".',
        simplifiedTakeaway:
          'No quotes around a variable name prints the stored value (3), not its name.',
        byteEmotion: 'HAPPY',
        byteReaction:
          'Every program starts by remembering things — variables are how my memory works!',
      },
      {
        id: 'var-declare',
        title: 'Declaring & Initializing',
        explanation:
          'In modern JavaScript, we create a variable using the let keyword followed by a clear name, an equals sign (=), and a starting value. Giving a variable its first value is called initializing it.',
        simplifiedExplanation:
          'Use let followed by a name and = to create a variable and put a starting value inside it.',
        codeTitle: 'Creating Variables with let',
        code: `let score = 0;\nlet shieldLevel = 100;\nlet gateOpen = false;`,
        realLifeExample:
          'Before a soccer match begins, the scoreboard creates labels for Home and Away and initializes both to 0.',
        keyTakeaway:
          'In JavaScript, = means "store the value on the right inside the variable name on the left" — it is an assignment, not a math equation.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'Notice how = puts the right-hand value into the left-hand box!',
      },
      {
        id: 'var-types',
        title: 'Numbers, Strings & Booleans',
        explanation:
          'Variables can hold different types of data. Numbers store numeric values without quotes (like 42), Strings store text wrapped in quotes (like "5" or "Hello"), and Booleans store true or false switches.',
        simplifiedExplanation:
          'Numbers do math (no quotes). Strings hold text (inside quotes). Booleans are either true or false.',
        codeTitle: 'Watch Out for Quotes!',
        code: `let energy = 5;        // Number\nlet code = "5";        // String (text)\nlet isReady = true;    // Boolean\n\nconsole.log(energy + 2); // 7 (math)\nconsole.log(code + 2);   // "52" (joined text!)`,
        realLifeExample:
          'A house number "5" written on a mailbox is text for an address, whereas 5 apples in a basket is a number you can add to 2 more apples.',
        keyTakeaway:
          'Quotation marks turn digits into text! Adding "5" + 2 joins them side by side into "52" instead of 7.',
        byteEmotion: 'THINKING',
        byteReaction:
          'Ooh, watch those quotes! "5" and 5 behave very differently with +.',
      },
      {
        id: 'var-update',
        title: 'Updating & Copying Values',
        explanation:
          'Because variables created with let can change, you can update them using their current value (like power = power + 6). When you copy one variable into another (let b = a), b gets a snapshot of a at that exact moment.',
        simplifiedExplanation:
          'You can change a variable anytime. Copying let b = a copies the value once — later changes to a will not change b.',
        codeTitle: 'Updating & Snapshots',
        code: `let power = 4;\npower = power + 6;  // power is now 10\n\nlet a = 5;\nlet b = a;          // b copies 5\na = 2;              // b stays 5!\nconsole.log(a + b); // 2 + 5 = 7`,
        realLifeExample:
          'If you photocopy a note (b = a) and later cross out the original note to write something new, your photocopy still keeps the earlier text.',
        keyTakeaway:
          'JavaScript runs line by line from top to bottom. Always trace the newest value stored in each variable at the current line.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'Step through each line from top to bottom and keep track of the latest value!',
      },
      {
        id: 'var-remember',
        title: 'Remember! Swapping & Key Rules',
        explanation:
          'If you overwrite x directly with y (x = y), the old value of x disappears forever! To swap two variables safely, programmers store one value in a temporary third variable like temp first.',
        simplifiedExplanation:
          'Save one value in a temporary variable before overwriting so nothing gets lost during a swap.',
        codeTitle: 'Safe Three-Variable Swap',
        code: `let x = 12;\nlet y = 20;\nlet temp = x; // Save 12 first\nx = y;        // x becomes 20\ny = temp;     // y becomes 12`,
        realLifeExample:
          'To swap juice and water between two full glasses without spilling, you pour the juice into an empty third glass (temp) first.',
        keyTakeaway:
          'Remember: 1) No quotes means variable lookup, 2) Quotes create Strings, 3) Assignment reads right-to-left, and 4) Use temp to swap safely!',
        byteEmotion: 'HAPPY',
        byteReaction:
          "You've got the Variable fundamentals down! Ready to crack World 01?",
      },
    ],
  },
  2: {
    worldId: 2,
    topic: 'conditions',
    worldCode: 'WORLD 02',
    worldName: 'LOGIC GATES',
    missionLabel: 'Conditions',
    introMessage:
      "Hey Codebreaker! Welcome to Logic Gates. Before we route any signals, let's walk through how programs make smart decisions!",
    simplifiedIntroMessage:
      "Hi Codebreaker! Let's check 5 quick steps on how code uses true/false checks to choose paths.",
    readyMessage:
      "All logic circuits green! Hit 'I'm Ready – Start Mission' to test your decision gates!",
    simplifiedReadyMessage:
      "You are ready for Conditions! Click 'I'm Ready – Start Mission' to begin.",
    concepts: [
      {
        id: 'cond-what',
        title: 'What Are Conditions?',
        explanation:
          'A condition is a yes-or-no question (evaluating to true or false) that lets your program choose which path to take. Without conditions, every program would blindly run the exact same steps every single time.',
        simplifiedExplanation:
          'Conditions let your code ask a true-or-false question and pick what to do next based on the answer.',
        codeTitle: 'True or False Decisions',
        code: `let shield = 80;\nlet isSafe = shield >= 50; // true\nconsole.log(isSafe);`,
        realLifeExample:
          'When you look outside before leaving home: "Is it raining?" If true, you grab an umbrella; if false, you leave it behind.',
        keyTakeaway:
          'Every condition boils down to a single Boolean result: true or false.',
        byteEmotion: 'HAPPY',
        byteReaction:
          'Decisions give programs brains — every gate starts with true or false!',
      },
      {
        id: 'cond-ifelse',
        title: 'if & else Statements',
        explanation:
          'An if statement runs the code inside its curly braces { } only when its condition is true. Adding an else block provides a fallback path that runs only when the if condition is false — never both at once.',
        simplifiedExplanation:
          'If the check is true, the if block runs. Otherwise, the else block runs instead.',
        codeTitle: 'Choosing One Branch',
        code: `let shield = 80;\nif (shield >= 50) {\n  console.log("Protected");\n} else {\n  console.log("Low");\n}\n// Prints: "Protected"`,
        realLifeExample:
          'At a metro turnstile: if your card has enough balance, the gate opens; else, a red light tells you to top up.',
        keyTakeaway:
          'In an if / else pair, exactly ONE branch executes — as soon as the if check passes, else is skipped.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'Think of if / else like a railroad switch: the train takes one track or the other!',
      },
      {
        id: 'cond-elseif',
        title: 'Multi-Step else if Chains',
        explanation:
          'When you have more than two outcomes, chain else if checks between if and else. JavaScript tests conditions from top to bottom and stops immediately after running the very first branch that is true.',
        simplifiedExplanation:
          'else if lets you check extra options in order. The first true branch wins, and the rest are skipped.',
        codeTitle: 'Top-to-Bottom Priority',
        code: `let score = 75;\nif (score >= 90) {\n  console.log("Gold");\n} else if (score >= 70) {\n  console.log("Silver");\n} else {\n  console.log("Bronze");\n}`,
        realLifeExample:
          'Sorting arcade medals: first check if score earns Gold; if not, check Silver; otherwise award Bronze.',
        keyTakeaway:
          'Order matters! Even if multiple conditions look possible, only the FIRST matching branch in an if / else if chain runs.',
        byteEmotion: 'THINKING',
        byteReaction:
          'Always read else if ladders from top to bottom and stop at the first match.',
      },
      {
        id: 'cond-compare',
        title: 'Comparison Operators',
        explanation:
          'Use > (greater than), < (less than), >= (greater than or equal), <= (less than or equal), === (strictly equal), and !== (not equal) to compare values. Watch the exact boundary: 10 < 10 is false, while 10 <= 10 is true.',
        simplifiedExplanation:
          '< means strictly smaller, while <= includes the exact number too. Use === to check if two values match.',
        codeTitle: 'Boundary Precision',
        code: `let level = 10;\nconsole.log(level < 10);   // false\nconsole.log(level <= 10);  // true\nconsole.log(level === 10); // true`,
        realLifeExample:
          'A rollercoaster sign saying "Height must be at least 120cm" uses >= 120, so someone who is exactly 120cm tall gets to ride.',
        keyTakeaway:
          'Check boundary numbers carefully! < excludes the number itself, whereas <= includes it.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'One missing "=" in <= vs < is one of the most common logic bugs in coding!',
      },
      {
        id: 'cond-logic',
        title: 'Logical Operators (&&, ||, !)',
        explanation:
          'Combine or flip conditions using && (AND — true only if BOTH sides are true), || (OR — true if AT LEAST ONE side is true), and ! (NOT — flips true to false and false to true).',
        simplifiedExplanation:
          '&& needs both checks true. || needs just one check true. ! flips true into false (and vice versa).',
        codeTitle: 'Combining Conditions',
        code: `let isAdmin = false;\nlet hasPass = true;\n\nif (isAdmin || hasPass) {\n  console.log("Access Granted"); // Runs!\n}\nconsole.log(!hasPass); // false`,
        realLifeExample:
          'You unlock your phone if Face ID works OR (||) you enter the right PIN. To launch a rocket, fuel AND (&&) navigation must both be ready.',
        keyTakeaway:
          'Remember: && requires ALL true, || requires ANY ONE true, and ! reverses the Boolean!',
        byteEmotion: 'HAPPY',
        byteReaction:
          'Logic Gates mastered! Ready to decode World 02 with me?',
      },
    ],
  },
  3: {
    worldId: 3,
    topic: 'loops',
    worldCode: 'WORLD 03',
    worldName: 'LOOP DIMENSION',
    missionLabel: 'Loops',
    introMessage:
      "Hey Codebreaker! Welcome to the Loop Dimension. Before we fire up the orbital engines, let's master repeating actions cleanly!",
    simplifiedIntroMessage:
      "Hi Codebreaker! Let's look at 5 short steps on how loops repeat code cleanly.",
    readyMessage:
      "Loop counters synced! Press 'I'm Ready – Start Mission' when you're ready to enter World 03!",
    simplifiedReadyMessage:
      "Loops are ready to go! Click 'I'm Ready – Start Mission' to play World 03.",
    concepts: [
      {
        id: 'loop-what',
        title: 'What Is a Loop?',
        explanation:
          'A loop repeats a block of code automatically while a condition remains true. Instead of copying and pasting the same instruction 50 times, a loop lets you write it once and let the computer repeat it accurately.',
        simplifiedExplanation:
          'A loop repeats the same block of code multiple times automatically so you do not have to copy-paste it.',
        codeTitle: 'Automating Repetition',
        code: `for (let i = 0; i < 3; i++) {\n  console.log("Ping");\n}\n// Prints "Ping" 3 times`,
        realLifeExample:
          'A washing machine spins the drum repeatedly until the timer finishes, instead of someone turning it by hand one spin at a time.',
        keyTakeaway:
          'Loops save lines of code and eliminate manual repetition errors.',
        byteEmotion: 'HAPPY',
        byteReaction:
          'Robots love loops — repeating tasks fast without getting tired is our superpower!',
      },
      {
        id: 'loop-for',
        title: 'Anatomy of a for Loop',
        explanation:
          'A for loop has three parts inside parentheses separated by semicolons: 1) Initialization (let i = 0), 2) Condition (i < 3) checked BEFORE every pass, and 3) Update (i++) run AFTER every pass.',
        simplifiedExplanation:
          'A for loop sets a starting counter, checks if it should keep going, and updates the counter after each step.',
        codeTitle: 'Three Parts of a for Loop',
        code: `// Start at 0; keep going while i < 3; add 1 each step\nfor (let i = 0; i < 3; i++) {\n  console.log("Step:", i);\n}\n// Logs: 0, 1, 2`,
        realLifeExample:
          'Climbing stairs: start on step 0, keep stepping while step < 3, and add 1 to your step count after each stride.',
        keyTakeaway:
          'Starting at 0 with i < 3 runs for i = 0, 1, and 2 — that is 3 total cycles!',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'Init -> Check -> Run Body -> Update -> Check again! That is the loop rhythm.',
      },
      {
        id: 'loop-bounds',
        title: 'Loop Boundaries & Accumulators',
        explanation:
          'Be careful with < versus <= in loop conditions: starting at 1 with i < 5 stops at 4 (off-by-one!), whereas i <= 5 includes 5. When adding totals inside a loop, declare your accumulator variable (let sum = 0) BEFORE the loop starts.',
        simplifiedExplanation:
          'Use <= when you want to include the end number. Keep your running total variable outside the loop so it does not reset.',
        codeTitle: 'Running Sum Without Off-by-One',
        code: `let sum = 0;\nfor (let i = 1; i <= 4; i++) {\n  sum = sum + i;\n}\nconsole.log(sum); // 1 + 2 + 3 + 4 = 10`,
        realLifeExample:
          'A piggy bank starts at 0 before you drop coins in each day; if you emptied it before every coin, it would never accumulate!',
        keyTakeaway:
          'Always verify the first and last counter values, and initialize accumulator variables before the loop begins.',
        byteEmotion: 'THINKING',
        byteReaction:
          'Double-check whether the final number needs < or <= so you never land off by one!',
      },
      {
        id: 'loop-while',
        title: 'while Loops',
        explanation:
          'A while loop repeats as long as its condition stays true. It is ideal when you do not know the exact number of steps beforehand — for example, draining fuel or waiting until a target threshold is reached.',
        simplifiedExplanation:
          'A while loop keeps running as long as its condition is true, then stops the moment it turns false.',
        codeTitle: 'Condition-Based Countdown',
        code: `let fuel = 10;\nwhile (fuel > 4) {\n  fuel = fuel - 3;\n}\nconsole.log(fuel); // 10 -> 7 -> 4 (stops!)`,
        realLifeExample:
          'Pouring water into a glass while waterLevel < targetLine: you stop the instant the glass reaches the line.',
        keyTakeaway:
          'Always trace the condition right after each update: once 4 > 4 becomes false, the while loop exits immediately.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'Trace 10 -> 7 -> 4... then 4 > 4 is false, so the loop stops cleanly at 4!',
      },
      {
        id: 'loop-infinite',
        title: 'Avoiding Infinite Loops',
        explanation:
          'If a loop condition never becomes false — for example, forgetting to update the counter or updating it in the wrong direction — it creates an infinite loop that freezes your program.',
        simplifiedExplanation:
          'Every loop must change something inside its body so the condition eventually becomes false and the loop stops.',
        codeTitle: 'Safe Progress Toward Exit',
        code: `let count = 0;\nfor (let i = 2; i <= 8; i += 2) {\n  count = count + 1;\n}\nconsole.log(count); // Runs for 2, 4, 6, 8 -> 4`,
        realLifeExample:
          'Walking toward a finish line only ends if every step brings you closer; walking backwards forever never crosses it.',
        keyTakeaway:
          'Remember: Check 1) Start value, 2) Stop condition (< vs <=), 3) Step update (i++, i += 2, or fuel -= 3), so every loop terminates!',
        byteEmotion: 'HAPPY',
        byteReaction:
          'No infinite loops on our watch! Ready to orbit World 03?',
      },
    ],
  },
  4: {
    worldId: 4,
    topic: 'functions',
    worldCode: 'WORLD 04',
    worldName: 'FUNCTION LAB',
    missionLabel: 'Functions',
    introMessage:
      "Hey Codebreaker! Welcome to the Function Lab, our final sector. Let's learn how to build clean, reusable code machines together!",
    simplifiedIntroMessage:
      "Hi Codebreaker! Let's review 5 short steps on how functions take inputs and return results.",
    readyMessage:
      "All modules compiled! Tap 'I'm Ready – Start Mission' to enter the Function Lab!",
    simplifiedReadyMessage:
      "You are ready for Functions! Click 'I'm Ready – Start Mission' to enter World 04.",
    concepts: [
      {
        id: 'fn-what',
        title: 'What Is a Function?',
        explanation:
          'A function is a named, reusable block of code designed to perform a specific job. Instead of rewriting the same calculation in ten places, you package it once inside a function and call it whenever you need it.',
        simplifiedExplanation:
          'A function is a reusable recipe with a name. You write the steps once and run them anytime by calling that name.',
        codeTitle: 'Packaging Reusable Logic',
        code: `function greet() {\n  console.log("System Online!");\n}\n\ngreet(); // Runs the function\ngreet(); // Reuses it again`,
        realLifeExample:
          'A coffee machine button named "Brew": you do not rebuild the machine every morning — you just press Brew.',
        keyTakeaway:
          'Defining a function prepares the instructions; nothing runs until you actually call it with parentheses ().',
        byteEmotion: 'HAPPY',
        byteReaction:
          'Functions keep code clean, modular, and easy to upgrade!',
      },
      {
        id: 'fn-declare',
        title: 'Declaring & Calling Functions',
        explanation:
          'Use the function keyword, a descriptive name, parentheses ( ), and curly braces { } to declare a function. Later, write its name followed by parentheses — like addFive(7) — to invoke (run) it.',
        simplifiedExplanation:
          'Define a function with function name() { ... }, then run it by writing name().',
        codeTitle: 'Declaration vs Call',
        code: `function addFive(n) {\n  return n + 5;\n}\n\nlet result = addFive(7); // 12`,
        realLifeExample:
          'Writing a recipe on a card is declaring the function; actually cooking the dish for dinner is calling it.',
        keyTakeaway:
          'Forgetting the parentheses () refers to the function itself instead of running it.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'See how addFive(7) passes 7 right into n and gives back 12!',
      },
      {
        id: 'fn-params',
        title: 'Parameters & Arguments',
        explanation:
          'Parameters are the named input slots listed in a function definition, like (first, second). Arguments are the real values you pass in when calling it, like calc(10, 3) — matched strictly in order from left to right.',
        simplifiedExplanation:
          'Parameters are input placeholders in a function. Arguments are the real values you pass in, matched in exact order.',
        codeTitle: 'Order Matters!',
        code: `function calc(first, second) {\n  return first - second * 2;\n}\n\nconsole.log(calc(10, 3)); // 10 - (3 * 2) = 4`,
        realLifeExample:
          'When filling out a transfer form (fromAccount, toAccount), swapping the order sends money the wrong way!',
        keyTakeaway:
          'Always match each argument position to its parameter slot — first value goes to first parameter, second to second.',
        byteEmotion: 'THINKING',
        byteReaction:
          'Check parameter order AND math precedence: multiply before subtracting!',
      },
      {
        id: 'fn-return',
        title: 'Return Values',
        explanation:
          'The return statement sends a computed result back to wherever the function was called and exits the function immediately. If a function computes a value without using return, the caller receives undefined.',
        simplifiedExplanation:
          'Use return to send an answer out of a function. Without return, the function gives back undefined.',
        codeTitle: 'Returning Output Cleanly',
        code: `function broken(a, b) {\n  let total = a * b; // Missing return!\n}\nconsole.log(broken(3, 5)); // undefined\n\nfunction fixed(a, b) {\n  return a * b;\n}\nconsole.log(fixed(3, 5));  // 15`,
        realLifeExample:
          'An ATM that counts your cash inside the machine but never opens the dispenser slot leaves you empty-handed (undefined).',
        keyTakeaway:
          'If you want to store or combine a function’s result, the function MUST return that value.',
        byteEmotion: 'CURIOUS',
        byteReaction:
          'No return means undefined — remember to hand the answer back!',
      },
      {
        id: 'fn-scope',
        title: 'Scope & Composing Functions',
        explanation:
          'Variables declared with let inside a function live in local scope — they are isolated inside that function and do not overwrite outer variables with the same name. Functions can also call other helper functions to solve bigger tasks.',
        simplifiedExplanation:
          'let variables created inside a function stay private inside it. Functions can also call helper functions.',
        codeTitle: 'Local Scope & Helpers',
        code: `let points = 10;\nfunction boost() {\n  let points = 50; // Local copy only\n  return points;\n}\nboost();\nconsole.log(points); // Still 10!`,
        realLifeExample:
          'Writing a draft number on scratch paper inside a closed room does not change the official number posted on the hallway board outside.',
        keyTakeaway:
          'Remember: Inner let stays local, return hands answers back, and helper functions combine cleanly!',
        byteEmotion: 'PROUD',
        byteReaction:
          "You've learned all four core pillars of coding! Let's conquer the Function Lab!",
      },
    ],
  },
};
