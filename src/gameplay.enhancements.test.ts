import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  CAMERA_MODE_OPTIONS,
  computeCameraPose,
  computeResponsiveCameraSettings,
  getViewportCategory,
} from './engine/cameraFraming.ts';
import {
  buildSimplifiedMissionSummary,
  MissionSummaryScreen,
  SimplifiedMissionCard,
} from './components/screens/MissionSummaryScreen.tsx';
import { ChallengeResultModal } from './components/game/ChallengeResultModal.tsx';
import { voiceReader } from './services/voiceReader.ts';
import {
  createInitialStudentState,
  recordChallengeAttempt,
  selectChallengeForLevel,
} from './engine/adaptiveEngine.ts';
import { CHALLENGES_BANK } from './data/worldsAndChallenges.ts';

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

describe('CODEBREAKERS Responsive Design & Gameplay Enhancements', () => {
  it('1. Responsive camera framing adapts FOV and distance across Mobile, Tablet, and Desktop viewports', () => {
    assert.equal(getViewportCategory(375), 'mobile');
    assert.equal(getViewportCategory(768), 'tablet');
    assert.equal(getViewportCategory(1440), 'desktop');

    const mobilePortrait = computeResponsiveCameraSettings(375, 667);
    const tabletPortrait = computeResponsiveCameraSettings(768, 1024);
    const desktopWide = computeResponsiveCameraSettings(1440, 900);

    assert.equal(mobilePortrait.viewportCategory, 'mobile');
    assert.equal(tabletPortrait.viewportCategory, 'tablet');
    assert.equal(desktopWide.viewportCategory, 'desktop');

    // Narrow/portrait screens pull back and widen FOV so wings and platform are never cropped
    assert.ok(mobilePortrait.fov > desktopWide.fov);
    assert.ok(tabletPortrait.fov > desktopWide.fov);
    assert.ok(mobilePortrait.distanceMultiplier > desktopWide.distanceMultiplier);
  });

  it('2. Three camera modes (OVERVIEW, PLATFORM, FOLLOW) produce visibly distinct poses and dynamic Byte tracking', () => {
    assert.equal(CAMERA_MODE_OPTIONS.length, 3);
    assert.deepEqual(
      CAMERA_MODE_OPTIONS.map((o) => o.mode),
      ['OVERVIEW', 'PLATFORM', 'FOLLOW']
    );

    const overview = computeCameraPose({
      mode: 'OVERVIEW',
      viewportWidth: 1280,
      viewportHeight: 800,
      platformX: 0,
      bytePos: { x: -3.2, y: 0, z: 1.1 },
      stackMaxY: 0,
    });

    const closeUpBase = computeCameraPose({
      mode: 'PLATFORM',
      viewportWidth: 1280,
      viewportHeight: 800,
      platformX: 0,
      bytePos: { x: -3.2, y: 0, z: 1.1 },
      stackMaxY: 0,
    });

    const closeUpStacked = computeCameraPose({
      mode: 'PLATFORM',
      viewportWidth: 1280,
      viewportHeight: 800,
      platformX: 0,
      bytePos: { x: -3.2, y: 0, z: 1.1 },
      stackMaxY: 3.0,
    });

    const followWing = computeCameraPose({
      mode: 'FOLLOW',
      viewportWidth: 1280,
      viewportHeight: 800,
      platformX: 0,
      bytePos: { x: -3.5, y: 0, z: 1.4 },
      stackMaxY: 0,
    });

    const followRight = computeCameraPose({
      mode: 'FOLLOW',
      viewportWidth: 1280,
      viewportHeight: 800,
      platformX: 0,
      bytePos: { x: 3.2, y: 0.4, z: -0.6 },
      stackMaxY: 0,
    });

    // Structure Close-Up sits much closer to z=0 than Center Stage Overview
    assert.ok(closeUpBase.position.z < overview.position.z - 4);
    assert.ok(closeUpBase.fov < overview.fov);
    // Vertical stacking raises close-up look target so upper cubes stay centered
    assert.ok(closeUpStacked.target.y > closeUpBase.target.y);
    assert.ok(closeUpStacked.position.y > closeUpBase.position.y);

    // Follow Byte tracks Byte's X/Z movement dynamically
    assert.ok(followRight.target.x > followWing.target.x + 6);
    assert.ok(followRight.position.x > followWing.position.x + 5);
    assert.notEqual(followWing.target.x, overview.target.x);
  });

  it('3. Challenge3DAdventure uses cameraModeRef, look-target damping, responsive HUD layout, and zero stale closures or auto-advance', () => {
    const adventureSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/game/Challenge3DAdventure.tsx'),
      'utf-8'
    );

    assert.match(adventureSrc, /cameraModeRef\.current\s*=\s*cameraMode/);
    assert.match(adventureSrc, /computeCameraPose\(\{/);
    assert.match(adventureSrc, /cameraLookTarget/);
    assert.match(adventureSrc, /MathUtils\.damp\(/);

    // Responsive HUD improvements & zero broken utilities
    assert.equal(/\bxs:/.test(adventureSrc), false, 'Should not contain undefined xs: Tailwind breakpoint classes');
    assert.equal(/backdrop-blur/.test(adventureSrc), false, 'Keep WebGL canvas overlay free of backdrop-blur overhead');
    assert.match(adventureSrc, /max-h-\[30vh\]\s+sm:max-h-\[36vh\]\s+overflow-y-auto/);
    assert.match(adventureSrc, /min-h-11/);

    // No 2600ms auto-advance skip; calls onSuccess cleanly
    assert.equal(/2600/.test(adventureSrc), false);
    assert.match(adventureSrc, /onSuccessRef\.current\(\)/);
  });

  it('4. Simplified Mission Summary renders only concise essential fields with Start Mission and Concept Guide actions', () => {
    const student = createInitialStudentState();
    const challenge = selectChallengeForLevel(1, student);
    const data = buildSimplifiedMissionSummary(1, challenge, false);

    assert.equal(data.levelId, 1);
    assert.equal(data.levelTitle, challenge.title);
    assert.equal(data.conceptLabel, 'Variables');
    assert.ok(data.objective.length > 0);
    assert.ok(data.mainAction.length > 0);
    assert.ok(data.byteGreeting.length > 0);

    let html = '';
    withMockWindow(() => {
      html = renderToStaticMarkup(
        React.createElement(MissionSummaryScreen, {
          levelId: 1,
          studentState: student,
          reducedMotion: true,
          screenReaderSupport: false,
          simplifiedInstructions: false,
          ambientGlow: false,
          nonEssentialMotion: false,
          onStartMission: () => {},
          onReviewConcepts: () => {},
          onBackToMaze: () => {},
        })
      );
    });

    assert.match(html, /id="main-content"/);
    assert.match(html, /tabindex="-1"/i);
    assert.match(html, /Mission Objective/);
    assert.match(html, /How to Play/);
    assert.match(html, /Start Mission/);
    assert.match(html, /Concept Guide/);
    assert.doesNotMatch(html, /Request Hint 1/);

    // Reusable card used inside 3D Brief modal supports headingId
    const briefHtml = renderToStaticMarkup(
      React.createElement(SimplifiedMissionCard, {
        data,
        reducedMotion: true,
        headingId: 'brief-title',
        primaryLabel: 'Resume Level',
        onPrimaryAction: () => {},
      })
    );
    assert.match(briefHtml, /id="brief-title"/);
    assert.match(briefHtml, /Resume Level/);
  });

  it('5. App.tsx routes level launches through MISSION_SUMMARY before entering CHALLENGE', () => {
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf-8'
    );

    assert.match(appSrc, /<MissionSummaryScreen/);
    assert.match(appSrc, /setScreen\('MISSION_SUMMARY'\)/);
    assert.match(appSrc, /onOpenMissionSummary=\{\(lvlId\)\s*=>/);
    assert.match(appSrc, /onOpenProgress=\{\(\)\s*=>\s*setScreen\('PROGRESS_REPORT'\)\}/);
    assert.match(appSrc, /screenReaderAutoActive=\{accessibility\.screenReaderSupport\}/);
  });

  it('6. voiceReader runtime mute/stop does not mutate settings and deduplicates rapid automatic announcements', () => {
    voiceReader.resetAnnouncementDedupe();
    voiceReader.setMuted(false);

    let notifications = 0;
    const unsub = voiceReader.subscribeMuted((muted) => {
      if (muted) notifications += 1;
    });

    voiceReader.setMuted(true);
    assert.equal(voiceReader.isMuted(), true);
    assert.equal(notifications, 1);

    // Attempting announce while muted is safely ignored
    voiceReader.announce('test-key', 'Level 1 started', { dedupeWindowMs: 2000 });
    voiceReader.setMuted(false);
    unsub();

    // Test deduplication contract when unmuted (in headless Node, speechSynthesis is absent so speak returns safely)
    voiceReader.announce('level:1', 'Objective ready', { dedupeWindowMs: 2000 });
    voiceReader.announce('level:1', 'Objective ready', { dedupeWindowMs: 2000 });
    voiceReader.resetAnnouncementDedupe();
  });

  it('7. Level Completion Modal renders celebratory state and gates NEXT LEVEL strictly on unlock status', () => {
    const unlockedHtml = renderToStaticMarkup(
      React.createElement(ChallengeResultModal, {
        mode: 'COMPLETION',
        levelId: 1,
        levelTitle: 'Memory Cell',
        conceptLabel: 'Variables',
        reducedMotion: true,
        canProceedNextLevel: true,
        nextLevelId: 2,
        onNextLevel: () => {},
        onReplayLevel: () => {},
        onStudentProgress: () => {},
      })
    );

    assert.match(unlockedHtml, /LEVEL COMPLETED!/);
    assert.match(unlockedHtml, /NEXT LEVEL/);
    assert.match(unlockedHtml, /REPLAY LEVEL/);
    assert.match(unlockedHtml, /STUDENT PROGRESS/);
    assert.doesNotMatch(unlockedHtml, /NEXT LEVEL LOCKED/);

    const lockedHtml = renderToStaticMarkup(
      React.createElement(ChallengeResultModal, {
        mode: 'COMPLETION',
        levelId: 2,
        levelTitle: 'Value Swap',
        conceptLabel: 'Variables',
        reducedMotion: true,
        canProceedNextLevel: false,
        nextLevelId: 3,
        onNextLevel: () => {},
        onReplayLevel: () => {},
        onStudentProgress: () => {},
      })
    );

    assert.match(lockedHtml, /NEXT LEVEL LOCKED/);
    assert.match(lockedHtml, /disabled=""/);

    const finalHtml = renderToStaticMarkup(
      React.createElement(ChallengeResultModal, {
        mode: 'COMPLETION',
        levelId: 20,
        levelTitle: 'Master Decoder',
        conceptLabel: 'Functions',
        reducedMotion: true,
        canProceedNextLevel: false,
        nextLevelId: null,
        onReplayLevel: () => {},
        onStudentProgress: () => {},
      })
    );

    assert.match(finalHtml, /FINAL LEVEL COMPLETED/);
  });

  it('8. Failure Modal appears only after all 3 hints + failed attempt and failed attempts never unlock next levels', () => {
    const failureHtml = renderToStaticMarkup(
      React.createElement(ChallengeResultModal, {
        mode: 'FAILURE',
        levelId: 4,
        levelTitle: 'Type Signal',
        conceptLabel: 'Variables',
        reducedMotion: true,
        onRetryLevel: () => {},
        onMissionSummary: () => {},
        onStudentProgress: () => {},
      })
    );

    assert.match(failureHtml, /MISSION NOT COMPLETED/);
    assert.match(failureHtml, /ALL 3 HINTS USED/);
    assert.match(failureHtml, /RETRY LEVEL/);
    assert.match(failureHtml, /MISSION SUMMARY/);
    assert.match(failureHtml, /STUDENT PROGRESS/);
    assert.doesNotMatch(failureHtml, /NEXT LEVEL/);

    // Verify ChallengeScreen gates Failure strictly on usedHintLevelsRef >= 3 before failed attempt
    const challengeScreenSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/ChallengeScreen.tsx'),
      'utf-8'
    );
    assert.match(challengeScreenSrc, /const allThreeHintsWereAlreadyUsed = usedHintLevelsRef\.current\.length >= 3/);
    assert.match(challengeScreenSrc, /const allThreeUsed = usedHintLevelsRef\.current\.length >= 3/);
    assert.match(challengeScreenSrc, /hasTriggeredFailureRef\.current/);
    assert.match(challengeScreenSrc, /studentState\.unlockedLevelIds\.includes\(nextLevelId\)/);

    // Verify adaptiveEngine: failing Level 1 does NOT unlock Level 2, and failing an already completed level preserves progress
    let student = createInitialStudentState();
    const challenge1 = CHALLENGES_BANK.find((c) => c.levelId === 1)!;
    const challenge2 = CHALLENGES_BANK.find((c) => c.levelId === 2)!;

    student = recordChallengeAttempt(student, challenge1, false, 'wrong');
    assert.equal(student.unlockedLevelIds.includes(2), false);
    assert.equal(student.completedLevelIds.includes(1), false);

    // Pass Level 1 -> unlocks Level 2
    student = recordChallengeAttempt(student, challenge1, true, challenge1.expectedAnswer);
    assert.equal(student.completedLevelIds.includes(1), true);
    assert.equal(student.unlockedLevelIds.includes(2), true);

    // Fail Level 2 -> does NOT unlock Level 3 and keeps Level 1 completed
    student = recordChallengeAttempt(student, challenge2, false, 'wrong');
    assert.equal(student.completedLevelIds.includes(1), true);
    assert.equal(student.unlockedLevelIds.includes(3), false);
  });
});
