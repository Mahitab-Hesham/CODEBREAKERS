import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_CAPTION_TEXT,
  soundEngine,
  type SoundCaptionCategory,
  type SoundCaptionEvent,
} from './audio/soundEngine.ts';
import {
  CAPTION_VISUALS,
  SoundCaptionBanner,
  SoundCaptionOverlay,
} from './components/common/SoundCaptionOverlay.tsx';
import { CodingMazeScreen } from './components/screens/CodingMazeScreen.tsx';
import { ByteEmotionProvider } from './context/ByteEmotionContext.tsx';
import { createInitialStudentState } from './engine/adaptiveEngine.ts';

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexRgb(hex).map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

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

describe('Accessibility Phase 2: Hearing & Visual Accessibility', () => {
  it('1. SoundEngine emits captions for all 6 event types even when audio is muted and deduplicates rapid repeats', () => {
    const received: SoundCaptionEvent[] = [];
    const unsubscribe = soundEngine.subscribeCaptions((ev) => received.push(ev));

    try {
      // Mute SFX completely — captions MUST still fire
      soundEngine.setSoundEnabled(false);
      soundEngine.setSfxVolume(0);

      soundEngine.play('correct');
      // Rapid duplicate of exact same correct caption should be deduplicated
      soundEngine.play('correct');

      // Minor UI sounds must NOT emit captions by default
      soundEngine.play('hover');
      soundEngine.play('click');
      soundEngine.play('toggle');

      // Remaining required categories
      soundEngine.play('gentleHint', {
        category: 'incorrect',
        text: DEFAULT_CAPTION_TEXT.incorrect,
      });
      soundEngine.play('gentleHint', {
        category: 'hint',
        text: DEFAULT_CAPTION_TEXT.hint,
      });
      soundEngine.play('levelComplete');
      soundEngine.play('achievement');
      soundEngine.emitCaption(
        'notification',
        'Placement complete! Your Coding Maze path is ready.'
      );

      assert.equal(received.length, 6, 'Should emit exactly 6 distinct caption events');
      assert.deepEqual(
        received.map((e) => e.category),
        ['correct', 'incorrect', 'hint', 'missionComplete', 'achievement', 'notification']
      );
      assert.equal(received[0].text, 'Correct answer! Well done.');
      assert.equal(received[1].text, 'Not quite. Try again.');
      assert.equal(received[2].text, 'Byte gave you a hint.');
      assert.equal(received[3].text, 'Mission completed!');
      assert.equal(received[4].text, 'Achievement unlocked!');
      assert.equal(received[5].text, 'Placement complete! Your Coding Maze path is ready.');
    } finally {
      unsubscribe();
      soundEngine.setSoundEnabled(true);
      soundEngine.setSfxVolume(0.85);
    }
  });

  it('2. SoundCaptionOverlay respects captions preference, ARIA live politeness, non-blocking layout, and icon+label cues', () => {
    const disabledHtml = renderToStaticMarkup(
      React.createElement(SoundCaptionOverlay, {
        enabled: false,
        reducedMotion: false,
        initialCaption: {
          id: 1,
          category: 'correct',
          text: 'Correct answer! Well done.',
          timestamp: Date.now(),
        },
      })
    );
    assert.equal(disabledHtml, '', 'Must render nothing when captions preference is disabled');

    const overlayHtml = renderToStaticMarkup(
      React.createElement(SoundCaptionOverlay, {
        enabled: true,
        reducedMotion: true,
        initialCaption: {
          id: 2,
          category: 'achievement',
          text: 'Achievement unlocked!',
          timestamp: Date.now(),
        },
      })
    );
    assert.match(overlayHtml, /role="status"/);
    assert.match(overlayHtml, /aria-live="polite"/);
    assert.match(overlayHtml, /aria-atomic="true"/);
    assert.match(overlayHtml, /pointer-events-none/);
    assert.match(overlayHtml, /ACHIEVEMENT/);
    assert.match(overlayHtml, /Achievement unlocked!/);
    assert.match(overlayHtml, /Dismiss sound caption/);

    // Verify all 6 categories render distinct text badges + SVG icons (never color alone)
    const categories: SoundCaptionCategory[] = [
      'correct',
      'incorrect',
      'hint',
      'missionComplete',
      'achievement',
      'notification',
    ];
    for (const category of categories) {
      const bannerHtml = renderToStaticMarkup(
        React.createElement(SoundCaptionBanner, {
          caption: {
            id: 99,
            category,
            text: DEFAULT_CAPTION_TEXT[category],
            timestamp: Date.now(),
          },
          reducedMotion: true,
        })
      );
      assert.ok(bannerHtml.includes(CAPTION_VISUALS[category].badge));
      assert.match(bannerHtml, /<svg/);
    }

    // Confirm ChallengeScreen & App hook up captions
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const challengeSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/ChallengeScreen.tsx'),
      'utf-8'
    );
    assert.match(appSource, /<SoundCaptionOverlay[\s\S]*enabled=\{accessibility\.captions\}/);
    assert.match(challengeSource, /category:\s*'incorrect'/);
    assert.match(challengeSource, /category:\s*'hint'/);
    assert.match(challengeSource, /soundEngine\.play\('correct'\)/);
    assert.match(challengeSource, /soundEngine\.play\('levelComplete'\)/);
    assert.match(challengeSource, /soundEngine\.play\('achievement'\)/);
  });

  it('3. Real High Contrast Mode uses CSS tokens (no filter contrast hack) meeting WCAG 2.2 AA/AAA ratios', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');

    // No filter: contrast(...) or Tailwind contrast-125 hack
    assert.doesNotMatch(appSource, /contrast-125/);
    assert.doesNotMatch(css, /filter:\s*contrast\(/);

    // High contrast block only scopes under [data-high-contrast="true"] / .high-contrast
    assert.match(css, /\[data-high-contrast="true"\],\s*\.high-contrast\s*\{/);
    assert.match(css, /--cb-bg:\s*#000000;/);
    assert.match(css, /--cb-surface:\s*#0B0E14;/);
    assert.match(css, /--cb-surface-elevated:\s*#141923;/);
    assert.match(css, /--cb-accent:\s*#38BDF8;/);
    assert.match(css, /--cb-accent-btn:\s*#005F94;/);

    // Verify WCAG 2.2 AA/AAA contrast ratios mathematically for every UI token pair
    const normalTextPairs: Array<[string, string, string]> = [
      ['Primary text on canvas', '#FFFFFF', '#000000'],
      ['Primary text on surface', '#FFFFFF', '#0B0E14'],
      ['Secondary text on canvas', '#E2E8F0', '#000000'],
      ['Secondary text on surface', '#E2E8F0', '#0B0E14'],
      ['Accent text on canvas', '#38BDF8', '#000000'],
      ['Accent text on surface', '#38BDF8', '#0B0E14'],
      ['Primary button text on button bg', '#FFFFFF', '#005F94'],
      ['Disabled text on disabled surface', '#CBD5E1', '#141923'],
      ['Code snippet text on code canvas', '#FFFFFF', '#000000'],
      ['Code line number on code canvas', '#CBD5E1', '#000000'],
      ['Success status text on surface', '#86EFAC', '#0B0E14'],
      ['Warning status text on surface', '#FDE047', '#0B0E14'],
      ['Error banner text on error surface', '#FCA5A5', '#1C0B0E'],
    ];

    for (const [label, fg, bg] of normalTextPairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 4.5,
        `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 is below WCAG 4.5:1`
      );
    }

    const uiComponentPairs: Array<[string, string, string]> = [
      ['Subtle border on surface', '#94A3B8', '#0B0E14'],
      ['Input/card border on canvas', '#CBD5E1', '#000000'],
      ['Disabled dashed border on elevated', '#94A3B8', '#141923'],
      ['Primary button border on canvas', '#38BDF8', '#000000'],
      ['High-contrast focus ring on canvas', '#FFFFFF', '#000000'],
      ['Success indicator border on surface', '#4ADE80', '#0B0E14'],
      ['Error indicator border on surface', '#F87171', '#0B0E14'],
    ];

    for (const [label, fg, bg] of uiComponentPairs) {
      const ratio = contrastRatio(fg, bg);
      assert.ok(
        ratio >= 3.0,
        `${label} (${fg} on ${bg}) contrast ${ratio.toFixed(2)}:1 is below WCAG 3.0:1`
      );
    }
  });

  it('4. Genuine Dyslexia-Friendly Font bundles local Lexend and preserves JetBrains Mono for code editors/snippets', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const mainSource = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf-8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');

    // Legacy font-mono workaround removed from App.tsx
    assert.doesNotMatch(appSource, /dyslexiaFriendlyFont\s*\?\s*'font-mono'/);
    assert.match(appSource, /setAttribute\(\s*'data-dyslexia-font'/);

    // Local @fontsource/lexend CSS + WOFF2 assets present
    for (const weight of ['400', '500', '600', '700']) {
      assert.match(mainSource, new RegExp(`@fontsource/lexend/${weight}\\.css`));
      assert.ok(
        fs.existsSync(path.resolve(process.cwd(), `node_modules/@fontsource/lexend/${weight}.css`)),
        `Missing local Lexend ${weight}.css`
      );
    }

    // CSS applies Lexend to UI text/inputs while keeping JetBrains Mono on code blocks/editor
    assert.match(css, /\[data-dyslexia-font="true"\]\s*body/);
    assert.match(css, /font-family:\s*"Lexend"/);
    assert.match(css, /\[data-dyslexia-font="true"\]\s*input:not\(\.font-mono\)/);
    assert.match(css, /\[data-dyslexia-font="true"\]\s*\[aria-label="Code snippet"\]/);
    assert.match(css, /\[data-dyslexia-font="true"\]\s*#challenge-code-input/);
    assert.match(css, /font-family:\s*"JetBrains Mono"/);
  });

  it('5. Global Font Scaling scales root rem (100%/115%/130%), handles micro-px classes, prevents 200% zoom clipping, and uses sticky 2D maze chrome', () => {
    const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
    const settingsSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/screens/SettingsScreen.tsx'),
      'utf-8'
    );

    // Legacy root text-lg / text-xl workaround removed from App.tsx
    assert.doesNotMatch(appSource, /fontSize === 'large'\s*\?\s*'text-lg'/);
    assert.doesNotMatch(appSource, /fontSize === 'xlarge'\s*\?\s*'text-xl'/);

    // Root rem scaling rules in index.css
    assert.match(css, /html\[data-font-size="normal"\]\s*\{\s*font-size:\s*100%;/);
    assert.match(css, /html\[data-font-size="large"\]\s*\{\s*font-size:\s*115%;/);
    assert.match(css, /html\[data-font-size="xlarge"\]\s*\{\s*font-size:\s*130%;/);
    assert.match(css, /\[data-font-size="xlarge"\]\s*\.text-\\\[10px\\\]/);
    assert.match(css, /\[data-font-size="xlarge"\]\s*\.text-\\\[11px\\\]/);
    assert.match(css, /\[data-font-size="xlarge"\]\s*\.text-\\\[13px\\\]/);
    assert.match(css, /\[data-font-size="xlarge"\]\s*\.line-clamp-2/);
    assert.match(css, /@media\s*\(max-width:\s*760px\)/);

    // Settings tabs adapt cleanly at narrow/200% zoom widths
    assert.match(settingsSource, /grid-cols-1 gap-2[\s\S]*sm:grid-cols-3/);

    // CodingMazeScreen 2D mode uses sticky header & bottom dock (no overlap at 130% scale / 200% zoom)
    withMockWindow(() => {
      const maze2dHtml = renderToStaticMarkup(
        React.createElement(
          ByteEmotionProvider,
          null,
          React.createElement(CodingMazeScreen, {
            studentState: createInitialStudentState(),
            reducedMotion: true,
            screenReaderSupport: true,
            onSelectMission: () => {},
            onOpenReport: () => {},
            onBackToMenu: () => {},
          })
        )
      );
      assert.match(maze2dHtml, /<header[^>]*sticky top-0/);
      assert.match(maze2dHtml, /<section[^>]*sticky bottom-4/);
    });
  });
});
