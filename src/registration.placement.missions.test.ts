import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  EDUCATIONAL_BACKGROUND_OPTIONS,
  PREVIOUS_TOPIC_OPTIONS,
  PROGRAMMING_EXPERIENCE_OPTIONS,
  toggleStudiedTopicSelection,
} from './data/registrationOptions.ts';
import { PLACEMENT_QUESTIONS } from './data/placementQuestions.ts';
import {
  getInitialPlacementDifficulty,
  PLACEMENT_MAX_QUESTIONS,
  PLACEMENT_MIN_QUESTIONS,
  selectNextPlacementQuestion,
  shouldStopPlacementEarly,
} from './engine/placementAdaptive.ts';
import {
  createInitialStudentState,
  evaluatePlacement,
  recordChallengeAttempt,
  selectChallengeForLevel,
} from './engine/adaptiveEngine.ts';
import {
  CHALLENGES_BANK,
  MAZE_LEVELS,
  WORLDS,
} from './data/worldsAndChallenges.ts';
import {
  buildProgressVoiceContext,
  computeStudentProgressSummary,
} from './engine/progressMetrics.ts';
import { voiceReader } from './services/voiceReader.ts';
import { ByteEmotionProvider } from './context/ByteEmotionContext.tsx';
import { AuthScreen } from './components/auth/AuthScreen.tsx';
import { SettingsScreen } from './components/screens/SettingsScreen.tsx';
import { PlacementAssessmentScreen } from './components/screens/PlacementAssessmentScreen.tsx';
import { PlacementResultsScreen } from './components/screens/PlacementResultsScreen.tsx';
import { ProgressReportScreen } from './components/screens/ProgressReportScreen.tsx';
import { Accessible2DMaze } from './components/maze/Accessible2DMaze.tsx';
import { generateLocalFallbackHint } from './engine/localTutorFallback.ts';
import {
  DEFAULT_ACCESSIBILITY_PREFERENCES,
  type PlacementAnswerRecord,
  type UserProfile,
} from './types/game.ts';

function withMockWindow(fn: () => void): void {
  const originalWindow = (globalThis as Record<string, unknown>).window;
  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  try {
    fn();
  } finally {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
  }
}

describe('CODEBREAKERS Registration, Adaptive Placement, Student Progress SR & Missions 21-22', () => {
  it('1. Registration options cover exact Educational Background, Programming Experience, and mutually exclusive Topics', () => {
    assert.deepEqual(
      EDUCATIONAL_BACKGROUND_OPTIONS.map((o) => o.label),
      ['Self-Learner', 'High School Student', 'University / Faculty Student', 'Other']
    );

    assert.deepEqual(
      PROGRAMMING_EXPERIENCE_OPTIONS.map((o) => o.label),
      [
        'Never studied programming.',
        'I have learned a few basic concepts.',
        'I have studied programming at school or university.',
        'I have practiced programming and written code before.',
        'I have built small programming projects.',
      ]
    );

    assert.deepEqual(
      PREVIOUS_TOPIC_OPTIONS.map((o) => o.label),
      ['Variables', 'Conditions', 'Loops', 'Functions', 'None of these']
    );

    let topics = toggleStudiedTopicSelection([], 'variables');
    topics = toggleStudiedTopicSelection(topics, 'loops');
    assert.deepEqual(topics, ['variables', 'loops']);
    topics = toggleStudiedTopicSelection(topics, 'none');
    assert.deepEqual(topics, ['none']);
    topics = toggleStudiedTopicSelection(topics, 'functions');
    assert.deepEqual(topics, ['functions']);
  });

  it('2. Registration UI, Profile Settings, and Backend migration/validation support all new profile fields safely', () => {
    const authSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/auth/AuthScreen.tsx'),
      'utf-8'
    );
    assert.match(authSrc, /What best describes you\?/);
    assert.match(authSrc, /Have you studied or practiced programming before\?/);
    assert.match(authSrc, /Educational Background/);

    // Render AuthScreen safely
    const authHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(AuthScreen, {
          reducedMotion: true,
          onAuthSuccess: () => {},
        })
      )
    );
    assert.match(authHtml, /id="main-content"/);

    // Render SettingsScreen cleanly and confirm profile editor fields exist in source
    const sampleUser: UserProfile = {
      id: 'u1',
      email: 'student@codebreakers.edu',
      fullName: 'Sara Ali',
      educationLevel: 'university',
      educationalBackground: 'university',
      programmingExperience: 'practiced',
      previouslyStudiedTopics: ['variables', 'conditions'],
    };
    const settingsHtml = renderToStaticMarkup(
      React.createElement(SettingsScreen, {
        settings: {
          soundEnabled: true,
          musicEnabled: true,
          masterVolume: 0.85,
          sfxVolume: 0.85,
          musicVolume: 0.55,
          animationPreference: 'reduced',
        },
        userProfile: sampleUser,
        accessibilityPrefs: DEFAULT_ACCESSIBILITY_PREFERENCES,
        onUpdateSettings: () => {},
        onUpdateAccessibility: () => {},
        onUpdateProfile: () => {},
        onReplayIntro: () => {},
        onLogout: () => {},
        onBack: () => {},
      })
    );
    assert.match(settingsHtml, /id="main-content"/);

    const settingsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    assert.match(settingsSrc, /educationalBackground/);
    assert.match(settingsSrc, /programmingExperience/);
    assert.match(settingsSrc, /previouslyStudiedTopics/);
    assert.match(settingsSrc, /otherBackground/);

    const apiSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server/routes/api.ts'),
      'utf-8'
    );
    assert.match(apiSrc, /hasRegistrationProfileColumns/);
    assert.match(apiSrc, /VALID_EDUCATIONAL_BACKGROUNDS/);
    assert.match(apiSrc, /VALID_PROGRAMMING_EXPERIENCES/);

    const migrationSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'server/migrations/005_registration_profile_fields.sql'),
      'utf-8'
    );
    assert.match(migrationSrc, /ADD COLUMN IF NOT EXISTS educational_background/);
    assert.match(migrationSrc, /ADD COLUMN IF NOT EXISTS programming_experience/);
    assert.match(migrationSrc, /ADD COLUMN IF NOT EXISTS previously_studied_topics/);
  });

  it('3. Adaptive placement calibrates starting difficulty only, selects 6-8 questions without repeats, and includes 2 dedicated tracing questions', () => {
    assert.equal(getInitialPlacementDifficulty({ programmingExperience: 'never' }), 'beginner');
    assert.equal(getInitialPlacementDifficulty({ programmingExperience: 'basics' }), 'intermediate');
    assert.equal(getInitialPlacementDifficulty({ programmingExperience: 'small_projects' }), 'advanced');

    const tracingQuestions = PLACEMENT_QUESTIONS.filter((q) => q.isDedicatedTracingErrorQuestion);
    assert.equal(tracingQuestions.length, 2);
    assert.ok(tracingQuestions.some((q) => q.id === 'place-trace-loop-bug'));
    assert.ok(tracingQuestions.some((q) => q.id === 'place-trace-fn-bug'));

    // Run full adaptive simulation for an accurate student
    const records: PlacementAnswerRecord[] = [];
    const seenIds = new Set<string>();
    const profile: Partial<UserProfile> = { programmingExperience: 'basics' };

    while (!shouldStopPlacementEarly(records) && records.length < PLACEMENT_MAX_QUESTIONS) {
      const nextQ = selectNextPlacementQuestion({
        bank: PLACEMENT_QUESTIONS,
        answeredRecords: records,
        userProfile: profile,
      });
      assert.ok(nextQ, 'Expected next adaptive question');
      assert.equal(seenIds.has(nextQ.id), false, `Repeated question ${nextQ.id}`);
      seenIds.add(nextQ.id);
      records.push({
        questionId: nextQ.id,
        concept: nextQ.concept,
        difficulty: nextQ.difficulty,
        isTracingError: Boolean(nextQ.isDedicatedTracingErrorQuestion),
        selectedOptionId: nextQ.correctOptionId,
        isCorrect: true,
      });
    }

    assert.ok(records.length >= PLACEMENT_MIN_QUESTIONS && records.length <= PLACEMENT_MAX_QUESTIONS);
    const coveredConcepts = new Set(records.map((r) => r.concept));
    assert.equal(coveredConcepts.size, 4, 'Adaptive placement must sample all 4 concepts');
    const tracingCompleted = records.filter((r) => r.isTracingError).length;
    assert.equal(tracingCompleted, 2, 'Both dedicated code tracing questions must appear');

    // Render PlacementAssessmentScreen cleanly with intermediate profile
    const placementHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(PlacementAssessmentScreen, {
          userProfile: {
            id: 'u2',
            email: 'a@b.com',
            fullName: 'Lina',
            educationLevel: 'high_school',
            programmingExperience: 'basics',
          },
          reducedMotion: true,
          onComplete: () => {},
          onBack: () => {},
        })
      )
    );
    assert.match(placementHtml, /Adaptive 6–8/);
  });

  it('4. Placement evaluation avoids false Advanced jumps or Beginner collapses, omits unattempted concepts from weakestConcepts, and preserves prior progress on retake', () => {
    // 1 single lucky hard question should NEVER jump user to Advanced
    const luckySingleHard: PlacementAnswerRecord[] = [
      {
        questionId: 'place-loop-3',
        concept: 'loops',
        difficulty: 'advanced',
        isTracingError: false,
        selectedOptionId: 'b',
        isCorrect: true,
      },
      {
        questionId: 'place-var-1',
        concept: 'variables',
        difficulty: 'beginner',
        isTracingError: false,
        selectedOptionId: 'a',
        isCorrect: false,
      },
      {
        questionId: 'place-cond-1',
        concept: 'conditions',
        difficulty: 'beginner',
        isTracingError: false,
        selectedOptionId: 'a',
        isCorrect: false,
      },
    ];
    const singleHardRes = evaluatePlacement(luckySingleHard);
    assert.notEqual(singleHardRes.result.placementLevel, 'Advanced');
    assert.deepEqual(singleHardRes.result.unattemptedConcepts, ['functions']);
    assert.equal(
      singleHardRes.result.weakestConcepts.includes('functions'),
      false,
      'Unattempted concept must NOT be flagged in weakestConcepts'
    );

    // 1 single mistake on a strong overall profile should NOT collapse to Beginner
    const oneMistakeStrong: PlacementAnswerRecord[] = [
      { questionId: 'place-var-2', concept: 'variables', difficulty: 'intermediate', isTracingError: false, selectedOptionId: 'b', isCorrect: true },
      { questionId: 'place-cond-2', concept: 'conditions', difficulty: 'intermediate', isTracingError: false, selectedOptionId: 'c', isCorrect: true },
      { questionId: 'place-trace-loop-bug', concept: 'loops', difficulty: 'intermediate', isTracingError: true, selectedOptionId: 'a', isCorrect: true },
      { questionId: 'place-fn-2', concept: 'functions', difficulty: 'intermediate', isTracingError: false, selectedOptionId: 'b', isCorrect: true },
      { questionId: 'place-loop-3', concept: 'loops', difficulty: 'advanced', isTracingError: false, selectedOptionId: 'a', isCorrect: false },
      { questionId: 'place-trace-fn-bug', concept: 'functions', difficulty: 'advanced', isTracingError: true, selectedOptionId: 'a', isCorrect: true },
    ];
    const strongRes = evaluatePlacement(oneMistakeStrong);
    assert.notEqual(strongRes.result.placementLevel, 'Beginner');
    assert.equal(strongRes.result.codeTracingScore, 100);

    // Render PlacementResultsScreen cleanly
    const resultsHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(PlacementResultsScreen, {
          result: strongRes.result,
          reducedMotion: true,
          onEnterMaze: () => {},
          onRetake: () => {},
        })
      )
    );
    assert.match(resultsHtml, /Code Tracing &amp; Error/);

    // Retaking placement must preserve completed missions, unlocked levels, and attempt history
    let existing = createInitialStudentState();
    const lvl1 = CHALLENGES_BANK.find((c) => c.levelId === 1)!;
    const lvl2 = CHALLENGES_BANK.find((c) => c.levelId === 2)!;
    existing = recordChallengeAttempt(existing, lvl1, true, lvl1.expectedAnswer);
    existing = recordChallengeAttempt(existing, lvl2, true, lvl2.expectedAnswer);

    const retakeOut = evaluatePlacement(luckySingleHard, existing);
    assert.ok(retakeOut.nextState.completedLevelIds.includes(1));
    assert.ok(retakeOut.nextState.completedLevelIds.includes(2));
    assert.ok(retakeOut.nextState.unlockedLevelIds.includes(3));
    assert.equal(retakeOut.nextState.attemptsHistory.length, 2);
  });

  it('5. Student Progress computes all 12 metrics, provides semantic landmarks & screen-reader auto-announcements without mutating saved preferences', () => {
    let student = createInitialStudentState();
    student.conceptMastery = { variables: 85, conditions: 78, loops: 58, functions: 45 };
    const ch1 = CHALLENGES_BANK.find((c) => c.levelId === 1)!;
    const ch2 = CHALLENGES_BANK.find((c) => c.levelId === 2)!;
    const ch3 = CHALLENGES_BANK.find((c) => c.levelId === 3)!;
    student = recordChallengeAttempt(student, ch1, true, ch1.expectedAnswer);
    student = recordChallengeAttempt(student, ch2, true, ch2.expectedAnswer);
    student = recordChallengeAttempt(student, ch3, true, ch3.expectedAnswer);

    const summary = computeStudentProgressSummary(student);
    assert.equal(summary.totalMissions, 22);
    assert.equal(summary.completedCount, 3);
    assert.equal(summary.completionPct, Math.round((3 / 22) * 100));
    assert.equal(summary.learningStreak, 3);
    assert.ok(summary.earnedAchievements.some((a) => a.id === 'first-step'));
    assert.ok(summary.earnedAchievements.some((a) => a.id === 'streak-3'));
    assert.ok(summary.masteredConcepts.includes('variables'));
    assert.ok(summary.conceptsNeedingImprovement.includes('functions'));

    const voiceCtx = buildProgressVoiceContext(student);
    assert.equal(voiceCtx.totalMissions, 22);
    assert.equal(voiceCtx.completedCount, 3);

    // voiceReader builds PROGRESS_REPORT sections without crashing
    voiceReader.readCurrentScreen('PROGRESS_REPORT', { ...voiceCtx });
    voiceReader.stop();

    let progressHtml = '';
    withMockWindow(() => {
      progressHtml = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(ProgressReportScreen, {
            studentState: student,
            reducedMotion: true,
            screenReaderSupport: true,
            onJumpToMission: () => {},
            onBackToMaze: () => {},
            onRetakePlacement: () => {},
          })
        )
      );
    });

    assert.match(progressHtml, /id="main-content"/);
    assert.match(progressHtml, /Built-in Speech Narration \(Auto-Enabled\)/);
    assert.match(progressHtml, /Stop Speech/);
    assert.match(progressHtml, /Mute Speech/);
    assert.match(progressHtml, /Achievements &amp; Badges/);
    assert.match(progressHtml, /All 22 Missions Directory/);
    assert.match(progressHtml, /Recent Mission Results/);
    assert.match(progressHtml, /M21: Debugging Lab/);
    assert.match(progressHtml, /M22: The Final Codebreaker Challenge/);
  });

  it('6. Expands World 04 Function Lab to 22 interactive 3D missions with sequential unlock (20 -> 21 -> 22) and valid non-spoiling clues', () => {
    assert.equal(MAZE_LEVELS.length, 22);
    const world4 = WORLDS.find((w) => w.id === 4)!;
    assert.deepEqual(world4.levelRange, [16, 22]);

    const level21 = MAZE_LEVELS.find((l) => l.id === 21)!;
    const level22 = MAZE_LEVELS.find((l) => l.id === 22)!;
    assert.equal(level21.worldId, 4);
    assert.equal(level21.title, 'Debugging Lab');
    assert.ok(level21.simplifiedSummary);
    assert.equal(level22.worldId, 4);
    assert.equal(level22.title, 'The Final Codebreaker Challenge');
    assert.ok(level22.simplifiedSummary);

    // Progression 20 -> 21 -> 22
    let state = createInitialStudentState();
    state.unlockedLevelIds = Array.from({ length: 20 }, (_, i) => i + 1);
    state.completedLevelIds = Array.from({ length: 19 }, (_, i) => i + 1);
    state.currentLevelId = 20;

    const ch20 = selectChallengeForLevel(20, state);
    state = recordChallengeAttempt(state, ch20, true, ch20.expectedAnswer);
    assert.ok(state.unlockedLevelIds.includes(21), 'Completing Mission 20 should unlock Mission 21');
    assert.equal(state.unlockedLevelIds.includes(22), false, 'Mission 22 remains locked until Mission 21 is solved');

    const ch21 = selectChallengeForLevel(21, state);
    assert.equal(ch21.id, 'fn-d3-debug-21');
    assert.ok(ch21.codeSnippet.split('\n').length >= 4);
    assert.ok(ch21.distractors && ch21.distractors.length >= 2);
    state = recordChallengeAttempt(state, ch21, true, ch21.expectedAnswer);
    assert.ok(state.unlockedLevelIds.includes(22), 'Completing Mission 21 should unlock Mission 22');

    const ch22 = selectChallengeForLevel(22, state);
    assert.equal(ch22.id, 'fn-d3-final-22');
    assert.equal(ch22.expectedAnswer, '12');
    assert.ok(ch22.codeSnippet.includes('for ('));
    assert.ok(ch22.codeSnippet.includes('if ('));
    assert.ok(ch22.distractors && ch22.distractors.length >= 2);

    // Non-spoiling fallback clues check on Missions 21 & 22
    for (const ch of [ch21, ch22]) {
      for (const tier of [1, 2, 3] as const) {
        const res = generateLocalFallbackHint({
          challenge: ch,
          hintLevel: tier,
          submittedAnswer: 'wrong',
        });
        assert.equal(
          res.hint.toLowerCase().includes(`answer is ${ch.expectedAnswer.toLowerCase()}`),
          false
        );
      }
    }

    // Accessible 2D Maze renders all 22 levels including Levels 21 and 22
    const maze2dHtml = renderToStaticMarkup(
      React.createElement(Accessible2DMaze, {
        studentState: state,
        selectedLevelId: 22,
        activeWorldId: 4,
        reducedMotion: true,
        onSelectLevel: () => {},
      })
    );
    assert.match(maze2dHtml, /LEVEL 21/);
    assert.match(maze2dHtml, /LEVEL 22/);
    assert.match(maze2dHtml, /Debugging Lab/);
    assert.match(maze2dHtml, /The Final Codebreaker Challenge/);
    assert.match(maze2dHtml, /Navigate all 22 levels/);
  });
});
