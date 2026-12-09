import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  BYTE_EMOTION_LABELS,
  ByteEmotionProvider,
  formatByteAnnouncement,
} from './context/ByteEmotionContext.tsx';
import { ByteMascot } from './components/common/ByteMascot.tsx';
import { AccessibleListbox } from './components/common/AccessibleListbox.tsx';
import { ByteTutorPanel } from './components/tutor/ByteTutorPanel.tsx';
import { PlacementAssessmentScreen } from './components/screens/PlacementAssessmentScreen.tsx';
import { PlacementResultsScreen } from './components/screens/PlacementResultsScreen.tsx';
import { MissionDocumentationScreen } from './components/screens/MissionDocumentationScreen.tsx';
import { ProgressReportScreen } from './components/screens/ProgressReportScreen.tsx';
import { HowToPlayScreen } from './components/screens/HowToPlayScreen.tsx';
import { ChallengeScreen } from './components/screens/ChallengeScreen.tsx';
import { CodingMazeScreen } from './components/screens/CodingMazeScreen.tsx';
import { Accessible2DMaze } from './components/maze/Accessible2DMaze.tsx';
import { PLACEMENT_QUESTIONS } from './data/placementQuestions.ts';
import { CHALLENGES_BANK, MAZE_LEVELS, WORLDS } from './data/worldsAndChallenges.ts';
import { MISSION_DOCS_BY_WORLD } from './data/missionDocs.ts';
import { generateLocalFallbackHint } from './engine/localTutorFallback.ts';
import { createInitialStudentState } from './engine/adaptiveEngine.ts';
import type { ByteEmotion, StudentState } from './types/game.ts';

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

describe('Accessibility Phase 3: Screen Reader, ARIA & Cognitive Accessibility', () => {
  it('1. Byte AI Tutor uses semantic HTML, polite non-streaming announcements, descriptive hint labels, accessible alerts, and never moves focus', () => {
    const tutorSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tutor/ByteTutorPanel.tsx'),
      'utf-8'
    );

    assert.match(tutorSource, /aria-live="polite"/);
    assert.match(tutorSource, /aria-atomic="true"/);
    assert.match(tutorSource, /!tutorResponse\?\.streaming/);
    assert.match(tutorSource, /lastAnnouncementKeyRef/);
    assert.doesNotMatch(tutorSource, /\.focus\(/, 'ByteTutorPanel must not automatically move focus when hints arrive');

    const tutorHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ByteTutorPanel, {
          reducedMotion: true,
          hintLevel: 2,
          loadingHint: false,
          connectionState: 'AI_TEMPORARILY_UNAVAILABLE',
          tutorResponse: {
            whyIncorrect: 'Adding string quotes turns a digit into text.',
            hint: 'Check line 2 for double quotes.',
            encouragement: 'Trace one line at a time!',
            hintLevel: 2,
            source: 'local-fallback',
          },
          tutorNotice: 'Gemini AI is busy. Using local hint.',
          misconception: null,
          isSolved: false,
          onRequestHint: () => {},
          onRetryAiTutor: () => {},
        })
      )
    );

    assert.match(tutorHtml, /<aside[^>]*aria-label="Byte AI Programming Tutor"/);
    assert.match(tutorHtml, /<header/);
    assert.match(tutorHtml, /<article[^>]*aria-label="Hint 2 · Concept response"/);
    assert.match(tutorHtml, /role="status"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
    assert.match(tutorHtml, /role="alert"[^>]*aria-live="polite"[^>]*aria-atomic="true"/);
    assert.match(tutorHtml, /aria-label="Request Hint 1 · Clue: Gentle clue without spoiling the answer"/);
    assert.match(tutorHtml, /aria-label="Request Hint 2 · Concept: Explains the core programming rule"/);
    assert.match(tutorHtml, /aria-label="Request Hint 3 · Guided: Step-by-step guided trace"/);
    assert.match(tutorHtml, /aria-label="Retry AI Tutor connection"/);
  });

  it('2. Byte Emotion announcements are polite, concise, deduplicated, free of visual frame details, and ByteMascot hides 3D canvas frames', () => {
    const emotions: ByteEmotion[] = [
      'THINKING',
      'CURIOUS',
      'HAPPY',
      'CELEBRATING',
      'PROUD',
      'EXCITED',
      'SAD',
    ];
    for (const emotion of emotions) {
      const text = formatByteAnnouncement(emotion, 'Custom test message');
      assert.ok(text && text.includes(BYTE_EMOTION_LABELS[emotion]));
      assert.doesNotMatch(text, /(frame|rotation|halo|radians|mesh|opacity|scale)/i);
    }
    assert.equal(formatByteAnnouncement('IDLE', 'Anything'), null);

    const contextSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/context/ByteEmotionContext.tsx'),
      'utf-8'
    );
    assert.match(contextSource, /lastAnnouncedKeyRef/);
    assert.match(contextSource, /1500/);

    const mascotHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ByteMascot, {
          emotion: 'PROUD',
          reducedMotion: true,
        })
      )
    );
    assert.match(mascotHtml, /role="img"[^>]*data-byte-emotion="PROUD"[^>]*aria-label="Byte looks proud"/);
    assert.match(mascotHtml, /<div aria-hidden="true" class="relative z-10 h-full w-full"/);
    assert.match(mascotHtml, /role="status" aria-live="polite" aria-atomic="true" data-byte-announcement-id="0" class="sr-only"/);
  });

  it('3. ProgressReportScreen charts include descriptive summaries, semantic HTML tables, and View Data Table toggles with real stats', () => {
    const emptyState: StudentState = createInitialStudentState();
    const emptyHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ProgressReportScreen, {
          user: {
            id: 'u1',
            fullName: 'Amina Hassan',
            email: 'amina@example.com',
            educationLevel: 'university',
          },
          studentState: emptyState,
          reducedMotion: true,
          onJumpToMission: () => {},
          onBackToMaze: () => {},
          onRetakePlacement: () => {},
        })
      )
    );
    assert.match(emptyHtml, /aria-labelledby="chart-mastery-heading"/);
    assert.match(emptyHtml, /aria-labelledby="chart-timeline-heading"/);
    assert.match(emptyHtml, /View Data Table/);
    assert.match(emptyHtml, /<caption[^>]*>Mastery score and adaptive difficulty tier per programming concept<\/caption>/);
    assert.match(emptyHtml, /<th scope="col"[^>]*>Concept<\/th>/);
    assert.match(emptyHtml, /<th scope="row"[^>]*>Variables<\/th>/);
    assert.match(emptyHtml, /aria-hidden="true" class="mt-5 h-64 w-full"/);

    // State with 2+ real attempts: both tables + real summary metrics appear without fabricated data
    const activeState: StudentState = {
      ...createInitialStudentState(),
      conceptMastery: {
        variables: 82,
        conditions: 65,
        loops: 40,
        functions: 30,
      },
      attemptsHistory: [
        {
          id: 'att-1',
          timestamp: '2026-11-24T10:00:00.000Z',
          levelId: 1,
          challengeId: 'var-1',
          concept: 'variables',
          difficulty: 1,
          isCorrect: true,
          masteryAfter: 74,
          overallMasteryAfter: 50,
          submittedAnswer: '8',
          expectedAnswer: '8',
        },
        {
          id: 'att-2',
          timestamp: '2026-11-24T10:05:00.000Z',
          levelId: 2,
          challengeId: 'var-2',
          concept: 'variables',
          difficulty: 1,
          isCorrect: true,
          masteryAfter: 82,
          overallMasteryAfter: 54,
          submittedAnswer: '10',
          expectedAnswer: '10',
        },
      ],
    };

    const activeHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ProgressReportScreen, {
          user: {
            id: 'u1',
            fullName: 'Amina Hassan',
            email: 'amina@example.com',
            educationLevel: 'university',
          },
          studentState: activeState,
          reducedMotion: true,
          onJumpToMission: () => {},
          onBackToMaze: () => {},
          onRetakePlacement: () => {},
        })
      )
    );
    assert.match(activeHtml, /Variables leads at 82%/);
    assert.match(activeHtml, /overall mastery started at 50% on L1 \(Variables\) and stands at 54% after L2 \(Variables\)/);
    assert.match(activeHtml, /<caption[^>]*>Chronological challenge attempts and overall mastery progression<\/caption>/);
    assert.match(activeHtml, /<th scope="row"[^>]*>#1<\/th>/);
    assert.match(activeHtml, /<th scope="row"[^>]*>#2<\/th>/);
  });

  it('4. Radio groups and custom AccessibleListbox implement full WAI-ARIA roles and keyboard navigation', () => {
    const filesToCheck = [
      'src/components/screens/PlacementAssessmentScreen.tsx',
      'src/components/screens/ChallengeScreen.tsx',
      'src/components/screens/SettingsScreen.tsx',
    ];
    for (const relPath of filesToCheck) {
      const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
      assert.match(src, /role="radiogroup"/, `${relPath} missing role="radiogroup"`);
      assert.match(src, /role="radio"/, `${relPath} missing role="radio"`);
      assert.match(src, /aria-checked=/, `${relPath} missing aria-checked`);
      assert.match(src, /tabIndex=\{[^}]*\?\s*0\s*:\s*-1\}/, `${relPath} missing roving tabIndex`);
      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End', "' '"]) {
        assert.ok(src.includes(key), `${relPath} missing keyboard handler for ${key}`);
      }
      assert.match(src, /\.focus\(/, `${relPath} must move focus when navigating radio options`);
    }

    const listboxHtml = renderToStaticMarkup(
      React.createElement(AccessibleListbox, {
        id: 'test-listbox',
        ariaLabel: 'Font Size Scale',
        value: 'large',
        options: [
          { value: 'normal', label: 'Normal (100%)' },
          { value: 'large', label: 'Large (115%)' },
          { value: 'xlarge', label: 'Extra Large (130%)' },
        ],
        onChange: () => {},
      })
    );
    assert.match(listboxHtml, /aria-haspopup="listbox"/);
    assert.match(listboxHtml, /aria-expanded="false"/);
    assert.match(listboxHtml, /Large \(115%\)/);

    const listboxSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/AccessibleListbox.tsx'),
      'utf-8'
    );
    assert.match(listboxSrc, /role="listbox"/);
    assert.match(listboxSrc, /role="option"/);
    assert.match(listboxSrc, /aria-activedescendant=/);
    assert.match(listboxSrc, /aria-selected=/);
    for (const key of ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', 'Escape', 'Tab', "' '"]) {
      assert.ok(listboxSrc.includes(key), `AccessibleListbox missing keyboard key ${key}`);
    }

    const settingsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    const onboardingSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/auth/AccessibilityOnboardingScreen.tsx'),
      'utf-8'
    );
    assert.match(settingsSrc, /<AccessibleListbox[\s\S]*id="settings-font-size"/);
    assert.match(onboardingSrc, /<AccessibleListbox[\s\S]*id="onboarding-font-size"/);
  });

  it('5. MissionDocumentationScreen pagination dots meet >= 28x28 hit targets with descriptive aria-labels and keyboard arrows', () => {
    const docsHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(MissionDocumentationScreen, {
          worldId: 1,
          user: null,
          pendingLevelId: 1,
          isReviewMode: false,
          reducedMotion: true,
          simplifiedInstructions: false,
          onStartMission: () => {},
          onBackToMaze: () => {},
        })
      )
    );

    assert.match(
      docsHtml,
      /aria-label="Go to Variables documentation: What Is a Variable\? \(step 1 of 5\)"/
    );
    assert.match(docsHtml, /aria-current="step"/);
    assert.match(docsHtml, /class="inline-flex h-8 min-w-8 items-center justify-center/);
    assert.match(docsHtml, /aria-label="Previous step in Variables documentation"/);
    assert.match(docsHtml, /aria-label="Next step in Variables documentation"/);

    const docsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/MissionDocumentationScreen.tsx'),
      'utf-8'
    );
    for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
      assert.ok(docsSrc.includes(`'${key}'`), `MissionDocumentationScreen missing ${key} support on pagination dots`);
    }
  });

  it('6. Simplified Instructions updates all 9 required areas cleanly while preserving normal copy and expected answers', () => {
    // Data completeness checks without changing answers/choices
    assert.ok(
      PLACEMENT_QUESTIONS.every((q) => Boolean(q.simplifiedPrompt)),
      'All placement questions should define simplifiedPrompt'
    );
    assert.ok(
      WORLDS.every((w) => Boolean(w.simplifiedDescription)),
      'All worlds should define simplifiedDescription'
    );
    assert.ok(
      MAZE_LEVELS.every((l) => Boolean(l.simplifiedSummary)),
      'All 20 maze levels should define simplifiedSummary'
    );
    assert.ok(
      CHALLENGES_BANK.every((c) => Boolean(c.simplifiedPrompt)),
      'All adaptive challenges should define simplifiedPrompt'
    );

    // 6.1 Placement Assessment normal vs simplified
    const placementNormal = renderToStaticMarkup(
      React.createElement(PlacementAssessmentScreen, {
        reducedMotion: true,
        simplifiedInstructions: false,
        onComplete: () => {},
        onBack: () => {},
      })
    );
    const placementSimple = renderToStaticMarkup(
      React.createElement(PlacementAssessmentScreen, {
        reducedMotion: true,
        simplifiedInstructions: true,
        onComplete: () => {},
        onBack: () => {},
      })
    );
    assert.ok(placementNormal.includes(PLACEMENT_QUESTIONS[0].prompt));
    assert.ok(placementSimple.includes(PLACEMENT_QUESTIONS[0].simplifiedPrompt!));
    assert.match(placementSimple, /Quick Skill Check/);
    assert.match(placementSimple, /Choose one answer below\. Use Arrow keys and Space\./);

    // 6.2 ChallengeScreen + 6.6 error/feedback normal vs simplified
    withMockWindow(() => {
      const challengeNormal = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(ChallengeScreen, {
            levelId: 1,
            studentState: createInitialStudentState(),
            reducedMotion: true,
            simplifiedInstructions: false,
            onAttemptRecorded: () => {},
            onNextMission: () => {},
            onBackToMaze: () => {},
          })
        )
      );
      const challengeSimple = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(ChallengeScreen, {
            levelId: 1,
            studentState: createInitialStudentState(),
            reducedMotion: true,
            simplifiedInstructions: true,
            onAttemptRecorded: () => {},
            onNextMission: () => {},
            onBackToMaze: () => {},
          })
        )
      );
      assert.match(challengeNormal, /Request progressive help without spoiling the answer:/);
      assert.match(challengeSimple, /Pick a hint level \(1 = small clue, 3 = step-by-step\):/);
      assert.match(challengeSimple, /Step 1: Read the code/);
    });

    // 6.3 Byte Tutor fallback hints (must simplify language and NOT reveal expectedAnswer)
    const sampleChallenge = CHALLENGES_BANK[0];
    const normalHint = generateLocalFallbackHint({
      challenge: sampleChallenge,
      hintLevel: 1,
      simplifiedInstructions: false,
    });
    const simpleHint = generateLocalFallbackHint({
      challenge: sampleChallenge,
      hintLevel: 1,
      simplifiedInstructions: true,
    });
    assert.notEqual(simpleHint.hint, normalHint.hint);
    assert.equal(
      simpleHint.hint.toLowerCase().includes(`answer is ${sampleChallenge.expectedAnswer.toLowerCase()}`),
      false,
      'Simplified hint must not reveal the expected answer directly'
    );

    // 6.4 Mission Documentation normal vs simplified
    const doc = MISSION_DOCS_BY_WORLD[1];
    const docsNormal = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(MissionDocumentationScreen, {
          worldId: 1,
          user: null,
          pendingLevelId: 1,
          isReviewMode: false,
          reducedMotion: true,
          simplifiedInstructions: false,
          onStartMission: () => {},
          onBackToMaze: () => {},
        })
      )
    );
    const docsSimple = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(MissionDocumentationScreen, {
          worldId: 1,
          user: null,
          pendingLevelId: 1,
          isReviewMode: false,
          reducedMotion: true,
          simplifiedInstructions: true,
          onStartMission: () => {},
          onBackToMaze: () => {},
        })
      )
    );
    assert.ok(docsNormal.includes(doc.concepts[0].explanation));
    assert.ok(docsSimple.includes(doc.concepts[0].simplifiedExplanation));
    assert.match(docsSimple, /review 5 short steps about Variables before you start the puzzle/);
    assert.ok(docsSimple.includes(doc.concepts[0].simplifiedTakeaway!));

    // 6.5 Coding Maze 2D & Dock normal vs simplified
    withMockWindow(() => {
      const maze2dSimple = renderToStaticMarkup(
        React.createElement(Accessible2DMaze, {
          studentState: createInitialStudentState(),
          selectedLevelId: 1,
          activeWorldId: 1,
          reducedMotion: true,
          simplifiedInstructions: true,
          onSelectLevel: () => {},
        })
      );
      assert.ok(maze2dSimple.includes(WORLDS[0].simplifiedDescription!));
      assert.match(maze2dSimple, /pick a level/i);

      const mazeDockSimple = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(CodingMazeScreen, {
            studentState: createInitialStudentState(),
            reducedMotion: true,
            screenReaderSupport: true,
            simplifiedInstructions: true,
            onSelectMission: () => {},
            onOpenReport: () => {},
            onBackToMenu: () => {},
          })
        )
      );
      assert.ok(mazeDockSimple.includes(MAZE_LEVELS[0].simplifiedSummary!));
    });

    // 6.7 Progress Report normal vs simplified
    const reportSimple = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ProgressReportScreen, {
          user: null,
          studentState: createInitialStudentState(),
          reducedMotion: true,
          simplifiedInstructions: true,
          onJumpToMission: () => {},
          onBackToMaze: () => {},
          onRetakePlacement: () => {},
        })
      )
    );
    assert.match(reportSimple, /Shows your score \(0% to 100%\) in each coding topic\./);
    assert.match(reportSimple, /Suggested next levels based on your scores\./);

    // 6.8 How To Play normal vs simplified
    const howToSimple = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(HowToPlayScreen, {
          reducedMotion: true,
          simplifiedInstructions: true,
          onBack: () => {},
        })
      )
    );
    assert.match(howToSimple, /New to coding\? No problem\. Byte helps you on every level\./);
    assert.match(howToSimple, /Read short code puzzles and pick or type the answer\./);

    // 6.9 Placement Results normal vs simplified
    const resultsSimple = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(PlacementResultsScreen, {
          result: {
            overallScore: 60,
            conceptScores: { variables: 80, conditions: 60, loops: 50, functions: 50 },
            recommendedStartingLevel: 6,
            recommendedWorldId: 2,
            recommendedStartingDifficulty: 'Intermediate',
            recommendedLearningPath: 'Start in Logic Gates.',
            strongestConcepts: ['variables'],
            weakestConcepts: ['loops', 'functions'],
            completedAt: '2026-11-24T10:00:00.000Z',
            answers: [],
          },
          reducedMotion: true,
          simplifiedInstructions: true,
          onEnterMaze: () => {},
          onRetake: () => {},
        })
      )
    );
    assert.match(resultsSimple, /Your starting scores from the quick quiz\./);
  });
});
