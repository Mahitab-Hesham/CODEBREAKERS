import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { resolvePaceTiming } from '../engine/accessibilityPreferences';
import type { ByteEmotion, LearningPace } from '../types/game';

interface TriggerEmotionOptions {
  message?: string | null;
  durationMs?: number | null;
  silentAnnouncement?: boolean;
}

interface ByteEmotionContextValue {
  emotion: ByteEmotion;
  message: string | null;
  eventId: number;
  announcement: string | null;
  announcementId: number;
  triggerEmotion: (emotion: ByteEmotion, options?: TriggerEmotionOptions) => void;
  resetEmotion: () => void;
  dismissMessage: () => void;
}

export const BYTE_EMOTION_LABELS: Record<ByteEmotion, string> = {
  IDLE: 'Byte is standing by',
  HAPPY: 'Byte looks happy',
  EXCITED: 'Byte is excited',
  SAD: 'Byte looks supportive',
  THINKING: 'Byte is thinking',
  CURIOUS: 'Byte is curious',
  CELEBRATING: 'Byte is celebrating',
  PROUD: 'Byte looks proud',
};

export function formatByteAnnouncement(
  emotion: ByteEmotion,
  message?: string | null
): string | null {
  if (emotion === 'IDLE') return null;
  const stateLabel = BYTE_EMOTION_LABELS[emotion];
  const cleanMsg = message?.trim();
  if (!cleanMsg) return `${stateLabel}.`;
  return `${stateLabel}: ${cleanMsg}`;
}

const DEFAULT_DURATIONS: Record<ByteEmotion, number | null> = {
  IDLE: null,
  HAPPY: 3400,
  EXCITED: 2800,
  SAD: 3200,
  THINKING: 3800,
  CURIOUS: 3200,
  CELEBRATING: 4200,
  PROUD: 4400,
};

const DEFAULT_MESSAGES: Record<ByteEmotion, string | null> = {
  IDLE: null,
  HAPPY: 'Ready for another coding adventure!',
  EXCITED: 'Awesome! You got it right!',
  SAD: "Oops! Not quite. Let's try again together!",
  THINKING: "Hmm... Let's approach this differently.",
  CURIOUS: "Need a hint? I've got an idea!",
  CELEBRATING: "LEVEL COMPLETED! You're getting stronger!",
  PROUD: "I'm proud of you, Codebreaker!",
};

const ByteEmotionContext = createContext<ByteEmotionContextValue | null>(null);

export function ByteEmotionProvider({
  children,
  learningPace = 'standard',
}: {
  children: ReactNode;
  learningPace?: LearningPace;
}) {
  const [emotion, setEmotion] = useState<ByteEmotion>('IDLE');
  const [message, setMessage] = useState<string | null>(null);
  const [eventId, setEventId] = useState(0);
  const [announcement, setAnnouncement] = useState<string | null>(null);
  const [announcementId, setAnnouncementId] = useState(0);
  const revertTimerRef = useRef<number | null>(null);
  const lastAnnouncedKeyRef = useRef<string>('');
  const lastAnnouncedAtRef = useRef<number>(0);

  const clearRevertTimer = useCallback(() => {
    if (revertTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(revertTimerRef.current);
      revertTimerRef.current = null;
    }
  }, []);

  const resetEmotion = useCallback(() => {
    clearRevertTimer();
    setEmotion('IDLE');
    setMessage(null);
    setAnnouncement(null);
  }, [clearRevertTimer]);

  const dismissMessage = useCallback(() => {
    clearRevertTimer();
    setEmotion('IDLE');
    setMessage(null);
  }, [clearRevertTimer]);

  const triggerEmotion = useCallback(
    (nextEmotion: ByteEmotion, options?: TriggerEmotionOptions) => {
      clearRevertTimer();
      const resolvedMessage =
        options?.message !== undefined
          ? options.message
          : DEFAULT_MESSAGES[nextEmotion];

      setEmotion(nextEmotion);
      setMessage(resolvedMessage);
      setEventId((prev) => prev + 1);

      const formatted = formatByteAnnouncement(nextEmotion, resolvedMessage);
      if (formatted && !options?.silentAnnouncement) {
        const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const dedupeKey = `${nextEmotion}:${resolvedMessage ?? ''}`;
        if (
          dedupeKey !== lastAnnouncedKeyRef.current ||
          now - lastAnnouncedAtRef.current >= 1500
        ) {
          lastAnnouncedKeyRef.current = dedupeKey;
          lastAnnouncedAtRef.current = now;
          setAnnouncement(formatted);
          setAnnouncementId((prev) => prev + 1);
        }
      }

      const rawDuration =
        options?.durationMs !== undefined
          ? options.durationMs
          : DEFAULT_DURATIONS[nextEmotion];
      const duration = resolvePaceTiming(rawDuration, learningPace);

      if (
        duration !== null &&
        duration > 0 &&
        nextEmotion !== 'IDLE' &&
        typeof window !== 'undefined'
      ) {
        revertTimerRef.current = window.setTimeout(() => {
          revertTimerRef.current = null;
          setEmotion('IDLE');
          setMessage(null);
        }, duration);
      }
    },
    [clearRevertTimer, learningPace]
  );

  useEffect(() => {
    return () => {
      clearRevertTimer();
    };
  }, [clearRevertTimer]);

  const value = useMemo(
    () => ({
      emotion,
      message,
      eventId,
      announcement,
      announcementId,
      triggerEmotion,
      resetEmotion,
      dismissMessage,
    }),
    [
      emotion,
      message,
      eventId,
      announcement,
      announcementId,
      triggerEmotion,
      resetEmotion,
      dismissMessage,
    ]
  );

  return (
    <ByteEmotionContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-byte-announcement-id={announcementId}
        className="sr-only"
      >
        {announcement ?? ''}
      </div>
    </ByteEmotionContext.Provider>
  );
}

export function useByteEmotion(): ByteEmotionContextValue {
  const ctx = useContext(ByteEmotionContext);
  if (!ctx) {
    throw new Error('useByteEmotion must be used within a ByteEmotionProvider');
  }
  return ctx;
}

export function useByteEmotionSafe(): ByteEmotionContextValue | null {
  return useContext(ByteEmotionContext);
}

export function getDisplayFirstName(fullName?: string | null): string {
  const trimmed = fullName?.trim();
  if (!trimmed) return 'Codebreaker';
  return trimmed.split(/\s+/)[0] || trimmed;
}
