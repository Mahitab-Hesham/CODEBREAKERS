import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Flag,
  Lightbulb,
  Trophy,
  Volume2,
  X,
} from 'lucide-react';
import {
  soundEngine,
  type SoundCaptionCategory,
  type SoundCaptionEvent,
} from '../../audio/soundEngine';
import { resolvePaceTiming } from '../../engine/accessibilityPreferences';
import type { LearningPace } from '../../types/game';

export interface SoundCaptionOverlayProps {
  enabled: boolean;
  reducedMotion: boolean;
  learningPace?: LearningPace;
  displayDurationMs?: number;
  initialCaption?: SoundCaptionEvent | null;
}

interface CaptionVisualConfig {
  badge: string;
  icon: typeof CheckCircle2;
  accentClass: string;
  containerClass: string;
}

export const CAPTION_VISUALS: Record<SoundCaptionCategory, CaptionVisualConfig> = {
  correct: {
    badge: 'CORRECT',
    icon: CheckCircle2,
    accentClass: 'text-[#4ADE80]',
    containerClass: 'border-[#22C55E]/60 bg-[#1D2129]/95',
  },
  incorrect: {
    badge: 'TRY AGAIN',
    icon: AlertCircle,
    accentClass: 'text-[#FBBF24]',
    containerClass: 'border-[#F59E0B]/60 bg-[#1D2129]/95',
  },
  hint: {
    badge: 'HINT',
    icon: Lightbulb,
    accentClass: 'text-[#38BDF8]',
    containerClass: 'border-[#0076AD]/75 bg-[#1D2129]/95',
  },
  missionComplete: {
    badge: 'MISSION CLEAR',
    icon: Flag,
    accentClass: 'text-[#4ADE80]',
    containerClass: 'border-[#22C55E]/70 bg-[#1D2129]/95',
  },
  achievement: {
    badge: 'ACHIEVEMENT',
    icon: Trophy,
    accentClass: 'text-[#FDE047]',
    containerClass: 'border-[#EAB308]/70 bg-[#1D2129]/95',
  },
  notification: {
    badge: 'NOTICE',
    icon: Bell,
    accentClass: 'text-[#38BDF8]',
    containerClass: 'border-[#0076AD]/65 bg-[#1D2129]/95',
  },
};

export function SoundCaptionBanner({
  caption,
  reducedMotion,
  onDismiss,
}: {
  caption: SoundCaptionEvent;
  reducedMotion: boolean;
  onDismiss?: () => void;
}) {
  const config = CAPTION_VISUALS[caption.category] ?? CAPTION_VISUALS.notification;
  const Icon = config.icon;

  return (
    <motion.div
      key={caption.id}
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
      animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.2 }}
      className={`pointer-events-none flex w-full max-w-sm items-start gap-3 rounded-xl border-2 px-4 py-3 shadow-[0_14px_34px_rgba(0,0,0,0.6)] backdrop-blur-md ${config.containerClass}`}
    >
      <div className={`mt-0.5 shrink-0 ${config.accentClass}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#C5C8CE]" aria-hidden="true" />
          <span className={`font-mono text-[11px] font-bold tracking-wider ${config.accentClass}`}>
            {config.badge}
          </span>
        </div>
        <p className="mt-0.5 text-sm font-semibold leading-snug text-[#FFFFFF]">
          {caption.text}
        </p>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss sound caption"
          className="pointer-events-auto -mr-1 -mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#C5C8CE] transition-colors hover:border-[#C5C8CE]/30 hover:text-[#FFFFFF] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </motion.div>
  );
}

export function SoundCaptionOverlay({
  enabled,
  reducedMotion,
  learningPace = 'standard',
  displayDurationMs = 4000,
  initialCaption = null,
}: SoundCaptionOverlayProps) {
  const [captions, setCaptions] = useState<SoundCaptionEvent[]>(() =>
    enabled && initialCaption ? [initialCaption] : []
  );
  const timersRef = useRef<Map<number, number>>(new Map());

  const clearAllTimers = () => {
    if (typeof window === 'undefined') {
      timersRef.current.clear();
      return;
    }
    timersRef.current.forEach((timerId) => {
      window.clearTimeout(timerId);
    });
    timersRef.current.clear();
  };

  const dismissCaption = (id: number) => {
    const existingTimer = timersRef.current.get(id);
    if (existingTimer !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(existingTimer);
      timersRef.current.delete(id);
    }
    setCaptions((prev) => prev.filter((item) => item.id !== id));
  };

  useEffect(() => {
    if (!enabled) {
      clearAllTimers();
      setCaptions([]);
      return;
    }

    const unsubscribe = soundEngine.subscribeCaptions((event) => {
      setCaptions((prev) => {
        const filtered = prev.filter((item) => item.id !== event.id);
        const next = [...filtered, event];
        if (next.length > 2) {
          const evicted = next.slice(0, next.length - 2);
          evicted.forEach((oldItem) => {
            const oldTimer = timersRef.current.get(oldItem.id);
            if (oldTimer !== undefined && typeof window !== 'undefined') {
              window.clearTimeout(oldTimer);
              timersRef.current.delete(oldItem.id);
            }
          });
          return next.slice(-2);
        }
        return next;
      });

      const effectiveDuration = resolvePaceTiming(displayDurationMs, learningPace);
      if (effectiveDuration !== null && typeof window !== 'undefined') {
        const timerId = window.setTimeout(() => {
          timersRef.current.delete(event.id);
          setCaptions((prev) => prev.filter((item) => item.id !== event.id));
        }, effectiveDuration);
        timersRef.current.set(event.id, timerId);
      }
    });

    return () => {
      clearAllTimers();
      unsubscribe();
    };
  }, [enabled, displayDurationMs, learningPace]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      aria-label="Sound captions"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed right-4 top-16 z-40 flex w-[calc(100%-2rem)] max-w-sm flex-col items-end gap-2 sm:right-6"
    >
      <AnimatePresence>
        {captions.map((caption) => (
          <SoundCaptionBanner
            key={caption.id}
            caption={caption}
            reducedMotion={reducedMotion}
            onDismiss={() => dismissCaption(caption.id)}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
