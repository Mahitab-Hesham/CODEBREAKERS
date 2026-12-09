import { Howl, Howler } from 'howler';

export type SoundEffectName =
  | 'hover'
  | 'click'
  | 'reveal'
  | 'start'
  | 'toggle'
  | 'correct'
  | 'gentleHint'
  | 'levelComplete'
  | 'levelUnlock'
  | 'achievement'
  | 'selectCube'
  | 'pickupCube'
  | 'placeCube'
  | 'interlock'
  | 'execute'
  | 'snap'
  | 'remove'
  | 'reset';

export type SoundCaptionCategory =
  | 'correct'
  | 'incorrect'
  | 'hint'
  | 'missionComplete'
  | 'achievement'
  | 'notification';

export interface SoundCaptionEvent {
  id: number;
  category: SoundCaptionCategory;
  text: string;
  soundName?: SoundEffectName;
  timestamp: number;
}

export const DEFAULT_CAPTION_TEXT: Record<SoundCaptionCategory, string> = {
  correct: 'Correct answer! Well done.',
  incorrect: 'Not quite. Try again.',
  hint: 'Byte gave you a hint.',
  missionComplete: 'Mission completed!',
  achievement: 'Achievement unlocked!',
  notification: 'Mission update.',
};

const DEFAULT_SOUND_CAPTIONS: Partial<
  Record<SoundEffectName, { category: SoundCaptionCategory; text: string }>
> = {
  correct: { category: 'correct', text: DEFAULT_CAPTION_TEXT.correct },
  gentleHint: { category: 'hint', text: DEFAULT_CAPTION_TEXT.hint },
  levelComplete: {
    category: 'missionComplete',
    text: DEFAULT_CAPTION_TEXT.missionComplete,
  },
  levelUnlock: {
    category: 'notification',
    text: 'New mission level unlocked!',
  },
  achievement: {
    category: 'achievement',
    text: DEFAULT_CAPTION_TEXT.achievement,
  },
  interlock: {
    category: 'notification',
    text: 'Cubes interlocked.',
  },
  snap: {
    category: 'notification',
    text: 'Block snapped into place.',
  },
  remove: {
    category: 'notification',
    text: 'Block returned to staging area.',
  },
  reset: {
    category: 'notification',
    text: 'Platform reset.',
  },
};

const BASE_SFX_VOLUMES: Record<SoundEffectName, number> = {
  hover: 0.22,
  click: 0.38,
  toggle: 0.36,
  reveal: 0.38,
  start: 0.44,
  correct: 0.52,
  gentleHint: 0.42,
  levelComplete: 0.56,
  levelUnlock: 0.52,
  achievement: 0.58,
  selectCube: 0.4,
  pickupCube: 0.44,
  placeCube: 0.46,
  interlock: 0.48,
  execute: 0.45,
  snap: 0.45,
  remove: 0.38,
  reset: 0.36,
};

const SFX_COOLDOWN_MS: Partial<Record<SoundEffectName, number>> = {
  hover: 70,
  click: 45,
  toggle: 60,
  correct: 320,
  gentleHint: 360,
  levelComplete: 600,
  levelUnlock: 500,
  achievement: 800,
  selectCube: 65,
  pickupCube: 120,
  placeCube: 90,
  interlock: 80,
  execute: 220,
  snap: 65,
  remove: 55,
  reset: 90,
};

/**
 * Generates an uncompressed PCM WAV Blob URL in memory with smooth attack/release
 * envelopes to eliminate clicks, harsh transients, and low-frequency hums.
 */
function createWavBlobUrl(
  durationSec: number,
  sampleRate: number,
  generator: (t: number, progress: number) => number
): string {
  const numSamples = Math.floor(durationSec * sampleRate);
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const progress = i / numSamples;
    const sample = Math.max(-1, Math.min(1, generator(t, progress)));
    view.setInt16(44 + i * 2, Math.floor(sample * 32767), true);
  }

  const blob = new Blob([buffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

function envelopeNote(
  t: number,
  startSec: number,
  durationSec: number,
  freq: number,
  overtone = 0.14
): number {
  const localT = t - startSec;
  if (localT < 0 || localT > durationSec) return 0;
  const p = localT / durationSec;
  const attack = Math.sin(Math.min(1, localT / 0.014) * (Math.PI / 2));
  const decay = Math.exp(-p * 4.2);
  const fadeOut = p > 0.8 ? (1 - p) / 0.2 : 1;
  const env = attack * decay * fadeOut;
  return (
    (Math.sin(2 * Math.PI * freq * localT) * (1 - overtone) +
      Math.sin(2 * Math.PI * freq * 2 * localT) * overtone) *
    env
  );
}

class SoundEngine {
  private sfx: Partial<Record<SoundEffectName, Howl>> = {};
  private music: Howl | null = null;
  private initialized = false;
  private soundEnabled = true;
  private musicEnabled = true;
  private masterVolume = 0.85;
  private sfxVolume = 0.85;
  private musicVolume = 0.45;
  private musicStarted = false;
  private hasUserGesture = false;
  private gestureArmed = false;
  private blobUrls: string[] = [];
  private lastPlayedAt: Partial<Record<SoundEffectName, number>> = {};
  private captionListeners = new Set<(event: SoundCaptionEvent) => void>();
  private lastCaptionKey = '';
  private lastCaptionAt = 0;
  private nextCaptionId = 1;

  private onFirstGesture = (): void => {
    this.hasUserGesture = true;
    this.ensureMusicOnGesture();
  };

  public armGestureUnlock(): void {
    if (this.gestureArmed || typeof window === 'undefined') return;
    this.gestureArmed = true;
    window.addEventListener('pointerdown', this.onFirstGesture, {
      once: true,
      capture: true,
      passive: true,
    });
    window.addEventListener('keydown', this.onFirstGesture, {
      once: true,
      capture: true,
      passive: true,
    });
  }

  private getEffectiveMusicVolume(): number {
    return 0.18 * this.musicVolume * this.masterVolume;
  }

  private getEffectiveSfxVolume(name: SoundEffectName): number {
    return BASE_SFX_VOLUMES[name] * this.sfxVolume * this.masterVolume;
  }

  public init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.armGestureUnlock();
    if (!this.hasUserGesture) return;
    this.initialized = true;

    const sr = 22050;

    // 1. Subtle crystalline UI hover tick (soft bell)
    const hoverUrl = createWavBlobUrl(0.055, sr, (t, p) => {
      const env = Math.sin(p * Math.PI) * Math.exp(-p * 5.2);
      return Math.sin(2 * Math.PI * 987.77 * t) * env * 0.14;
    });

    // 2. Soft friendly UI click (warm wood-glass tap)
    const clickUrl = createWavBlobUrl(0.095, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.055, 587.33, 0.12);
      const n2 = envelopeNote(t, 0.025, 0.065, 783.99, 0.1);
      return (n1 * 0.5 + n2 * 0.4) * 0.28;
    });

    // 3. Soft toggle switch chime
    const toggleUrl = createWavBlobUrl(0.11, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.06, 523.25, 0.1);
      const n2 = envelopeNote(t, 0.03, 0.075, 659.25, 0.1);
      return (n1 * 0.48 + n2 * 0.48) * 0.26;
    });

    // 4. Byte / Identity gentle harmonic reveal
    const revealUrl = createWavBlobUrl(0.6, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.4, 329.63, 0.1);
      const n2 = envelopeNote(t, 0.06, 0.42, 493.88, 0.1);
      const n3 = envelopeNote(t, 0.12, 0.46, 659.25, 0.12);
      return (n1 * 0.35 + n2 * 0.35 + n3 * 0.32) * 0.28;
    });

    // 5. Warm inspiring launch chord (no harsh 110Hz hum)
    const startUrl = createWavBlobUrl(0.68, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.5, 261.63, 0.08); // C4
      const n2 = envelopeNote(t, 0.04, 0.52, 392.0, 0.08); // G4
      const n3 = envelopeNote(t, 0.09, 0.54, 523.25, 0.12); // C5
      const n4 = envelopeNote(t, 0.15, 0.5, 659.25, 0.14); // E5
      return (n1 * 0.32 + n2 * 0.32 + n3 * 0.38 + n4 * 0.32) * 0.3;
    });

    // 6. Correct Answer: Bright ascending triad (C5 -> E5 -> G5)
    const correctUrl = createWavBlobUrl(0.46, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.22, 523.25, 0.12);
      const n2 = envelopeNote(t, 0.08, 0.25, 659.25, 0.14);
      const n3 = envelopeNote(t, 0.16, 0.3, 783.99, 0.14);
      return (n1 * 0.4 + n2 * 0.45 + n3 * 0.52) * 0.34;
    });

    // 7. Gentle Hint / Encouragement cue: Calm soft bell (G4 -> B4)
    const gentleHintUrl = createWavBlobUrl(0.44, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.26, 392.0, 0.08);
      const n2 = envelopeNote(t, 0.11, 0.32, 493.88, 0.08);
      return (n1 * 0.42 + n2 * 0.44) * 0.28;
    });

    // 8. Level Complete: Uplifting 4-note progression (C5 -> E5 -> G5 -> C6)
    const levelCompleteUrl = createWavBlobUrl(0.86, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.26, 523.25, 0.12);
      const n2 = envelopeNote(t, 0.11, 0.28, 659.25, 0.14);
      const n3 = envelopeNote(t, 0.22, 0.32, 783.99, 0.14);
      const n4 = envelopeNote(t, 0.34, 0.5, 1046.5, 0.16);
      return (n1 * 0.34 + n2 * 0.38 + n3 * 0.44 + n4 * 0.5) * 0.32;
    });

    // 9. Level Unlock: Crystalline ascending D major sparkle
    const levelUnlockUrl = createWavBlobUrl(0.75, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.24, 587.33, 0.1);
      const n2 = envelopeNote(t, 0.09, 0.26, 739.99, 0.12);
      const n3 = envelopeNote(t, 0.18, 0.3, 880.0, 0.14);
      const n4 = envelopeNote(t, 0.28, 0.45, 1174.66, 0.14);
      return (n1 * 0.34 + n2 * 0.38 + n3 * 0.42 + n4 * 0.46) * 0.3;
    });

    // 10. Achievement / Milestone Fanfare
    const achievementUrl = createWavBlobUrl(1.0, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.34, 440.0, 0.12);
      const n2 = envelopeNote(t, 0.1, 0.36, 554.37, 0.14);
      const n3 = envelopeNote(t, 0.2, 0.4, 659.25, 0.14);
      const n4 = envelopeNote(t, 0.32, 0.66, 880.0, 0.16);
      const n5 = envelopeNote(t, 0.42, 0.56, 1108.73, 0.12);
      return (n1 * 0.32 + n2 * 0.35 + n3 * 0.4 + n4 * 0.46 + n5 * 0.34) * 0.32;
    });

    // 11. Selecting a Cube: Warm marimba pluck (C5)
    const selectCubeUrl = createWavBlobUrl(0.14, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.13, 523.25, 0.16);
      return n1 * 0.32;
    });

    // 12. Picking up a Cube: Gentle magnetic lift (A4 -> E5)
    const pickupCubeUrl = createWavBlobUrl(0.24, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.14, 440.0, 0.1);
      const n2 = envelopeNote(t, 0.06, 0.17, 659.25, 0.14);
      return (n1 * 0.44 + n2 * 0.48) * 0.3;
    });

    // 13. Placing a Cube: Soft cushion settle (G4 -> C5)
    const placeCubeUrl = createWavBlobUrl(0.2, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.12, 392.0, 0.08);
      const n2 = envelopeNote(t, 0.04, 0.15, 523.25, 0.12);
      return (n1 * 0.45 + n2 * 0.48) * 0.32;
    });

    // 14. Interlocking Cubes Together: Clean dual harmonic lock ping (E5 + B5)
    const interlockUrl = createWavBlobUrl(0.24, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.12, 659.25, 0.14);
      const n2 = envelopeNote(t, 0.045, 0.18, 987.77, 0.12);
      return (n1 * 0.46 + n2 * 0.5) * 0.32;
    });

    // 15. Executing Code: Calm ascending telemetry scan
    const executeUrl = createWavBlobUrl(0.38, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.18, 440.0, 0.1);
      const n2 = envelopeNote(t, 0.08, 0.22, 587.33, 0.12);
      const n3 = envelopeNote(t, 0.16, 0.22, 880.0, 0.12);
      return (n1 * 0.36 + n2 * 0.42 + n3 * 0.44) * 0.3;
    });

    // 16. Tactile cube snap (calm magnetic click-chime, no harsh sweep buzz)
    const snapUrl = createWavBlobUrl(0.16, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.09, 659.25, 0.12);
      const n2 = envelopeNote(t, 0.03, 0.12, 880.0, 0.1);
      return (n1 * 0.45 + n2 * 0.45) * 0.3;
    });

    // 17. Block removal release pop (warm descending pluck)
    const removeUrl = createWavBlobUrl(0.16, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.08, 523.25, 0.08);
      const n2 = envelopeNote(t, 0.04, 0.11, 392.0, 0.08);
      return (n1 * 0.45 + n2 * 0.45) * 0.28;
    });

    // 18. Clean view / platform reset chime
    const resetUrl = createWavBlobUrl(0.18, sr, (t) => {
      const n1 = envelopeNote(t, 0.0, 0.09, 587.33, 0.08);
      const n2 = envelopeNote(t, 0.055, 0.12, 440.0, 0.08);
      return (n1 * 0.46 + n2 * 0.46) * 0.26;
    });

    // 19. Seamless 8-second serene harmonic ambient pad (Cmaj9 floating air, zero 110Hz mains-hum)
    const loopDuration = 8.0;
    const musicUrl = createWavBlobUrl(loopDuration, sr, (t) => {
      // Exact integer cycles over 8s -> zero-click loop seam
      const c4 = 261.5; // 2092 cycles
      const e4 = 329.625; // 2637 cycles
      const g4 = 392.0; // 3136 cycles
      const b4 = 493.875; // 3951 cycles
      const breath1 = 0.55 + 0.45 * Math.sin((2 * Math.PI * 1 * t) / loopDuration);
      const breath2 = 0.5 + 0.5 * Math.sin((2 * Math.PI * 2 * t) / loopDuration + 1.2);
      const shimmer = 0.5 + 0.5 * Math.cos((2 * Math.PI * 1 * t) / loopDuration);

      const pad =
        Math.sin(2 * Math.PI * c4 * t) * 0.32 * (0.75 + 0.25 * breath1) +
        Math.sin(2 * Math.PI * e4 * t) * 0.24 * breath1 +
        Math.sin(2 * Math.PI * g4 * t) * 0.2 * (0.7 + 0.3 * breath2) +
        Math.sin(2 * Math.PI * b4 * t) * 0.1 * shimmer;

      return pad * 0.08;
    });

    this.blobUrls.push(
      hoverUrl,
      clickUrl,
      toggleUrl,
      revealUrl,
      startUrl,
      correctUrl,
      gentleHintUrl,
      levelCompleteUrl,
      levelUnlockUrl,
      achievementUrl,
      selectCubeUrl,
      pickupCubeUrl,
      placeCubeUrl,
      interlockUrl,
      executeUrl,
      snapUrl,
      removeUrl,
      resetUrl,
      musicUrl
    );

    const urls: Record<SoundEffectName, string> = {
      hover: hoverUrl,
      click: clickUrl,
      toggle: toggleUrl,
      reveal: revealUrl,
      start: startUrl,
      correct: correctUrl,
      gentleHint: gentleHintUrl,
      levelComplete: levelCompleteUrl,
      levelUnlock: levelUnlockUrl,
      achievement: achievementUrl,
      selectCube: selectCubeUrl,
      pickupCube: pickupCubeUrl,
      placeCube: placeCubeUrl,
      interlock: interlockUrl,
      execute: executeUrl,
      snap: snapUrl,
      remove: removeUrl,
      reset: resetUrl,
    };

    (Object.keys(urls) as SoundEffectName[]).forEach((name) => {
      this.sfx[name] = new Howl({
        src: [urls[name]],
        format: ['wav'],
        volume: this.getEffectiveSfxVolume(name),
      });
    });

    this.music = new Howl({
      src: [musicUrl],
      format: ['wav'],
      loop: true,
      volume: this.getEffectiveMusicVolume(),
    });
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (!enabled) {
      Object.values(this.sfx).forEach((howl) => howl?.stop());
    }
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public setMasterVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.masterVolume = clamped;
    (Object.keys(this.sfx) as SoundEffectName[]).forEach((name) => {
      this.sfx[name]?.volume(this.getEffectiveSfxVolume(name));
    });
    if (this.music) {
      this.music.volume(this.getEffectiveMusicVolume());
    }
  }

  public getMasterVolume(): number {
    return this.masterVolume;
  }

  public setSfxVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.sfxVolume = clamped;
    (Object.keys(this.sfx) as SoundEffectName[]).forEach((name) => {
      const howl = this.sfx[name];
      if (howl) {
        howl.volume(this.getEffectiveSfxVolume(name));
      }
    });
  }

  public getSfxVolume(): number {
    return this.sfxVolume;
  }

  public setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.musicVolume = clamped;
    if (this.music) {
      this.music.volume(this.getEffectiveMusicVolume());
    }
  }

  public getMusicVolume(): number {
    return this.musicVolume;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    this.armGestureUnlock();
    if (!this.hasUserGesture) return;
    if (!this.initialized) this.init();
    if (!this.music) return;

    const targetVol = this.getEffectiveMusicVolume();
    if (enabled) {
      if (!this.music.playing()) {
        this.music.play();
        this.musicStarted = true;
      }
      this.music.fade(0, targetVol, 500);
    } else {
      if (this.music.playing()) {
        this.music.pause();
      }
    }
  }

  public ensureMusicOnGesture(): void {
    this.hasUserGesture = true;
    if (!this.initialized) this.init();
    if (this.musicEnabled && this.music && !this.musicStarted) {
      try {
        if (Howler.ctx && Howler.ctx.state === 'suspended') {
          void Howler.ctx.resume();
        }
        if (!this.music.playing()) {
          this.music.play();
          this.music.fade(0, this.getEffectiveMusicVolume(), 800);
        }
        this.musicStarted = true;
      } catch {
        // Safe guard for browser audio autoplay policy
      }
    }
  }

  public subscribeCaptions(
    listener: (event: SoundCaptionEvent) => void
  ): () => void {
    this.captionListeners.add(listener);
    return () => {
      this.captionListeners.delete(listener);
    };
  }

  public emitCaption(
    category: SoundCaptionCategory,
    text?: string,
    soundName?: SoundEffectName
  ): void {
    const resolvedText = (text ?? DEFAULT_CAPTION_TEXT[category]).trim();
    if (!resolvedText) return;

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dedupeKey = `${category}:${resolvedText}`;
    if (dedupeKey === this.lastCaptionKey && now - this.lastCaptionAt < 1200) {
      return;
    }

    this.lastCaptionKey = dedupeKey;
    this.lastCaptionAt = now;

    const event: SoundCaptionEvent = {
      id: this.nextCaptionId++,
      category,
      text: resolvedText,
      soundName,
      timestamp: Date.now(),
    };

    this.captionListeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Never allow a UI listener failure to interrupt audio playback
      }
    });
  }

  public play(
    name: SoundEffectName,
    captionOverride?: { category: SoundCaptionCategory; text?: string }
  ): void {
    const captionSpec = captionOverride ?? DEFAULT_SOUND_CAPTIONS[name];
    if (captionSpec) {
      this.emitCaption(captionSpec.category, captionSpec.text, name);
    }

    if (!this.soundEnabled || this.sfxVolume <= 0.001 || this.masterVolume <= 0.001) return;
    this.armGestureUnlock();
    if (!this.hasUserGesture) return;
    if (!this.initialized) this.init();

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const cooldown = SFX_COOLDOWN_MS[name] ?? 0;
    const prev = this.lastPlayedAt[name] ?? 0;
    if (cooldown > 0 && now - prev < cooldown) {
      return;
    }
    this.lastPlayedAt[name] = now;

    if (name === 'levelComplete' || name === 'achievement' || name === 'levelUnlock') {
      this.sfx.correct?.stop();
      this.sfx.levelComplete?.stop();
      this.sfx.levelUnlock?.stop();
      this.sfx.achievement?.stop();
    } else if (name === 'gentleHint') {
      this.sfx.gentleHint?.stop();
    } else if (name === 'correct') {
      this.sfx.correct?.stop();
    }

    const sound = this.sfx[name];
    if (sound) {
      try {
        if (Howler.ctx && Howler.ctx.state === 'suspended') {
          void Howler.ctx.resume();
        }
        sound.volume(this.getEffectiveSfxVolume(name));
        sound.play();
      } catch {
        // Safe fallback if audio context is locked
      }
    }
  }

  public dispose(): void {
    if (typeof window !== 'undefined' && this.gestureArmed) {
      window.removeEventListener('pointerdown', this.onFirstGesture, {
        capture: true,
      });
      window.removeEventListener('keydown', this.onFirstGesture, {
        capture: true,
      });
      this.gestureArmed = false;
    }
    Object.values(this.sfx).forEach((howl) => howl?.unload());
    this.music?.unload();
    this.blobUrls.forEach((url) => URL.revokeObjectURL(url));
    this.blobUrls = [];
    this.sfx = {};
    this.music = null;
    this.initialized = false;
    this.musicStarted = false;
    this.lastPlayedAt = {};
  }
}

export const soundEngine = new SoundEngine();
