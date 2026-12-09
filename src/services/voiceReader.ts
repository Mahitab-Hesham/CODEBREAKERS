/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface VoiceReaderOptions {
  rate?: number;
  pitch?: number;
  volume?: number;
  lang?: string;
  voiceName?: string;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (event: SpeechSynthesisErrorEvent) => void;
}

export type ReadingState = 'IDLE' | 'SPEAKING' | 'PAUSED';

class VoiceReaderService {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private voicesLoaded = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private state: ReadingState = 'IDLE';
  private stateListeners = new Set<(state: ReadingState) => void>();
  private defaultRate = 1.0;
  private defaultLang = 'en-US';
  private selectedVoiceName: string | null = null;

  // Section navigation & deduplicated automatic announcement state
  private sections: string[] = [];
  private currentSectionIndex = 0;
  private lastSpokenText = '';
  private sessionMuted = false;
  private muteListeners = new Set<(muted: boolean) => void>();
  private lastAnnouncementKey = '';
  private lastAnnouncementAt = 0;

  constructor() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      this.synth = window.speechSynthesis;
      this.loadVoices();
      if (this.synth.onvoiceschanged !== undefined) {
        this.synth.onvoiceschanged = () => this.loadVoices();
      }
    }
  }

  private loadVoices() {
    if (!this.synth) return;
    try {
      this.voices = this.synth.getVoices() || [];
      this.voicesLoaded = true;
    } catch {
      this.voices = [];
    }
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if (!this.voicesLoaded && this.synth) {
      this.loadVoices();
    }
    return this.voices;
  }

  public getVoicesForLang(langPrefix: string): SpeechSynthesisVoice[] {
    const all = this.getAvailableVoices();
    const lower = langPrefix.toLowerCase();
    return all.filter(
      (v) =>
        v.lang.toLowerCase().startsWith(lower) ||
        v.name.toLowerCase().includes(lower)
    );
  }

  public subscribeState(listener: (state: ReadingState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  private setState(next: ReadingState) {
    if (this.state === next) return;
    this.state = next;
    this.stateListeners.forEach((fn) => {
      try {
        fn(next);
      } catch {
        // Ignored
      }
    });
  }

  public getState(): ReadingState {
    return this.state;
  }

  public isAvailable(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && this.synth !== null;
  }

  public setDefaultRate(rate: number) {
    this.defaultRate = Math.max(0.5, Math.min(2.0, rate));
  }

  public setDefaultLang(lang: string) {
    this.defaultLang = lang;
  }

  public setSelectedVoiceName(name: string | null) {
    this.selectedVoiceName = name;
  }

  public isMuted(): boolean {
    return this.sessionMuted;
  }

  public setMuted(muted: boolean) {
    if (this.sessionMuted === muted) return;
    this.sessionMuted = muted;
    if (muted) {
      this.stop();
    }
    this.muteListeners.forEach((fn) => {
      try {
        fn(muted);
      } catch {
        // Ignored
      }
    });
  }

  public subscribeMuted(listener: (muted: boolean) => void): () => void {
    this.muteListeners.add(listener);
    listener(this.sessionMuted);
    return () => {
      this.muteListeners.delete(listener);
    };
  }

  public resetAnnouncementDedupe() {
    this.lastAnnouncementKey = '';
    this.lastAnnouncementAt = 0;
  }

  public announce(key: string, text: string, options?: VoiceReaderOptions & { dedupeWindowMs?: number }): boolean {
    if (this.sessionMuted) return false;
    const cleanText = (text || '').trim();
    if (!cleanText) return false;

    const now = Date.now();
    const dedupeMs = options?.dedupeWindowMs ?? 1200;
    if (key && key === this.lastAnnouncementKey && now - this.lastAnnouncementAt < dedupeMs) {
      return false;
    }

    this.lastAnnouncementKey = key;
    this.lastAnnouncementAt = now;
    return this.speak(cleanText, options);
  }

  private findVoice(lang: string, voiceName?: string | null): SpeechSynthesisVoice | null {
    const voices = this.getAvailableVoices();
    if (voiceName) {
      const foundByName = voices.find((v) => v.name === voiceName);
      if (foundByName) return foundByName;
    }

    if (lang) {
      const foundByLangExact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
      if (foundByLangExact) return foundByLangExact;

      const prefix = lang.split('-')[0].toLowerCase();
      const foundByPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (foundByPrefix) return foundByPrefix;
    }

    if (voices.length > 0) {
      return voices[0];
    }

    return null;
  }

  public speak(text: string, options?: VoiceReaderOptions): boolean {
    if (this.sessionMuted) return false;
    if (!this.isAvailable() || !this.synth) return false;
    const cleanText = (text || '').trim();
    if (!cleanText) return false;

    this.lastSpokenText = cleanText;

    // Stop ongoing speech before starting new
    this.stop();

    try {
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = options?.rate ?? this.defaultRate;
      utterance.pitch = options?.pitch ?? 1.0;
      utterance.volume = options?.volume ?? 1.0;

      const lang = options?.lang ?? this.defaultLang;
      utterance.lang = lang;

      const voiceName = options?.voiceName ?? this.selectedVoiceName;
      const voice = this.findVoice(lang, voiceName);
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onstart = () => {
        this.setState('SPEAKING');
        options?.onStart?.();
      };

      utterance.onend = () => {
        this.currentUtterance = null;
        this.setState('IDLE');
        options?.onEnd?.();
      };

      utterance.onerror = (e) => {
        this.currentUtterance = null;
        this.setState('IDLE');
        options?.onError?.(e);
      };

      this.currentUtterance = utterance;
      this.synth.speak(utterance);
      return true;
    } catch {
      this.setState('IDLE');
      return false;
    }
  }

  public pause() {
    if (!this.synth || !this.isAvailable()) return;
    if (this.synth.speaking && !this.synth.paused) {
      this.synth.pause();
      this.setState('PAUSED');
    }
  }

  public resume() {
    if (!this.synth || !this.isAvailable()) return;
    if (this.synth.paused) {
      this.synth.resume();
      this.setState('SPEAKING');
    }
  }

  public stop() {
    if (!this.synth || !this.isAvailable()) return;
    try {
      this.synth.cancel();
    } catch {
      // Ignored
    }
    this.currentUtterance = null;
    this.setState('IDLE');
  }

  public repeat() {
    if (this.lastSpokenText) {
      this.speak(this.lastSpokenText);
    } else if (this.sections.length > 0) {
      this.speak(this.sections[this.currentSectionIndex] || '');
    }
  }

  public readNextSection(): boolean {
    if (this.sections.length === 0) return false;
    if (this.currentSectionIndex < this.sections.length - 1) {
      this.currentSectionIndex++;
    } else {
      this.currentSectionIndex = 0; // wrap around or stay
    }
    const secText = `Section ${this.currentSectionIndex + 1} of ${this.sections.length}. ${this.sections[this.currentSectionIndex]}`;
    return this.speak(secText);
  }

  public readPreviousSection(): boolean {
    if (this.sections.length === 0) return false;
    if (this.currentSectionIndex > 0) {
      this.currentSectionIndex--;
    } else {
      this.currentSectionIndex = this.sections.length - 1;
    }
    const secText = `Section ${this.currentSectionIndex + 1} of ${this.sections.length}. ${this.sections[this.currentSectionIndex]}`;
    return this.speak(secText);
  }

  /**
   * Reads semantic sections for the current screen in a logical reading order.
   */
  public readCurrentScreen(screenName: string, extraContext?: Record<string, unknown>): boolean {
    const parts: string[] = [];

    switch (screenName) {
      case 'LAUNCH':
        parts.push('CODEBREAKERS Launch Screen. Learn to Code, Dare to Decode.');
        parts.push('Press Start Game button to enter the Coding Maze.');
        break;
      case 'MAIN_MENU':
        parts.push('Main Menu.');
        if (extraContext?.userName) {
          parts.push(`Welcome ${extraContext.userName}.`);
        }
        parts.push(
          extraContext?.hasCompletedPlacement
            ? `Continue Maze, current level ${extraContext.currentLevelId ?? 1}.`
            : 'Play Game and start placement assessment.'
        );
        parts.push('Available options: Progress Report, How to Play, Settings.');
        break;
      case 'PLACEMENT_ASSESSMENT':
        parts.push('Placement Assessment Question.');
        if (extraContext?.title) parts.push(String(extraContext.title));
        if (extraContext?.prompt) parts.push(String(extraContext.prompt));
        if (Array.isArray(extraContext?.options)) {
          parts.push('Answer options:');
          extraContext.options.forEach((opt: any, idx: number) => {
            const letter = String.fromCharCode(65 + idx);
            parts.push(`Option ${letter}: ${opt.label || opt.simplifiedLabel}`);
          });
        }
        break;
      case 'MISSION_DOCS':
        parts.push('Mission Documentation briefing.');
        if (extraContext?.worldName) parts.push(String(extraContext.worldName));
        if (extraContext?.missionLabel) parts.push(String(extraContext.missionLabel));
        if (extraContext?.conceptTitle) parts.push(String(extraContext.conceptTitle));
        if (extraContext?.explanation) parts.push(String(extraContext.explanation));
        if (extraContext?.code) parts.push(`Code example: ${extraContext.code}`);
        if (extraContext?.takeaway) parts.push(`Key takeaway: ${extraContext.takeaway}`);
        break;
      case 'MISSION_SUMMARY':
        parts.push('Mission Summary.');
        if (extraContext?.title) parts.push(`Level: ${extraContext.title}`);
        if (extraContext?.concept) parts.push(`Concept: ${extraContext.concept}`);
        if (extraContext?.objective) parts.push(`Objective: ${extraContext.objective}`);
        if (extraContext?.mainAction) parts.push(String(extraContext.mainAction));
        parts.push('Select Start Mission to begin playing.');
        break;
      case 'CHALLENGE':
        parts.push('Coding Challenge.');
        if (extraContext?.title) parts.push(`Mission: ${extraContext.title}`);
        if (extraContext?.concept) parts.push(`Concept: ${extraContext.concept}`);
        if (extraContext?.prompt) parts.push(String(extraContext.prompt));
        if (extraContext?.codeSnippet) parts.push(`Code snippet: ${extraContext.codeSnippet}`);
        if (Array.isArray(extraContext?.options)) {
          parts.push('Answer options:');
          extraContext.options.forEach((opt: any, idx: number) => {
            const letter = String.fromCharCode(65 + idx);
            parts.push(`Option ${letter}: ${opt.label || opt.simplifiedLabel}`);
          });
        }
        if (extraContext?.tutorHint) {
          parts.push(`Byte Tutor Hint: ${extraContext.tutorHint}`);
        }
        if (extraContext?.feedback) {
          parts.push(`Submission feedback: ${extraContext.feedback}`);
        }
        break;
      case 'PROGRESS_REPORT':
        parts.push(
          `Student Progress Report. Current level ${extraContext?.currentLevelId ?? 1} in ${extraContext?.currentWorldName ?? 'Coding Maze'}. Overall completion ${extraContext?.overallProgressPct ?? 0} percent: ${extraContext?.completedCount ?? 0} of ${extraContext?.totalMissions ?? 22} missions completed.`
        );
        if (extraContext?.worldSummary) {
          parts.push(`World progress: ${String(extraContext.worldSummary)}`);
        }
        if (extraContext?.achievementsSummary) {
          parts.push(`Achievements and streak: ${String(extraContext.achievementsSummary)}`);
        }
        if (extraContext?.masteredSummary) {
          parts.push(`Mastered and focus concepts: ${String(extraContext.masteredSummary)}`);
        }
        if (extraContext?.recentResultsSummary) {
          parts.push(`Recent mission results: ${String(extraContext.recentResultsSummary)}`);
        }
        if (extraContext?.recommendedSummary) {
          parts.push(`Next recommended mission: ${String(extraContext.recommendedSummary)}`);
        }
        break;
      case 'HOW_TO_PLAY':
        parts.push('How to Play Guide. Learn keyboard navigation, coding challenges, and Byte tutor tips.');
        break;
      case 'SETTINGS':
        parts.push('Settings and Accessibility Preferences.');
        break;
      default:
        if (typeof document !== 'undefined') {
          const main = document.getElementById('main-content') || document.body;
          const text = main.innerText || main.textContent || '';
          parts.push(text.slice(0, 800));
        }
        break;
    }

    this.sections = parts.filter(Boolean);
    this.currentSectionIndex = 0;

    const fullText = this.sections.join('. ');
    return this.speak(fullText);
  }
}

export const voiceReader = new VoiceReaderService();
