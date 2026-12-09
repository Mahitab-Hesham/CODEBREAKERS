import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  RotateCcw,
} from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { soundEngine } from '../../audio/soundEngine';

interface ChallengeResultModalProps {
  mode: 'COMPLETION' | 'FAILURE';
  levelId: number;
  levelTitle: string;
  conceptLabel: string;
  reducedMotion: boolean;
  ambientGlow?: boolean;
  nonEssentialMotion?: boolean;
  canProceedNextLevel?: boolean;
  nextLevelId?: number | null;
  onNextLevel?: () => void;
  onReplayLevel?: () => void;
  onRetryLevel?: () => void;
  onStudentProgress: () => void;
  onMissionSummary?: () => void;
}

export function ChallengeResultModal({
  mode,
  levelId,
  levelTitle,
  conceptLabel,
  reducedMotion,
  ambientGlow = true,
  nonEssentialMotion = true,
  canProceedNextLevel = false,
  nextLevelId = null,
  onNextLevel,
  onReplayLevel,
  onRetryLevel,
  onStudentProgress,
  onMissionSummary,
}: ChallengeResultModalProps) {
  const isCompletion = mode === 'COMPLETION';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="challenge-result-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0D1016]/82 p-4 sm:p-6"
    >
      <motion.div
        initial={{ opacity: 0, scale: reducedMotion ? 1 : 0.96, y: reducedMotion ? 0 : 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: reducedMotion ? 1 : 0.96 }}
        transition={{ duration: reducedMotion ? 0.1 : 0.22 }}
        className={`w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border bg-[#171A20] p-5 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.85)] ${
          isCompletion ? 'border-[#22C55E]/60' : 'border-[#0076AD]/65'
        }`}
      >
        <div className="flex flex-col items-center text-center">
          <ByteMascot
            size="md"
            emotion={isCompletion ? 'CELEBRATING' : 'THINKING'}
            floating={nonEssentialMotion}
            reducedMotion={reducedMotion}
            showHalo={ambientGlow}
            ambientGlow={ambientGlow}
            nonEssentialMotion={nonEssentialMotion}
          />

          <p
            className={`mt-4 font-mono text-xs font-bold uppercase tracking-widest ${
              isCompletion ? 'text-[#4ADE80]' : 'text-[#38BDF8]'
            }`}
          >
            {isCompletion
              ? `LEVEL ${String(levelId).padStart(2, '0')} CLEARED`
              : `LEVEL ${String(levelId).padStart(2, '0')} · ALL 3 HINTS USED`}
          </p>

          <h2
            id="challenge-result-modal-title"
            className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#FFFFFF] sm:text-3xl"
          >
            {isCompletion ? 'LEVEL COMPLETED!' : 'MISSION NOT COMPLETED'}
          </h2>

          <p className="mt-2.5 text-sm leading-relaxed text-[#E1E4E8]">
            {isCompletion
              ? 'Awesome work! Byte verified your solution and unlocked your next coding milestone.'
              : "You gave this level a strong effort! Let's reset the board or review the mission before trying again."}
          </p>
        </div>

        {/* Summary Metadata Grid */}
        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 rounded-xl border border-[#C5C8CE]/15 bg-[#1D2129]/85 p-3.5 text-left">
          <div>
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Level
            </span>
            <span className="mt-0.5 block text-xs font-bold text-[#FFFFFF] truncate">
              {levelTitle}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Concept
            </span>
            <span className="mt-0.5 block text-xs font-bold text-[#7DD3FC]">
              {conceptLabel}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Status
            </span>
            <span
              className={`mt-0.5 inline-flex items-center gap-1 text-xs font-bold ${
                isCompletion ? 'text-[#4ADE80]' : 'text-[#7DD3FC]'
              }`}
            >
              {isCompletion ? (
                <>
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Completed</span>
                </>
              ) : (
                <span>Try Again Ready</span>
              )}
            </span>
          </div>
        </div>

        {/* Action Buttons (>= 44px touch targets on all viewports) */}
        {isCompletion ? (
          <div className="mt-6 flex flex-col gap-2.5">
            {nextLevelId && canProceedNextLevel && onNextLevel ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onNextLevel();
                }}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-5 py-3 font-display text-sm font-bold text-[#FFFFFF] shadow-[0_10px_28px_rgba(0,118,173,0.45)] hover:bg-[#0088C7] cursor-pointer"
              >
                <span>NEXT LEVEL</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129] px-5 py-3 font-display text-sm font-bold text-[#9CA3AF] opacity-60 cursor-not-allowed"
              >
                <span>{nextLevelId ? 'NEXT LEVEL LOCKED' : 'FINAL LEVEL COMPLETED'}</span>
              </button>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onReplayLevel?.();
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#C5C8CE]/25 bg-[#1D2129] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>REPLAY LEVEL</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onStudentProgress();
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#0076AD]/45 bg-[#0076AD]/15 px-4 py-2.5 text-sm font-semibold text-[#E1E4E8] hover:border-[#38BDF8] hover:text-[#FFFFFF] cursor-pointer"
              >
                <BarChart3 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>STUDENT PROGRESS</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onRetryLevel?.();
              }}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0076AD] px-5 py-3 font-display text-sm font-bold text-[#FFFFFF] shadow-[0_10px_28px_rgba(0,118,173,0.45)] hover:bg-[#0088C7] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>RETRY LEVEL</span>
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onMissionSummary?.();
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#C5C8CE]/25 bg-[#1D2129] px-4 py-2.5 text-sm font-semibold text-[#FFFFFF] hover:border-[#0076AD] cursor-pointer"
              >
                <BookOpen className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>MISSION SUMMARY</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onStudentProgress();
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#0076AD]/45 bg-[#0076AD]/15 px-4 py-2.5 text-sm font-semibold text-[#E1E4E8] hover:border-[#38BDF8] hover:text-[#FFFFFF] cursor-pointer"
              >
                <BarChart3 className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>STUDENT PROGRESS</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
