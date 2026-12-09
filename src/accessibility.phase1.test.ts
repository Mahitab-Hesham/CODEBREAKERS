import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  ACCESSIBILITY_STORAGE_KEY,
  loadLocalAccessibility,
  normalizeAccessibilityPreferences,
  saveLocalAccessibility,
  syncAccessibilityPreferences,
} from './App.tsx';
import { Accessible2DMaze } from './components/maze/Accessible2DMaze.tsx';
import { CodingMazeScreen, MAZE_VIEW_STORAGE_KEY } from './components/screens/CodingMazeScreen.tsx';
import { ByteEmotionProvider } from './context/ByteEmotionContext.tsx';
import { createInitialStudentState } from './engine/adaptiveEngine.ts';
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

describe('Accessibility Phase 1 Verification', () => {
  it('1. Accessible 2D Coding Maze renders all 20 levels with ARIA grid semantics and 2D keyboard navigation', () => {
    const studentState = createInitialStudentState();
    const html = renderToStaticMarkup(
      React.createElement(Accessible2DMaze, {
        studentState,
        selectedLevelId: 1,
        activeWorldId: 1,
        reducedMotion: true,
        onSelectLevel: () => {},
        onLaunchLevel: () => {},
      })
    );

    assert.match(html, /Accessible 2D Coding Maze/);
    assert.match(html, /role="grid"/);
    assert.match(html, /role="row"/);
    assert.match(html, /role="gridcell"/);
    assert.match(html, /aria-live="polite"/);
    for (let id = 1; id <= 20; id += 1) {
      assert.match(html, new RegExp(`LEVEL ${id}<`), `Missing Level ${id}`);
    }

    // Verify full 2D keyboard navigation support in source
    const maze2dSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/maze/Accessible2DMaze.tsx'),
      'utf-8'
    );
    for (const keyName of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter']) {
      assert.ok(maze2dSource.includes(`'${keyName}'`), `Missing key handler for ${keyName}`);
    }
    assert.match(maze2dSource, /scrollIntoView/);

    // Verify CodingMazeScreen defaults to Accessible 2D View when screenReaderSupport is enabled
    return withMockWindow({}, () => {
      const mazeScreenHtml = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(CodingMazeScreen, {
            studentState,
            reducedMotion: false,
            screenReaderSupport: true,
            onSelectMission: () => {},
            onOpenReport: () => {},
            onBackToMenu: () => {},
          })
        )
      );
      assert.match(mazeScreenHtml, /Accessible 2D View/);
      assert.match(mazeScreenHtml, /3D View/);
      assert.match(mazeScreenHtml, /aria-pressed="true"[^>]*>.*Accessible 2D View/s);
      assert.equal(MAZE_VIEW_STORAGE_KEY, 'codebreakers_maze_view_mode');
    });
  });

  it('2. Persists guest accessibility preferences in localStorage and syncs authenticated updates to Supabase API', async () => {
    await withMockWindow({}, async (storageMap) => {
      // Guest starts with defaults
      assert.deepEqual(loadLocalAccessibility(), DEFAULT_ACCESSIBILITY_PREFERENCES);

      // Guest updates preferences locally
      const customGuestPrefs: AccessibilityPreferences = {
        ...DEFAULT_ACCESSIBILITY_PREFERENCES,
        highContrast: true,
        fontSize: 'xlarge',
        screenReaderSupport: true,
        dyslexiaFriendlyFont: true,
        reducedAnimations: true,
      };

      let fetchCalled = false;
      const guestResult = await syncAccessibilityPreferences(
        customGuestPrefs,
        null,
        (async () => {
          fetchCalled = true;
          return new Response('{}', { status: 200 });
        }) as typeof fetch
      );

      assert.equal(fetchCalled, false, 'Guest preference save must not call /api/accessibility');
      assert.deepEqual(guestResult, customGuestPrefs);
      assert.equal(
        JSON.parse(storageMap.get(ACCESSIBILITY_STORAGE_KEY) ?? '{}').highContrast,
        true
      );
      assert.deepEqual(loadLocalAccessibility(), customGuestPrefs);

      // Authenticated user syncs preferences to /api/accessibility via PUT
      let capturedUrl = '';
      let capturedMethod = '';
      let capturedAuth = '';
      let capturedBody = '';

      const authResult = await syncAccessibilityPreferences(
        {
          ...customGuestPrefs,
          textSpacing: true,
          simplifiedInstructions: true,
        },
        'jwt-test-token',
        (async (url: RequestInfo | URL, init?: RequestInit) => {
          capturedUrl = String(url);
          capturedMethod = init?.method ?? '';
          capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? '';
          capturedBody = String(init?.body ?? '');
          return new Response(
            JSON.stringify({
              userId: '11111111-1111-4111-8111-111111111111',
              ...JSON.parse(capturedBody),
              updatedAt: '2026-11-24T12:00:00.000Z',
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }) as typeof fetch
      );

      assert.equal(capturedUrl, '/api/accessibility');
      assert.equal(capturedMethod, 'PUT');
      assert.equal(capturedAuth, 'Bearer jwt-test-token');
      assert.equal(authResult.textSpacing, true);
      assert.equal(authResult.simplifiedInstructions, true);
      assert.equal('userId' in authResult, false, 'Server metadata should be normalized out');

      // Direct saveLocalAccessibility strips unknown fields cleanly
      saveLocalAccessibility(normalizeAccessibilityPreferences({ highContrast: true, fontSize: 'bad' }));
      assert.equal(loadLocalAccessibility().fontSize, 'normal');
    });

    // Verify SettingsScreen exposes all 9 accessibility preferences
    const settingsSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/SettingsScreen.tsx'),
      'utf-8'
    );
    for (const key of Object.keys(DEFAULT_ACCESSIBILITY_PREFERENCES)) {
      assert.ok(settingsSource.includes(key), `SettingsScreen missing accessibility setting: ${key}`);
    }
  });

  it('3. Skip to Main Content link exists and every screen exposes id="main-content" with tabIndex={-1}', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    assert.match(appSource, /href="#main-content"/);
    assert.match(appSource, /Skip to main content/);
    assert.match(appSource, /document\.getElementById\('main-content'\)/);

    const screenFiles = [
      'src/components/launch/LaunchSequence.tsx',
      'src/components/auth/AuthScreen.tsx',
      'src/components/auth/AccessibilityOnboardingScreen.tsx',
      'src/components/auth/WelcomeScreen.tsx',
      'src/components/menu/MainMenu.tsx',
      'src/components/screens/PlacementAssessmentScreen.tsx',
      'src/components/screens/PlacementResultsScreen.tsx',
      'src/components/screens/CodingMazeScreen.tsx',
      'src/components/screens/MissionDocumentationScreen.tsx',
      'src/components/screens/ChallengeScreen.tsx',
      'src/components/screens/ProgressReportScreen.tsx',
      'src/components/screens/HowToPlayScreen.tsx',
      'src/components/screens/SettingsScreen.tsx',
    ];

    for (const relPath of screenFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
      assert.match(content, /id="main-content"/, `${relPath} is missing id="main-content"`);
      assert.match(content, /tabIndex=\{-1\}/, `${relPath} is missing tabIndex={-1}`);
    }
  });

  it('4. Global visible keyboard focus indicators are defined for standard and high-contrast modes in index.css', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    assert.match(css, /button:focus-visible/);
    assert.match(css, /a:focus-visible/);
    assert.match(css, /input:focus-visible/);
    assert.match(css, /select:focus-visible/);
    assert.match(css, /\[role="gridcell"\]:focus-visible/);
    assert.match(css, /\[role="switch"\]:focus-visible/);
    assert.match(css, /outline:\s*2px solid #38BDF8\s*!important/);
    assert.match(css, /\[data-high-contrast="true"\] button:focus-visible/);
    assert.match(css, /outline:\s*2px solid #FFFFFF\s*!important/);
  });
});
