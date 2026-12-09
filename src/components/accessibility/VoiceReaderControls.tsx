/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Volume2,
  Play,
  Pause,
  Square,
  RotateCcw,
  SkipBack,
  SkipForward,
  Mic,
  X,
  Settings as SettingsIcon,
  VolumeX,
} from 'lucide-react';
import { voiceReader, type ReadingState } from '../../services/voiceReader';
import { soundEngine } from '../../audio/soundEngine';

interface VoiceReaderControlsProps {
  enabled: boolean;
  screenReaderAutoActive?: boolean;
  reducedMotion: boolean;
  currentScreen: string;
  screenContext?: Record<string, unknown>;
  defaultLang?: string;
  defaultRate?: number;
  defaultVoice?: string;
  onEnableReader?: () => void;
  onNavigateSettings?: () => void;
  onUpdatePreferences?: (prefs: {
    voiceReaderEnabled?: boolean;
    voiceReaderLang?: string;
    voiceReaderRate?: number;
    voiceReaderVoiceName?: string;
  }) => void;
}

export function VoiceReaderControls({
  enabled,
  screenReaderAutoActive = false,
  reducedMotion,
  currentScreen,
  screenContext,
  defaultLang = 'en-US',
  defaultRate = 1.0,
  defaultVoice = '',
  onEnableReader,
  onNavigateSettings,
  onUpdatePreferences,
}: VoiceReaderControlsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [state, setState] = useState<ReadingState>('IDLE');
  const [isMuted, setIsMuted] = useState<boolean>(() => voiceReader.isMuted());
  const [lang, setLang] = useState(defaultLang);
  const [rate, setRate] = useState(defaultRate);
  const [selectedVoice, setSelectedVoice] = useState(defaultVoice);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    setLang(defaultLang);
  }, [defaultLang]);

  useEffect(() => {
    setRate(defaultRate);
  }, [defaultRate]);

  useEffect(() => {
    setSelectedVoice(defaultVoice);
  }, [defaultVoice]);

  useEffect(() => {
    const unsubState = voiceReader.subscribeState((s) => setState(s));
    const unsubMute = voiceReader.subscribeMuted((m) => setIsMuted(m));
    setVoices(voiceReader.getAvailableVoices());

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        setVoices(voiceReader.getAvailableVoices());
      };
    }

    return () => {
      unsubState();
      unsubMute();
    };
  }, []);

  useEffect(() => {
    voiceReader.setDefaultRate(rate);
    voiceReader.setDefaultLang(lang);
    voiceReader.setSelectedVoiceName(selectedVoice || null);
  }, [rate, lang, selectedVoice]);

  const handleReadPage = () => {
    soundEngine.play('click');
    voiceReader.readCurrentScreen(currentScreen, screenContext);
  };

  const handleTestVoice = () => {
    soundEngine.play('click');
    const sample =
      lang.startsWith('ar')
        ? 'مرحباً بك في كودبريكرز. قارئ الشاشة يعمل بنجاح.'
        : 'Welcome to Codebreakers. Screen reader test successful.';
    voiceReader.speak(sample, { lang, rate, voiceName: selectedVoice });
  };

  const availableVoicesForLang = voices.filter((v) =>
    v.lang.toLowerCase().startsWith(lang.toLowerCase().split('-')[0])
  );

  return (
    <div
      className={`fixed z-50 flex flex-col items-end ${
        currentScreen === 'CHALLENGE'
          ? 'bottom-20 right-3 sm:bottom-5 sm:right-5'
          : 'bottom-4 right-4 sm:bottom-6 sm:right-6'
      }`}
    >
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ duration: reducedMotion ? 0.1 : 0.2 }}
            className="mb-3 w-[min(21rem,calc(100vw-2rem))] rounded-2xl border border-[#0076AD]/55 bg-[#1D2129]/96 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-[#C5C8CE]/12 pb-3">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[#0076AD]" aria-hidden="true" />
                <span className="font-display text-xs font-bold tracking-wider text-[#FFFFFF]">
                  SCREEN READER CONTROLS
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close voice reader controls"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#C5C8CE] hover:text-[#FFFFFF] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {!enabled ? (
              <div className="mt-4 flex flex-col items-center gap-3 py-3 text-center">
                <p className="text-xs text-[#C5C8CE]">
                  The Built-in Voice Reader is currently disabled in your preferences.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.play('click');
                      onUpdatePreferences?.({ voiceReaderEnabled: true });
                      onEnableReader?.();
                    }}
                    className="rounded-xl bg-[#0076AD] px-4 py-2 text-xs font-bold text-[#FFFFFF] hover:bg-[#0088C7] cursor-pointer"
                  >
                    Enable Voice Reader
                  </button>
                  {onNavigateSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('click');
                        onNavigateSettings();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#C5C8CE]/25 bg-[#171A20] px-3.5 py-2 text-xs font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
                    >
                      <SettingsIcon className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
                      <span>Settings</span>
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Playback & Navigation Controls */}
                <div className="mt-3.5 grid grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleReadPage}
                    title="Read Current Screen"
                    className="inline-flex min-h-10 flex-col items-center justify-center rounded-xl bg-[#0076AD] text-xs font-bold text-[#FFFFFF] hover:bg-[#0088C7] cursor-pointer"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span className="text-[10px]">Read</span>
                  </button>
                  <button
                    type="button"
                    disabled={state !== 'SPEAKING'}
                    onClick={() => voiceReader.pause()}
                    title="Pause"
                    className="inline-flex min-h-10 flex-col items-center justify-center rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 cursor-pointer"
                  >
                    <Pause className="h-4 w-4" aria-hidden="true" />
                    <span className="text-[10px]">Pause</span>
                  </button>
                  <button
                    type="button"
                    disabled={state !== 'PAUSED'}
                    onClick={() => voiceReader.resume()}
                    title="Resume"
                    className="inline-flex min-h-10 flex-col items-center justify-center rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] disabled:opacity-40 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span className="text-[10px]">Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => voiceReader.stop()}
                    title="Stop"
                    className="inline-flex min-h-10 flex-col items-center justify-center rounded-xl border border-red-500/30 bg-red-950/30 text-xs font-semibold text-red-200 hover:border-red-500 cursor-pointer"
                  >
                    <Square className="h-4 w-4" aria-hidden="true" />
                    <span className="text-[10px]">Stop</span>
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => voiceReader.repeat()}
                    title="Repeat Last Speech"
                    className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] text-[11px] font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>Repeat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => voiceReader.readPreviousSection()}
                    title="Read Previous Section"
                    className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] text-[11px] font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    <SkipBack className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => voiceReader.readNextSection()}
                    title="Read Next Section"
                    className="inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border border-[#C5C8CE]/20 bg-[#171A20] text-[11px] font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
                  >
                    <SkipForward className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    <span>Next</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={isMuted}
                    onClick={() => {
                      soundEngine.play('click');
                      voiceReader.setMuted(!isMuted);
                    }}
                    title="Mute or unmute automatic speech without changing your saved Accessibility setting"
                    className={`inline-flex min-h-9 items-center justify-center gap-1 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer ${
                      isMuted
                        ? 'border-[#FBBF24]/50 bg-[#FBBF24]/15 text-[#FDE68A]'
                        : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {isMuted ? (
                      <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" aria-hidden="true" />
                    )}
                    <span>{isMuted ? 'Unmute' : 'Mute'}</span>
                  </button>
                </div>

                {screenReaderAutoActive && (
                  <p className="mt-2.5 rounded-lg border border-[#0076AD]/30 bg-[#0076AD]/10 px-2.5 py-1.5 text-[11px] text-[#7DD3FC]">
                    Auto Screen Reader is enabled from your Accessibility Settings.
                    {isMuted ? ' Speech is muted for this session only.' : ''}
                  </p>
                )}

                {/* Voice & Rate Settings */}
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[#C5C8CE]">Language</label>
                    <div className="mt-1 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setLang('en-US');
                          onUpdatePreferences?.({ voiceReaderLang: 'en-US' });
                        }}
                        className={`flex-1 rounded-lg border py-1.5 font-semibold transition-colors cursor-pointer ${
                          lang.startsWith('en')
                            ? 'border-[#0076AD] bg-[#0076AD]/20 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE]'
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLang('ar-SA');
                          onUpdatePreferences?.({ voiceReaderLang: 'ar-SA' });
                        }}
                        className={`flex-1 rounded-lg border py-1.5 font-semibold transition-colors cursor-pointer ${
                          lang.startsWith('ar')
                            ? 'border-[#0076AD] bg-[#0076AD]/20 text-[#FFFFFF]'
                            : 'border-[#C5C8CE]/20 bg-[#171A20] text-[#C5C8CE]'
                        }`}
                      >
                        العربية
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="vr-rate-select" className="block font-semibold text-[#C5C8CE]">
                      Reading Speed: {rate}x
                    </label>
                    <input
                      id="vr-rate-select"
                      type="range"
                      min={0.5}
                      max={2.0}
                      step={0.25}
                      value={rate}
                      onChange={(e) => {
                        const r = Number(e.target.value);
                        setRate(r);
                        onUpdatePreferences?.({ voiceReaderRate: r });
                      }}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#0076AD]"
                    />
                  </div>

                  {availableVoicesForLang.length > 0 && (
                    <div>
                      <label htmlFor="vr-voice-select" className="block font-semibold text-[#C5C8CE]">
                        Voice
                      </label>
                      <select
                        id="vr-voice-select"
                        value={selectedVoice}
                        onChange={(e) => {
                          setSelectedVoice(e.target.value);
                          onUpdatePreferences?.({ voiceReaderVoiceName: e.target.value });
                        }}
                        className="mt-1 w-full rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-2.5 py-1.5 text-xs text-[#FFFFFF]"
                      >
                        <option value="">Default Voice</option>
                        {availableVoicesForLang.map((v) => (
                          <option key={v.name} value={v.name}>
                            {v.name} ({v.lang})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[10px] text-[#858D99]">
                      Status: {state}
                    </span>
                    <button
                      type="button"
                      onClick={handleTestVoice}
                      className="rounded-lg border border-[#0076AD]/40 bg-[#0076AD]/15 px-3 py-1 text-xs font-semibold text-[#38BDF8] hover:bg-[#0076AD]/25 cursor-pointer"
                    >
                      Test Voice
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => {
          soundEngine.play('click');
          setIsOpen((prev) => !prev);
        }}
        aria-label="Toggle Screen Reader Controls"
        className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-[#0076AD]/55 bg-[#1D2129]/96 px-3.5 py-2.5 sm:px-4 sm:py-3 font-display text-xs font-bold tracking-wider text-[#FFFFFF] shadow-[0_12px_35px_rgba(0,118,173,0.5)] backdrop-blur-md transition-colors hover:border-[#0076AD] hover:bg-[#1D2129] cursor-pointer"
      >
        {isMuted ? (
          <VolumeX className="h-4 w-4 sm:h-5 sm:w-5 text-[#FBBF24]" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4 sm:h-5 sm:w-5 text-[#38BDF8]" aria-hidden="true" />
        )}
        <span className="hidden sm:inline">
          {screenReaderAutoActive
            ? isMuted
              ? 'Reader Muted'
              : 'Reader Active'
            : 'Screen Reader'}
        </span>
        <span className="sm:hidden">Reader</span>
        {state === 'SPEAKING' && !isMuted && (
          <span className="flex h-2 w-2 rounded-full bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]" />
        )}
      </button>
    </div>
  );
}
