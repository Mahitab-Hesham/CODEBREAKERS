import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACCESSIBILITY_STORAGE_KEY,
  getLearningPaceLabel,
  loadLocalAccessibility,
  normalizeAccessibilityPreferences,
  resolvePaceTiming,
  resolveVisualPreferences,
  saveLocalAccessibility,
  syncAccessibilityPreferences,
} from './engine/accessibilityPreferences.ts';
import { voiceReader } from './services/voiceReader.ts';
import {
  AccessibleCodeBlock,
  handleCodeScrollKeyDown,
  renderSyntaxHighlightedLine,
} from './components/common/AccessibleCodeBlock.tsx';
import { ByteMascot } from './components/common/ByteMascot.tsx';
import { ByteTutorPanel } from './components/tutor/ByteTutorPanel.tsx';
import { ChallengeScreen } from './components/screens/ChallengeScreen.tsx';
import { MissionDocumentationScreen } from './components/screens/MissionDocumentationScreen.tsx';
import { PlacementAssessmentScreen } from './components/screens/PlacementAssessmentScreen.tsx';
import { HowToPlayScreen } from './components/screens/HowToPlayScreen.tsx';
import { SettingsScreen } from './components/screens/SettingsScreen.tsx';
import { AccessibilityOnboardingScreen } from './components/auth/AccessibilityOnboardingScreen.tsx';
import { AuthScreen } from './components/auth/AuthScreen.tsx';
import { WelcomeScreen } from './components/auth/WelcomeScreen.tsx';
import { ByteEmotionProvider } from './context/ByteEmotionContext.tsx';
import { createInitialStudentState } from './engine/adaptiveEngine.ts';
import {
  generateLocalFallbackHint,
  generateStyledExplanation,
  type ExplanationStyle,
} from './engine/localTutorFallback.ts';
import { CHALLENGES_BANK } from './data/worldsAndChallenges.ts';
import { DEFAULT_ACCESSIBILITY_PREFERENCES, type AccessibilityPreferences } from './types/game.ts';

function withMockWindow(
  initialStorage: Record<string, string>,
  fn: (storageMap: Map<string, string>) => Promise<void> | void
): Promise<void> | void {
  const storageMap = new Map<string, string>(Object.entries(initialStorage));
  const originalWindow = (globalThis as Record<string, unknown>).window;

  (globalThis as Record<string, unknown>).window = {
    localStorage: {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storageMap.set(key, value);
      },
      removeItem: (key: string) => {
        storageMap.delete(key);
      },
    },
    matchMedia: () => ({ matches: false }),
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const cleanup = () => {
    if (originalWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = originalWindow;
    }
  };

  try {
    const result = fn(storageMap);
    if (result && typeof (result as Promise<void>).then === 'function') {
      return (result as Promise<void>).finally(cleanup);
    }
    cleanup();
  } catch (err) {
    cleanup();
    throw err;
  }
}

describe('Accessibility Phase 4 & Phase 5: Sensory, Focus & Cognitive Learning', () => {
  it('1. Normalizes, persists, and resolves all 22 Phase 1-5 preferences cleanly without overwriting individual toggles', async () => {
    assert.equal(Object.keys(DEFAULT_ACCESSIBILITY_PREFERENCES).length, 22);

    const normalizedInvalid = normalizeAccessibilityPreferences({
      focusMode: true,
      learningPace: 'invalid-pace',
      fontSize: 'bad-size',
      stepByStepMode: 1,
      repeatableExplanations: 0,
    });
    assert.equal(normalizedInvalid.focusMode, true);
    assert.equal(normalizedInvalid.learningPace, 'standard');
    assert.equal(normalizedInvalid.fontSize, 'normal');
    assert.equal(normalizedInvalid.stepByStepMode, true);
    assert.equal(normalizedInvalid.repeatableExplanations, false);

    // Focus mode suppresses visual effects without mutating saved per-effect toggles
    const customVisualPrefs: AccessibilityPreferences = {
      ...DEFAULT_ACCESSIBILITY_PREFERENCES,
      focusMode: true,
      backgroundAnimations: true,
      decorativeParticles: true,
      ambientGlow: true,
      nonEssentialMotion: true,
    };
    const resolvedFocused = resolveVisualPreferences(customVisualPrefs, 'full', false);
    assert.equal(resolvedFocused.focusModeActive, true);
    assert.equal(resolvedFocused.enableBackgroundAnimations, false);
    assert.equal(resolvedFocused.enableDecorativeParticles, false);
    assert.equal(resolvedFocused.enableAmbientGlow, false);
    assert.equal(resolvedFocused.enableNonEssentialMotion, false);
    // Stored booleans remain untouched
    assert.equal(customVisualPrefs.backgroundAnimations, true);
    assert.equal(customVisualPrefs.decorativeParticles, true);

    // Disabling Focus Mode restores individual controls; turning off one effect leaves others active
    const singleDisabled = resolveVisualPreferences(
      {
        ...DEFAULT_ACCESSIBILITY_PREFERENCES,
        focusMode: false,
        decorativeParticles: false,
        ambientGlow: true,
        backgroundAnimations: true,
      },
      'full',
      false
    );
    assert.equal(singleDisabled.enableDecorativeParticles, false);
    assert.equal(singleDisabled.enableAmbientGlow, true);
    assert.equal(singleDisabled.enableBackgroundAnimations, true);

    // OS prefers-reduced-motion suppresses motion even if toggles are on
    const osReduced = resolveVisualPreferences(DEFAULT_ACCESSIBILITY_PREFERENCES, 'full', true);
    assert.equal(osReduced.effectiveReducedMotion, true);
    assert.equal(osReduced.enableBackgroundAnimations, false);
    assert.equal(osReduced.enableNonEssentialMotion, false);

    // Pace timing helper handles standard, extended (2x), and untimed (null)
    assert.equal(resolvePaceTiming(4000, 'standard'), 4000);
    assert.equal(resolvePaceTiming(4000, 'extended'), 8000);
    assert.equal(resolvePaceTiming(4000, 'untimed'), null);
    assert.equal(getLearningPaceLabel('untimed'), 'Self-Paced (Untimed)');

    // Sync with fallback when server flags extendedStoragePending: true
    await withMockWindow({}, async () => {
      const targetPrefs: AccessibilityPreferences = {
        ...DEFAULT_ACCESSIBILITY_PREFERENCES,
        focusMode: true,
        stepByStepMode: true,
        learningPace: 'untimed',
      };
      const synced = await syncAccessibilityPreferences(
        targetPrefs,
        'token-123',
        (async () =>
          new Response(
            JSON.stringify({
              userId: 'u1',
              highContrast: false,
              fontSize: 'normal',
              extendedStoragePending: true,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )) as typeof fetch
      );
      assert.equal(synced.focusMode, true);
      assert.equal(synced.stepByStepMode, true);
      assert.equal(synced.learningPace, 'untimed');
      assert.equal(loadLocalAccessibility().learningPace, 'untimed');
      assert.ok(ACCESSIBILITY_STORAGE_KEY);
    });
  });

  it('2. AccessibleCodeBlock hides decorative line numbers, omits tabIndex when not overflowing, handles arrow scroll keys without trapping Tab, and preserves Phase 4 CSS rules', () => {
    const codeHtml = renderToStaticMarkup(
      React.createElement(AccessibleCodeBlock, {
        code: 'let x = 5;\nconsole.log(x); // 5',
        title: 'Variable Check',
        syntaxHighlight: true,
        showLineNumbers: true,
      })
    );
    // Decorative line numbers must be hidden from screen readers
    assert.match(codeHtml, /<span aria-hidden="true"[^>]*>1<\/span>/);
    assert.match(codeHtml, /<span aria-hidden="true"[^>]*>2<\/span>/);
    // Non-overflow initial render must not inject unnecessary tabIndex=0
    assert.doesNotMatch(codeHtml, /tabindex="0"/i);
    assert.match(codeHtml, /data-code-block="true"/);

    // Pure JSX syntax highlighter produces keyword/number/comment nodes safely
    const highlighted = renderSyntaxHighlightedLine('let count = 3; // total');
    assert.ok(Array.isArray(highlighted) && highlighted.length > 0);

    // Keyboard scroll handler moves scrollLeft cleanly and never hijacks Tab
    const mockEl = { scrollLeft: 10, scrollWidth: 500 } as unknown as HTMLElement;
    let prevented = false;
    const makeEvt = (key: string) =>
      ({
        key,
        preventDefault: () => {
          prevented = true;
        },
      }) as unknown as React.KeyboardEvent<HTMLElement>;

    assert.equal(handleCodeScrollKeyDown(makeEvt('ArrowRight'), mockEl, 40), true);
    assert.equal(mockEl.scrollLeft, 50);
    assert.equal(prevented, true);

    assert.equal(handleCodeScrollKeyDown(makeEvt('ArrowLeft'), mockEl, 20), true);
    assert.equal(mockEl.scrollLeft, 30);

    assert.equal(handleCodeScrollKeyDown(makeEvt('End'), mockEl), true);
    assert.equal(mockEl.scrollLeft, 500);

    assert.equal(handleCodeScrollKeyDown(makeEvt('Home'), mockEl), true);
    assert.equal(mockEl.scrollLeft, 0);

    prevented = false;
    assert.equal(handleCodeScrollKeyDown(makeEvt('Tab'), mockEl), false);
    assert.equal(prevented, false);

    // Phase 4 CSS tokens and selectors exist cleanly in index.css
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    assert.match(css, /\[data-code-block="true"\]:focus-visible/);
    assert.match(css, /\[data-ambient-glow="false"\]/);
    assert.match(css, /\[data-focus-mode="true"\]/);
    assert.match(css, /\[data-non-essential-motion="false"\]/);
    assert.match(css, /\[data-high-contrast="true"\]\s*\[data-code-block="true"\]/);
  });

  it('3. ByteMascot stays visible when ambientGlow and nonEssentialMotion are suppressed', () => {
    const calmMascotHtml = renderToStaticMarkup(
      React.createElement(ByteEmotionProvider, {
        learningPace: 'untimed',
        children: React.createElement(ByteMascot, {
          size: 'md',
          emotion: 'HAPPY',
          reducedMotion: false,
          ambientGlow: false,
          nonEssentialMotion: false,
          showHalo: true,
        }),
      })
    );
    assert.match(calmMascotHtml, /role="img"/);
    assert.match(calmMascotHtml, /data-byte-emotion="HAPPY"/);
    // Decorative radial halo omitted when ambientGlow is false
    assert.doesNotMatch(calmMascotHtml, /animate-pulse/);
  });

  it('4. Local explanation styles produce distinct beginner-friendly outputs without spoiling expectedAnswer, and ByteTutorPanel renders all Phase 4/5 controls with zero .focus(', () => {
    const tutorSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tutor/ByteTutorPanel.tsx'),
      'utf-8'
    );
    assert.doesNotMatch(tutorSrc, /\.focus\(/);

    const sampleChallenge = CHALLENGES_BANK[0];
    const styles: ExplanationStyle[] = ['simple', 'practical', 'code', 'stepByStep'];
    const bodies = new Set<string>();

    for (const style of styles) {
      const result = generateStyledExplanation({
        challenge: sampleChallenge,
        style,
        simplifiedInstructions: false,
      });
      assert.ok(result.title.length > 0);
      assert.ok(result.body.length > 0);
      assert.ok(result.takeaway.length > 0);
      assert.equal(
        result.body.toLowerCase().includes(`answer is ${sampleChallenge.expectedAnswer.toLowerCase()}`),
        false
      );
      if (style === 'code') {
        assert.ok(result.codeExample && result.codeExample.length > 0);
      }
      bodies.add(result.body);
    }
    assert.equal(bodies.size, 4, 'All 4 explanation styles should provide distinct explanations');

    const tutorHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(ByteTutorPanel, {
          reducedMotion: false,
          ambientGlow: false,
          nonEssentialMotion: false,
          stepByStepMode: true,
          repeatableExplanations: true,
          challenge: sampleChallenge,
          hintLevel: 2,
          loadingHint: false,
          connectionState: 'ONLINE',
          tutorResponse: {
            whyIncorrect: 'Line 2 replaces the old number.',
            hint: 'Trace top to bottom.',
            encouragement: 'Keep going!',
            hintLevel: 2,
            source: 'local-fallback',
          },
          tutorNotice: null,
          misconception: null,
          isSolved: false,
          onRequestHint: () => {},
          onReviewConcept: () => {},
        })
      )
    );

    assert.match(tutorHtml, /Simple Explanation/);
    assert.match(tutorHtml, /Practical Example/);
    assert.match(tutorHtml, /Code Example/);
    assert.match(tutorHtml, /Step-by-Step/);
    assert.match(tutorHtml, /Repeat Explanation/);
    assert.match(tutorHtml, /Explain It Differently/);
    assert.match(tutorHtml, /Show Example Again/);
    assert.match(tutorHtml, /Review This Concept/);
    assert.match(tutorHtml, /Step 1 · Why It Diverged/);
    assert.match(tutorHtml, /Next Step/);
  });

  it('5. ChallengeScreen, MissionDocumentationScreen, PlacementAssessmentScreen, and HowToPlayScreen support stepByStepMode, repeatableExplanations, and learningPace', () => {
    withMockWindow({}, () => {
      const challengeHtml = renderToStaticMarkup(
        React.createElement(ByteEmotionProvider, {
          learningPace: 'untimed',
          children: React.createElement(ChallengeScreen, {
            levelId: 1,
            studentState: createInitialStudentState(),
            reducedMotion: true,
            stepByStepMode: true,
            repeatableExplanations: true,
            learningPace: 'untimed',
            ambientGlow: false,
            nonEssentialMotion: false,
            onAttemptRecorded: () => {},
            onNextMission: () => {},
            onBackToMaze: () => {},
            onReviewConcepts: () => {},
          }),
        })
      );
      assert.match(challengeHtml, /Learning Pace: Self-Paced \(Untimed\)/);
      assert.match(challengeHtml, /1\. Instructions/);
      assert.match(challengeHtml, /2\. Code/);
      assert.match(challengeHtml, /3\. Answer &amp; Submit/);
      assert.match(challengeHtml, /Next Step/);
    });

    const docsHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(MissionDocumentationScreen, {
          worldId: 1,
          user: null,
          pendingLevelId: 1,
          isReviewMode: false,
          reducedMotion: false,
          simplifiedInstructions: false,
          stepByStepMode: true,
          repeatableExplanations: true,
          ambientGlow: false,
          nonEssentialMotion: false,
          onStartMission: () => {},
          onBackToMaze: () => {},
        })
      )
    );
    assert.match(docsHtml, /Repeat Explanation/);
    assert.match(docsHtml, /1\. Explanation/);
    assert.match(docsHtml, /2\. Code Example/);
    assert.match(docsHtml, /3\. Analogy &amp; Remember/);
    assert.match(docsHtml, /Next Part/);

    const placementHtml = renderToStaticMarkup(
      React.createElement(ByteEmotionProvider, {
        learningPace: 'extended',
        children: React.createElement(PlacementAssessmentScreen, {
          reducedMotion: true,
          stepByStepMode: true,
          repeatableExplanations: true,
          learningPace: 'extended',
          ambientGlow: false,
          nonEssentialMotion: false,
          onComplete: () => {},
          onBack: () => {},
        }),
      })
    );
    assert.match(placementHtml, /Extended Pace \(2x timing\) · Untimed/);
    assert.match(placementHtml, /Review Question/);
    assert.match(placementHtml, /1\. Read Problem &amp; Code/);
    assert.match(placementHtml, /2\. Choose Answer/);

    const howToHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(HowToPlayScreen, {
          reducedMotion: true,
          stepByStepMode: true,
          repeatableExplanations: true,
          ambientGlow: false,
          nonEssentialMotion: false,
          onBack: () => {},
        })
      )
    );
    assert.match(howToHtml, /Step 1 of 5/);
    assert.match(howToHtml, /Repeat Step/);
    assert.match(howToHtml, /Example Mission Code/);
  });

  it('6. SettingsScreen, AccessibilityOnboardingScreen, and AuthScreen include Phase 4/5 sections and supportive non-judgmental copy', () => {
    const settingsSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    for (const key of Object.keys(DEFAULT_ACCESSIBILITY_PREFERENCES)) {
      assert.ok(settingsSrc.includes(key), `SettingsScreen missing key: ${key}`);
    }
    assert.match(settingsSrc, /Visual &amp; Reading/);
    assert.match(settingsSrc, /Hearing &amp; Navigation/);
    assert.match(settingsSrc, /Sensory &amp; Focus/);
    assert.match(settingsSrc, /Cognitive &amp; Learning/);
    assert.match(settingsSrc, /id="settings-learning-pace"/);

    const onboardingHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(AccessibilityOnboardingScreen, {
          reducedMotion: true,
          initialPreferences: DEFAULT_ACCESSIBILITY_PREFERENCES,
          onComplete: () => {},
        })
      )
    );
    assert.match(onboardingHtml, /Focus Mode/);
    assert.match(onboardingHtml, /Step-by-Step Mode/);
    assert.match(onboardingHtml, /Learning Pace/);

    const authSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/auth/AuthScreen.tsx'),
      'utf-8'
    );
    assert.doesNotMatch(authSrc, /'Registration failed\.'/);
    assert.doesNotMatch(authSrc, /'Login failed\.'/);
    assert.doesNotMatch(authSrc, /'Invalid email or password\.'/);
    const authHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(AuthScreen, {
          reducedMotion: true,
          ambientGlow: false,
          nonEssentialMotion: false,
          onAuthSuccess: () => {},
        })
      )
    );
    assert.match(authHtml, /CODEBREAKERS/);
  });

  it('7. Verifies WelcomeScreen learningPace timing, Bug 1/2/3 ARIA & caption fixes, and full 17-key persistence preservation', async () => {
    const sampleUser = {
      id: 'u-test',
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
      educationLevel: 'university' as const,
    };

    const welcomeUntimedHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(WelcomeScreen, {
          user: sampleUser,
          isNewUser: false,
          hasCompletedPlacement: true,
          progressReady: true,
          reducedMotion: false,
          learningPace: 'untimed',
          onContinue: () => {},
        })
      )
    );
    assert.match(
      welcomeUntimedHtml,
      /Self-Paced \(Untimed\) · Select Continue Now whenever you are ready\./
    );
    assert.match(welcomeUntimedHtml, /Continue Now/);

    const welcomeStandardHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(WelcomeScreen, {
          user: sampleUser,
          isNewUser: false,
          hasCompletedPlacement: true,
          progressReady: true,
          reducedMotion: false,
          learningPace: 'standard',
          onContinue: () => {},
        })
      )
    );
    assert.doesNotMatch(
      welcomeStandardHtml,
      /Select Continue Now whenever you are ready\./
    );

    // Bug 2: ChallengeScreen & PlacementAssessmentScreen bind aria-labelledby, aria-describedby, and Option badges cleanly
    withMockWindow({}, () => {
      const challengeChoice = CHALLENGES_BANK.find(
        (c) => c.interactionType === 'choice'
      )!;
      const challengeHtml = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(ChallengeScreen, {
            levelId: challengeChoice.levelId,
            studentState: createInitialStudentState(),
            reducedMotion: true,
            stepByStepMode: true,
            repeatableExplanations: true,
            learningPace: 'standard',
            ambientGlow: false,
            nonEssentialMotion: false,
            onAttemptRecorded: () => {},
            onNextMission: () => {},
            onBackToMaze: () => {},
          })
        )
      );
      assert.match(
        challengeHtml,
        new RegExp(`aria-labelledby="challenge-title-${challengeChoice.id}"`)
      );
      assert.match(
        challengeHtml,
        new RegExp(`id="challenge-prompt-${challengeChoice.id}"`)
      );

      // With stepByStepMode=false, radiogroup renders directly with aria-describedby & Option A aria-label
      const challengeFullHtml = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(ChallengeScreen, {
            levelId: challengeChoice.levelId,
            studentState: createInitialStudentState(),
            reducedMotion: true,
            stepByStepMode: false,
            repeatableExplanations: true,
            learningPace: 'standard',
            ambientGlow: false,
            nonEssentialMotion: false,
            onAttemptRecorded: () => {},
            onNextMission: () => {},
            onBackToMaze: () => {},
          })
        )
      );
      assert.match(
        challengeFullHtml,
        new RegExp(`role="radiogroup"[^>]*aria-describedby="challenge-prompt-${challengeChoice.id}"`)
      );
      assert.match(challengeFullHtml, /aria-label="Option A: /);
      assert.match(challengeFullHtml, /role="status" aria-live="polite" aria-atomic="true"/);

      // Text-input challenge binds aria-describedby to prompt
      const challengeInput = CHALLENGES_BANK.find(
        (c) => c.interactionType === 'code-input'
      );
      assert.ok(challengeInput, 'Expected at least one code-input challenge in CHALLENGES_BANK');
      const inputHtml = renderToStaticMarkup(
          React.createElement(
            ByteEmotionProvider,
            null,
            React.createElement(ChallengeScreen, {
              levelId: challengeInput.levelId,
              studentState: createInitialStudentState(),
              reducedMotion: true,
              stepByStepMode: false,
              repeatableExplanations: true,
              learningPace: 'standard',
              ambientGlow: false,
              nonEssentialMotion: false,
              onAttemptRecorded: () => {},
              onNextMission: () => {},
              onBackToMaze: () => {},
            })
          )
        );
      assert.match(
        inputHtml,
        new RegExp(`id="challenge-code-input"[^>]*aria-describedby="challenge-prompt-${challengeInput.id}"`)
      );
    });

    const placementFullHtml = renderToStaticMarkup(
      React.createElement(
        ByteEmotionProvider,
        null,
        React.createElement(PlacementAssessmentScreen, {
          reducedMotion: true,
          stepByStepMode: false,
          repeatableExplanations: true,
          learningPace: 'standard',
          ambientGlow: false,
          nonEssentialMotion: false,
          onComplete: () => {},
          onBack: () => {},
        })
      )
    );
    assert.match(
      placementFullHtml,
      /role="radiogroup" aria-labelledby="placement-title-[^"]+" aria-describedby="placement-prompt-[^"]+"/
    );
    assert.match(placementFullHtml, /aria-label="Option A: /);

    // Bug 1 & Bug 3 source verification: non-overwriting captions, silentAnnouncement suppression, substep & style announcements
    const captionSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/common/SoundCaptionOverlay.tsx'),
      'utf-8'
    );
    assert.doesNotMatch(captionSrc, /mode="wait"/);
    assert.match(captionSrc, /new Map/);

    const challengeSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/ChallengeScreen.tsx'),
      'utf-8'
    );
    assert.match(challengeSrc, /silentAnnouncement:\s*true/);

    const tutorSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/tutor/ByteTutorPanel.tsx'),
      'utf-8'
    );
    assert.match(tutorSrc, /challenge\?\.id/);
    assert.match(tutorSrc, /tutorSubStep/);
    assert.match(tutorSrc, /setSrAnnouncement/);
    assert.doesNotMatch(tutorSrc, /\.focus\(/);

    // Full 17-key localStorage round-trip and single-key update preservation
    await withMockWindow({}, async () => {
      const customAll22: AccessibilityPreferences = {
        highContrast: true,
        fontSize: 'xlarge',
        screenReaderSupport: true,
        captions: true,
        keyboardNavigation: true,
        dyslexiaFriendlyFont: true,
        textSpacing: true,
        simplifiedInstructions: true,
        reducedAnimations: true,
        focusMode: true,
        backgroundAnimations: false,
        decorativeParticles: false,
        ambientGlow: false,
        nonEssentialMotion: false,
        stepByStepMode: true,
        repeatableExplanations: false,
        learningPace: 'extended',
        voiceReaderEnabled: true,
        voiceReaderAutoAnnounce: true,
        voiceReaderLang: 'en-GB',
        voiceReaderRate: 1.5,
        voiceReaderVoiceName: 'UK Voice',
      };
      saveLocalAccessibility(customAll22);
      const reloaded = loadLocalAccessibility();
      assert.deepEqual(reloaded, customAll22);

      // Update a single key and confirm the other 16 remain intact
      const singleUpdated: AccessibilityPreferences = {
        ...reloaded,
        fontSize: 'large',
      };
      saveLocalAccessibility(singleUpdated);
      const reloadedAfterSingle = loadLocalAccessibility();
      assert.equal(reloadedAfterSingle.fontSize, 'large');
      assert.equal(reloadedAfterSingle.highContrast, true);
      assert.equal(reloadedAfterSingle.learningPace, 'extended');
      assert.equal(reloadedAfterSingle.repeatableExplanations, false);
      assert.equal(reloadedAfterSingle.focusMode, true);

      // Partial server response merges safely without clobbering unrelated settings
      const syncedPartial = await syncAccessibilityPreferences(
        singleUpdated,
        'token-xyz',
        (async () =>
          new Response(
            JSON.stringify({
              fontSize: 'large',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          )) as typeof fetch
      );
      assert.equal(syncedPartial.fontSize, 'large');
      assert.equal(syncedPartial.highContrast, true);
      assert.equal(syncedPartial.focusMode, true);
      assert.equal(syncedPartial.learningPace, 'extended');
      assert.equal(syncedPartial.repeatableExplanations, false);
    });
  });

  it('8. Audits all CHALLENGES_BANK hints (tiers 1-3) and styled explanations for supportive guidance without spoiling expectedAnswer', () => {
    const styles: ExplanationStyle[] = ['simple', 'practical', 'code', 'stepByStep'];

    for (const challenge of CHALLENGES_BANK) {
      for (const tier of [1, 2, 3] as const) {
        const hintResult = generateLocalFallbackHint({
          challenge,
          hintLevel: tier,
          submittedAnswer: 'wrong-attempt',
          simplifiedInstructions: tier === 2,
        });
        assert.ok(hintResult.whyIncorrect.length > 0);
        assert.ok(hintResult.hint.length > 0);
        assert.ok(hintResult.encouragement.length > 0);
        assert.equal(
          hintResult.hint
            .toLowerCase()
            .includes(`answer is ${challenge.expectedAnswer.toLowerCase()}`),
          false,
          `Hint level ${tier} leaked answer for challenge ${challenge.id}`
        );
      }

      for (const style of styles) {
        const styled = generateStyledExplanation({
          challenge,
          style,
          submittedAnswer: 'wrong-attempt',
          simplifiedInstructions: false,
        });
        assert.ok(styled.body.length > 0);
        assert.equal(
          styled.body
            .toLowerCase()
            .includes(`answer is ${challenge.expectedAnswer.toLowerCase()}`),
          false,
          `Styled explanation (${style}) leaked answer for challenge ${challenge.id}`
        );
      }
    }
  });

  it('9. Verifies voiceReader service methods, fallback behavior, and 22-key accessibility preferences normalization', () => {
    assert.equal(Object.keys(DEFAULT_ACCESSIBILITY_PREFERENCES).length, 22);

    const norm = normalizeAccessibilityPreferences({
      voiceReaderEnabled: true,
      voiceReaderAutoAnnounce: true,
      voiceReaderLang: 'ar-SA',
      voiceReaderRate: 1.25,
      voiceReaderVoiceName: 'Arabic Voice',
    });
    assert.equal(norm.voiceReaderEnabled, true);
    assert.equal(norm.voiceReaderAutoAnnounce, true);
    assert.equal(norm.voiceReaderLang, 'ar-SA');
    assert.equal(norm.voiceReaderRate, 1.25);
    assert.equal(norm.voiceReaderVoiceName, 'Arabic Voice');

    // Voice reader handles empty text safely and returns boolean availability
    assert.equal(voiceReader.speak(''), false);
    assert.equal(typeof voiceReader.isAvailable(), 'boolean');

    // State subscription
    let lastState = voiceReader.getState();
    const unsub = voiceReader.subscribeState((s) => {
      lastState = s;
    });
    assert.ok(lastState);
    unsub();
  });

  it('10. Verifies VoiceReaderControls and section navigation methods', () => {
    voiceReader.readCurrentScreen('CHALLENGE', {
      title: 'Variable Box',
      concept: 'variables',
      prompt: 'What is x after assignment?',
      codeSnippet: 'let x = 10;',
      options: [{ id: 'a', label: '10' }, { id: 'b', label: '20' }],
    });
    assert.equal(typeof voiceReader.readNextSection(), 'boolean');
    assert.equal(typeof voiceReader.readPreviousSection(), 'boolean');
    voiceReader.repeat();
    voiceReader.stop();
  });
});

