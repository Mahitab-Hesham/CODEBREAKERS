import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  Layers,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import {
  createCodeBuilderScene,
  type CodeBuilderBlockInput,
  type CodeBuilderDragStatus,
  type CodeBuilderSceneController,
} from '../../three/createCodeBuilderScene';
import { getBlockStyleMeta } from '../../three/codeBlockHelpers';

export interface CodeBuilderBlockEntry extends CodeBuilderBlockInput {
  isCollected: boolean;
  isInSolution: boolean;
}

interface CodeBuilder3DProps {
  availableBlocks: CodeBuilderBlockEntry[];
  solutionBlocks: CodeBuilderBlockInput[];
  totalRequiredSlots: number;
  executionStatus: 'idle' | 'success' | 'error';
  incorrectIndices: number[];
  reducedMotion: boolean;
  ambientGlow: boolean;
  screenReaderSupport: boolean;
  onAddBlock: (blockId: string) => void;
  onSelectIndex: (index: number | null) => void;
  selectedIndex: number | null;
  onReorderBlocks: (fromIndex: number, toIndex: number) => void;
  onMoveStep: (index: number, direction: 'up' | 'down') => void;
  onRemoveAtIndex: (index: number) => void;
}

export function CodeBuilder3D({
  availableBlocks,
  solutionBlocks,
  totalRequiredSlots,
  executionStatus,
  incorrectIndices,
  reducedMotion,
  ambientGlow,
  screenReaderSupport,
  onAddBlock,
  onSelectIndex,
  selectedIndex,
  onReorderBlocks,
  onMoveStep,
  onRemoveAtIndex,
}: CodeBuilder3DProps) {
  const stageMountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<CodeBuilderSceneController | null>(null);
  const [use2DAccessible, setUse2DAccessible] = useState<boolean>(screenReaderSupport);
  const [dragStatus, setDragStatus] = useState<CodeBuilderDragStatus>({
    draggingIndex: null,
    targetSlotIndex: null,
    willRemove: false,
  });

  // Sync callbacks via refs so WebGL scene mounts once and never tears down on reorder/selection
  const callbacksRef = useRef({
    onSelectIndex,
    onReorderBlocks,
    onRemoveAtIndex,
  });
  callbacksRef.current = {
    onSelectIndex,
    onReorderBlocks,
    onRemoveAtIndex,
  };

  useEffect(() => {
    if (screenReaderSupport) {
      setUse2DAccessible(true);
    }
  }, [screenReaderSupport]);

  // Mount single persistent 3D Code Builder WebGL scene when in 3D mode
  useEffect(() => {
    if (use2DAccessible) return;
    const container = stageMountRef.current;
    if (!container) return;

    const controller = createCodeBuilderScene(
      container,
      {
        blocks: solutionBlocks,
        totalRequiredSlots,
        selectedIndex,
        executionStatus,
        incorrectIndices,
        reducedMotion,
        ambientGlow,
      },
      {
        onSelectIndex: (idx) => callbacksRef.current.onSelectIndex(idx),
        onReorder: (from, to) => callbacksRef.current.onReorderBlocks(from, to),
        onRemoveIndex: (idx) => callbacksRef.current.onRemoveAtIndex(idx),
        onDragStatusChange: (status) => setDragStatus(status),
      }
    );
    controllerRef.current = controller;

    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
    // Intentionally only re-create when toggling 2D/3D mode; state updates run in-place below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [use2DAccessible]);

  // Push block, selection, and execution state updates into the living 3D scene in-place
  useEffect(() => {
    controllerRef.current?.updateState({
      blocks: solutionBlocks,
      totalRequiredSlots,
      selectedIndex,
      executionStatus,
      incorrectIndices,
      reducedMotion,
      ambientGlow,
    });
  }, [
    solutionBlocks,
    totalRequiredSlots,
    selectedIndex,
    executionStatus,
    incorrectIndices,
    reducedMotion,
    ambientGlow,
  ]);

  const selectedBlock =
    selectedIndex !== null && solutionBlocks[selectedIndex] ? solutionBlocks[selectedIndex] : null;

  return (
    <div className="space-y-4">
      {/* Builder Mode Toggle + Camera Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#C5C8CE]">
          <span className="inline-flex items-center gap-1 rounded-md border border-[#0076AD]/50 bg-[#0076AD]/20 px-2 py-0.5 text-[#7DD3FC]">
            VAR
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#8064C9]/50 bg-[#8064C9]/20 px-2 py-0.5 text-[#DDD6FE]">
            IF
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#38BDF8]/50 bg-[#38BDF8]/20 px-2 py-0.5 text-[#E0F2FE]">
            ACT
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#269C91]/50 bg-[#269C91]/20 px-2 py-0.5 text-[#99F6E4]">
            FN
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-[#C65F68]/50 bg-[#C65F68]/20 px-2 py-0.5 text-[#FFE4E6]">
            CHECK
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!use2DAccessible && (
            <button
              type="button"
              onClick={() => controllerRef.current?.resetCamera()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#C5C8CE]/20 bg-[#171A20] px-2.5 py-1 text-xs font-semibold text-[#C5C8CE] hover:border-[#0076AD] hover:text-[#FFFFFF] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset View</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.play('toggle');
              setUse2DAccessible((prev) => !prev);
            }}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#0076AD]/45 bg-[#171A20] px-3 py-1 text-xs font-semibold text-[#7DD3FC] hover:border-[#38BDF8] hover:text-[#FFFFFF] cursor-pointer"
          >
            {use2DAccessible ? (
              <>
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                <span>3D Puzzle View</span>
              </>
            ) : (
              <>
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>2D Accessible View</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive 3D Interlocking Puzzle Viewport OR 2D Accessible Fallback */}
      {!use2DAccessible ? (
        <div className="relative overflow-hidden rounded-xl border border-[#0076AD]/40 bg-[#131720]">
          <div
            ref={stageMountRef}
            aria-label="Interactive 3D Interlocking Code Builder Canvas"
            className="h-[320px] w-full"
          />

          {solutionBlocks.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
              <div className="rounded-xl border border-[#0076AD]/40 bg-[#171A20]/92 px-5 py-3.5">
                <p className="text-xs font-semibold text-[#FFFFFF]">
                  Collect blocks in the 3D world, then click them below to snap into the 3D puzzle.
                </p>
                <p className="mt-1 text-[11px] text-[#C5C8CE]">
                  Target blocks needed: {totalRequiredSlots} statements in top-to-bottom order.
                </p>
              </div>
            </div>
          )}

          {/* Live Drag/Snap Guidance Strip */}
          {dragStatus.draggingIndex !== null ? (
            <div
              role="status"
              aria-live="polite"
              className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
                dragStatus.willRemove
                  ? 'border-[#C65F68] bg-[#171A20]/95 text-[#FFE4E6]'
                  : 'border-[#38BDF8] bg-[#171A20]/95 text-[#E0F2FE]'
              }`}
            >
              {dragStatus.willRemove
                ? 'Release outside pedestal to return block to inventory'
                : dragStatus.targetSlotIndex !== null
                ? `Snap into Step #${dragStatus.targetSlotIndex + 1}`
                : 'Drag toward a puzzle slot'}
            </div>
          ) : (
            solutionBlocks.length > 0 && (
              <div className="pointer-events-none absolute bottom-2.5 left-3 rounded-md bg-[#171A20]/85 px-2.5 py-1 text-[11px] text-[#C5C8CE]">
                Click a 3D block to select, drag to snap/reorder, or drag off-pedestal to remove.
              </div>
            )
          )}
        </div>
      ) : (
        <div
          role="region"
          aria-label="2D Accessible Code Sequence Builder"
          className="min-h-[220px] space-y-2 rounded-xl border border-[#0076AD]/45 bg-[#171A20] p-3 font-mono text-xs"
        >
          {solutionBlocks.length === 0 ? (
            <p className="py-12 text-center text-[#C5C8CE]/70 italic">
              Collect code blocks in the 3D world, then activate blocks below to place them here.
            </p>
          ) : (
            solutionBlocks.map((block, index) => {
              const style = getBlockStyleMeta(block.text, block.isCorrect, true);
              const isSelected = selectedIndex === index;
              const isFlagged =
                (executionStatus === 'error' &&
                  (incorrectIndices.includes(index) || !block.isCorrect)) ||
                !block.isCorrect;

              return (
                <div
                  key={block.id}
                  onClick={() => onSelectIndex(isSelected ? null : index)}
                  style={{ borderLeftColor: isFlagged ? '#C65F68' : style.color }}
                  className={`flex items-center justify-between gap-2 rounded-lg border border-l-4 px-3 py-2 transition-colors ${
                    isSelected
                      ? 'border-[#38BDF8] bg-[#0076AD]/20'
                      : 'border-[#C5C8CE]/20 bg-[#1D2129]'
                  }`}
                >
                  <span className="font-bold text-[#7DD3FC]">{index + 1}.</span>
                  <span
                    style={{ backgroundColor: `${(isFlagged ? '#C65F68' : style.color)}33` }}
                    className="rounded px-1.5 py-0.5 text-[10px] font-bold text-[#FFFFFF]"
                  >
                    {isFlagged ? 'CHECK' : style.shortTag}
                  </span>
                  <span className="flex-1 truncate text-[#FFFFFF]">{block.text}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveStep(index, 'up');
                      }}
                      disabled={index === 0}
                      aria-label={`Move step ${index + 1} up`}
                      className="min-h-8 min-w-8 rounded border border-[#C5C8CE]/20 p-1.5 text-[#C5C8CE] hover:text-[#FFFFFF] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveStep(index, 'down');
                      }}
                      disabled={index === solutionBlocks.length - 1}
                      aria-label={`Move step ${index + 1} down`}
                      className="min-h-8 min-w-8 rounded border border-[#C5C8CE]/20 p-1.5 text-[#C5C8CE] hover:text-[#FFFFFF] disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveAtIndex(index);
                      }}
                      aria-label={`Remove step ${index + 1}`}
                      className="min-h-8 min-w-8 rounded border border-[#C65F68]/40 p-1.5 text-[#FDA4AF] hover:bg-[#C65F68]/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Selected Block Action Bar (works seamlessly with 3D selection & keyboard navigation) */}
      {selectedBlock && selectedIndex !== null && (
        <div
          aria-label="Selected block controls"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#38BDF8]/50 bg-[#171A20] px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono font-bold text-[#38BDF8]">Step {selectedIndex + 1}:</span>
            <code className="truncate font-mono text-[#FFFFFF]">{selectedBlock.text}</code>
            {!selectedBlock.isCorrect && (
              <span className="rounded border border-[#C65F68]/60 bg-[#C65F68]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FFE4E6]">
                Possible Distractor
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onMoveStep(selectedIndex, 'up')}
              disabled={selectedIndex === 0}
              aria-label="Move selected block earlier"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C5C8CE]/25 bg-[#1D2129] px-2.5 py-1 font-semibold text-[#FFFFFF] hover:border-[#38BDF8] disabled:opacity-35 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Up</span>
            </button>
            <button
              type="button"
              onClick={() => onMoveStep(selectedIndex, 'down')}
              disabled={selectedIndex === solutionBlocks.length - 1}
              aria-label="Move selected block later"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C5C8CE]/25 bg-[#1D2129] px-2.5 py-1 font-semibold text-[#FFFFFF] hover:border-[#38BDF8] disabled:opacity-35 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Down</span>
            </button>
            <button
              type="button"
              onClick={() => onRemoveAtIndex(selectedIndex)}
              aria-label="Remove selected block"
              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#C65F68]/60 bg-[#C65F68]/20 px-2.5 py-1 font-semibold text-[#FFE4E6] hover:bg-[#C65F68]/35 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      )}

      {/* Collected Blocks Inventory Dock */}
      <div>
        <div className="flex items-center justify-between text-xs">
          <p className="font-semibold text-[#FFFFFF]">Collected Blocks Dock:</p>
          <span className="font-mono text-[11px] text-[#C5C8CE]">
            Placed {solutionBlocks.length} / {totalRequiredSlots} required
          </span>
        </div>
        <div className="mt-2 flex max-h-36 flex-wrap gap-2 overflow-y-auto rounded-xl border border-[#C5C8CE]/15 bg-[#171A20] p-2.5">
          {availableBlocks.map((block) => {
            const style = getBlockStyleMeta(block.text, block.isCorrect, true);
            const borderHex = block.isCorrect ? style.color : '#C65F68';
            return (
              <button
                key={block.id}
                type="button"
                disabled={!block.isCollected || block.isInSolution}
                onClick={() => onAddBlock(block.id)}
                style={{
                  borderColor: block.isCollected ? `${borderHex}AA` : undefined,
                  backgroundColor:
                    block.isCollected && !block.isInSolution ? `${borderHex}26` : undefined,
                }}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium transition-colors ${
                  !block.isCollected
                    ? 'border-dashed border-[#C5C8CE]/20 bg-[#1D2129]/40 text-[#C5C8CE]/45 cursor-not-allowed'
                    : block.isInSolution
                    ? 'bg-[#1D2129]/70 text-[#C5C8CE]/75 opacity-70 cursor-default'
                    : 'text-[#FFFFFF] hover:brightness-110 cursor-pointer'
                }`}
              >
                {block.isInSolution ? (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
                ) : (
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span
                  style={{ color: block.isCollected ? style.accent : undefined }}
                  className="text-[10px] font-bold"
                >
                  {style.shortTag}
                </span>
                <span>{block.text}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
