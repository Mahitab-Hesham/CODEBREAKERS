import { motion } from 'motion/react';
import { ArrowRight, Bug, Compass, RotateCcw, Sparkles } from 'lucide-react';
import { ByteMascot } from '../common/ByteMascot';
import { CONCEPT_LABELS, WORLDS } from '../../data/worldsAndChallenges';
import { soundEngine } from '../../audio/soundEngine';
import type { ConceptId, PlacementResult } from '../../types/game';

interface PlacementResultsScreenProps {
  result: PlacementResult;
  reducedMotion: boolean;
  simplifiedInstructions?: boolean;
  onEnterMaze: () => void;
  onRetake: () => void;
}

const CONCEPTS: ConceptId[] = ['variables', 'conditions', 'loops', 'functions'];

export function PlacementResultsScreen({
  result,
  reducedMotion,
  simplifiedInstructions = false,
  onEnterMaze,
  onRetake,
}: PlacementResultsScreenProps) {
  const startWorld =
    WORLDS.find((w) => w.id === result.recommendedWorldId) ?? WORLDS[0];
  const unattemptedSet = new Set(result.unattemptedConcepts ?? []);
  const tierLabel = result.placementLevel ?? result.recommendedStartingDifficulty;

  return (
    <motion.main
      id="main-content"
      tabIndex={-1}
      initial={{ opacity: 0, y: reducedMotion ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: reducedMotion ? 0 : -12 }}
      transition={{ duration: reducedMotion ? 0.15 : 0.35 }}
      className="relative z-10 mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-6 py-10 sm:px-10 focus:outline-none"
    >
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <span className="font-display text-sm font-bold tracking-[0.14em] text-[#0076AD]">
          PLACEMENT DIAGNOSTIC COMPLETE
        </span>

        <button
          type="button"
          onClick={() => {
            soundEngine.play('click');
            onRetake();
          }}
          onMouseEnter={() => soundEngine.play('hover')}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#C5C8CE]/20 bg-[#1D2129]/90 px-4 py-2 text-xs font-semibold text-[#C5C8CE] transition-colors hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[#0076AD]" aria-hidden="true" />
          <span>Retake Assessment</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Overall Placement & Byte Message */}
        <section className="flex flex-col items-center justify-between rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 text-center sm:p-8 lg:col-span-5">
          <ByteMascot
            size="lg"
            floating
            reducedMotion={reducedMotion}
            showHalo
          />

          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wider text-[#0076AD]">
              Placement Level · {tierLabel}
            </p>
            <p className="mt-1 font-display text-5xl font-bold tabular-nums text-[#FFFFFF]">
              {result.overallScore}%
            </p>
            <p className="mt-2 text-sm text-[#C5C8CE]">
              Recommended Path:{' '}
              <span className="font-semibold text-[#FFFFFF]">
                {result.recommendedStartingDifficulty}
              </span>
            </p>
            {typeof result.codeTracingScore === 'number' && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/35 bg-[#0076AD]/15 px-3 py-1 text-xs font-semibold text-[#7DD3FC]">
                <Bug className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Code Tracing &amp; Error Detection: {result.codeTracingScore}%</span>
              </p>
            )}
          </div>

          <div className="mt-6 w-full rounded-xl border border-[#0076AD]/35 bg-[#171A20] p-4 text-left">
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#0076AD]">
              <Compass className="h-4 w-4" aria-hidden="true" />
              <span>Personalized Maze Entry Point</span>
            </p>
            <p className="mt-1.5 font-display text-lg font-bold text-[#FFFFFF]">
              {startWorld.code}: {startWorld.name} · Level{' '}
              {result.recommendedStartingLevel}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#C5C8CE]">
              {result.recommendedLearningPath}
            </p>
          </div>
        </section>

        {/* Right: Concept Breakdown & Strengths / Weaknesses */}
        <section className="flex flex-col justify-between rounded-2xl border border-[#C5C8CE]/15 bg-[#1D2129]/92 p-6 sm:p-8 lg:col-span-7">
          <div>
            <h1
              className="font-display text-2xl font-bold text-[#FFFFFF] sm:text-3xl"
              style={{ textWrap: 'balance' }}
            >
              Your Coding Profile
            </h1>
            <p className="mt-1.5 text-sm text-[#C5C8CE]">
              {simplifiedInstructions
                ? 'Your starting scores from the quick quiz. Click Enter Coding Maze below to begin!'
                : 'Weighted concept profile calculated directly from your placement responses and tracing checks.'}
            </p>

            {/* Concept Score Bars */}
            <div className="mt-6 space-y-4">
              {CONCEPTS.map((concept) => {
                const isUnattempted = unattemptedSet.has(concept);
                const score = result.conceptScores[concept];
                return (
                  <div key={concept}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-semibold text-[#FFFFFF]">
                        {CONCEPT_LABELS[concept]}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#C5C8CE]">
                        {isUnattempted ? 'Not tested' : `${score}%`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#171A20]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          isUnattempted ? 'bg-[#374151]' : 'bg-[#0076AD]'
                        }`}
                        style={{
                          width: isUnattempted ? '0%' : `${Math.max(4, score)}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Strengths vs Focus Areas vs Unattempted */}
            <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#C5C8CE]/12 pt-6 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#0076AD]">
                  Strongest Concepts
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#FFFFFF]">
                  {result.strongestConcepts.length > 0
                    ? result.strongestConcepts
                        .map((c) => CONCEPT_LABELS[c])
                        .join(' · ')
                    : 'Ready to build together'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold tracking-wider text-[#C5C8CE]">
                  Focus Areas
                </p>
                <p className="mt-1.5 text-sm font-medium text-[#FFFFFF]">
                  {result.weakestConcepts.length > 0
                    ? result.weakestConcepts
                        .map((c) => CONCEPT_LABELS[c])
                        .join(' · ')
                    : 'Balanced across tested topics'}
                </p>
              </div>
            </div>

            {result.unattemptedConcepts && result.unattemptedConcepts.length > 0 && (
              <p className="mt-4 rounded-xl border border-[#C5C8CE]/12 bg-[#171A20]/70 px-3.5 py-2.5 text-xs text-[#C5C8CE]">
                Unattempted in this session (not marked weak):{' '}
                <span className="font-semibold text-[#FFFFFF]">
                  {result.unattemptedConcepts
                    .map((c) => CONCEPT_LABELS[c])
                    .join(' · ')}
                </span>
              </p>
            )}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-end gap-4 border-t border-[#C5C8CE]/12 pt-6">
            <motion.button
              type="button"
              onClick={() => {
                soundEngine.play('start');
                onEnterMaze();
              }}
              onMouseEnter={() => soundEngine.play('hover')}
              whileHover={reducedMotion ? undefined : { scale: 1.02 }}
              whileTap={reducedMotion ? undefined : { scale: 0.98 }}
              className="inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[#0076AD] px-7 py-3 font-display text-sm font-bold tracking-wider text-[#FFFFFF] shadow-[0_8px_24px_rgba(0,118,173,0.4)] transition-colors hover:bg-[#0088C7] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                Enter Coding Maze (Level {result.recommendedStartingLevel})
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </motion.button>
          </div>
        </section>
      </div>
    </motion.main>
  );
}
