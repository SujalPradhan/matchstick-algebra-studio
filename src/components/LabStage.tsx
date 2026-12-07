import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Eye, Sparkles, ShieldAlert, Layers, CheckCircle2, RotateCcw, Camera } from 'lucide-react';
import { PATTERNS, getPatternById } from '../data/patterns';
import type { PatternDefinition, Point2D, StickSegment } from '../types/homework';
import { MatchstickBoard3D, type PartnerCursor } from './MatchstickBoard3D';
import { sound } from '../utils/sound';

interface LabStageProps {
  patternId: PatternDefinition['id'];
  onSelectPattern: (id: PatternDefinition['id']) => void;
  figureN: number;
  onSelectFigure: (n: number) => void;
  placedByFigure: Record<string, string[]>;
  onUpdatePlaced: (key: string, ids: string[], deltaSnaps?: number) => void;
  trapsCleared: Record<string, boolean>;
  onClearTrap: (patternId: string) => void;
  clustersTagged: Record<string, boolean>;
  onTagCluster: (patternId: string) => void;
  onPointerMoveBoard?: (pos: Point2D) => void;
  partnerCursors?: PartnerCursor[];
  onGoToProof: () => void;
}

export const LabStage: React.FC<LabStageProps> = ({
  patternId,
  onSelectPattern,
  figureN,
  onSelectFigure,
  placedByFigure,
  onUpdatePlaced,
  trapsCleared,
  onClearTrap,
  clustersTagged,
  onTagCluster,
  onPointerMoveBoard,
  partnerCursors = [],
  onGoToProof,
}) => {
  const pattern = getPatternById(patternId);
  const [labMode, setLabMode] = useState<'build' | 'trap' | 'cluster'>('build');
  const [cameraPreset, setCameraPreset] = useState<'tilt' | 'top'>('tilt');
  const [bustedTrapIds, setBustedTrapIds] = useState<Record<string, string[]>>({});

  const figKey = `${patternId}:${figureN}`;
  const targetSegments = useMemo(() => pattern.buildFigure(figureN), [pattern, figureN]);
  const fig3Segments = useMemo(() => pattern.buildFigure(3), [pattern]);
  const trapIdsForPattern = useMemo(() => pattern.sharedTrapIdsForFig3(), [pattern]);

  const placedIds = placedByFigure[figKey] || [];
  const placedSet = new Set(placedIds);

  const placedSegments = useMemo(() => {
    if (labMode === 'trap') return fig3Segments;
    if (labMode === 'cluster') return fig3Segments;
    return targetSegments.filter((s) => placedSet.has(s.id));
  }, [labMode, fig3Segments, targetSegments, placedIds]);

  const targetSlots = useMemo(() => {
    if (labMode !== 'build') return [];
    return targetSegments.filter((s) => !placedSet.has(s.id));
  }, [labMode, targetSegments, placedIds]);

  const bustedHere = bustedTrapIds[patternId] || [];
  const remainingTrapSegments = useMemo(() => {
    if (labMode !== 'trap') return [];
    const remainingIds = trapIdsForPattern.filter((id) => !bustedHere.includes(id));
    return fig3Segments.filter((s) => remainingIds.includes(s.id));
  }, [labMode, trapIdsForPattern, bustedHere, fig3Segments]);

  const isFigureComplete = targetSlots.length === 0 && targetSegments.length > 0;
  const isTrapDone = trapsCleared[patternId] || bustedHere.length >= trapIdsForPattern.length;
  const isClusterDone = !!clustersTagged[patternId];

  const handleSnapSlot = (slot: StickSegment) => {
    if (placedSet.has(slot.id)) return;
    sound.playSnap();
    const next = [...placedIds, slot.id];
    onUpdatePlaced(figKey, next, 1);
    if (next.length === targetSegments.length) {
      sound.playSuccess();
      confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
    }
  };

  const handleRemovePlaced = (seg: StickSegment) => {
    if (labMode !== 'build') return;
    onUpdatePlaced(
      figKey,
      placedIds.filter((id) => id !== seg.id),
      0
    );
  };

  const handleBustTrap = (seg: StickSegment) => {
    if (bustedHere.includes(seg.id)) return;
    sound.playPop();
    const next = [...bustedHere, seg.id];
    setBustedTrapIds((prev) => ({ ...prev, [patternId]: next }));
    if (next.length >= trapIdsForPattern.length) {
      sound.playSuccess();
      onClearTrap(patternId);
      confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });
    }
  };

  const handleCompleteRemaining = () => {
    sound.playSuccess();
    onUpdatePlaced(
      figKey,
      targetSegments.map((s) => s.id),
      targetSlots.length
    );
  };

  const handleResetFigure = () => {
    onUpdatePlaced(figKey, [], 0);
  };

  const naiveCountFig3 = 3 * (pattern.d + pattern.c);
  const actualCountFig3 = 3 * pattern.d + pattern.c;

  return (
    <div className="space-y-5">
      {/* Pattern Selector Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {PATTERNS.map((p) => {
          const active = p.id === patternId;
          const built123 = [1, 2, 3].every(
            (n) => (placedByFigure[`${p.id}:${n}`]?.length || 0) === p.buildFigure(n).length
          );
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPattern(p.id)}
              className={`text-left p-2.5 sm:p-3.5 rounded-2xl border-2 transition cursor-pointer ${
                active
                  ? 'bg-white border-slate-800 shadow-md -translate-y-0.5'
                  : 'bg-white/75 border-amber-200/80 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5 sm:gap-2">
                <span
                  className="inline-block w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full shrink-0"
                  style={{ backgroundColor: p.badgeColor }}
                />
                <span className="font-display font-bold text-slate-800 text-sm sm:text-base flex-1 truncate">
                  {p.name}
                </span>
                {built123 && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-1 line-clamp-1">{p.subtitle.split('(')[0]}</p>
            </button>
          );
        })}
      </div>

      {/* Main 3D Lab Card */}
      <div className="bg-white rounded-3xl border-2 border-amber-200/90 shadow-sm p-3 sm:p-4 md:p-5 space-y-3 sm:space-y-4">
        {/* Mode & Figure Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="grid grid-cols-3 sm:flex items-center gap-1 sm:gap-1.5 bg-[#faf6ee] p-1 rounded-xl border border-amber-200">
            <button
              type="button"
              onClick={() => setLabMode('build')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                labMode === 'build'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>1. Snap Figures</span>
            </button>
            <button
              type="button"
              onClick={() => setLabMode('trap')}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                labMode === 'trap'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>2. Bust Trap {isTrapDone ? '✓' : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLabMode('cluster');
                onTagCluster(patternId);
              }}
              className={`flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                labMode === 'cluster'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
              <span>3. +d Clusters {isClusterDone ? '✓' : ''}</span>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCameraPreset((c) => (c === 'tilt' ? 'top' : 'tilt'))}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-[#faf6ee] text-xs font-semibold text-slate-700 hover:bg-amber-100/70 transition cursor-pointer min-h-[36px]"
            >
              <Camera className="w-3.5 h-3.5" />
              {cameraPreset === 'tilt' ? 'Top View' : '3D Desk View'}
            </button>
            {labMode === 'build' && (
              <button
                type="button"
                onClick={handleResetFigure}
                title="Clear this figure"
                className="p-2 rounded-xl border border-amber-200 bg-[#faf6ee] text-slate-600 hover:text-rose-600 transition cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Contextual Challenge Banner */}
        {labMode === 'build' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl bg-teal-50/80 border border-teal-200">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[1, 2, 3, 4, 5].map((n) => {
                  const done =
                    (placedByFigure[`${patternId}:${n}`]?.length || 0) ===
                    pattern.buildFigure(n).length;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => onSelectFigure(n)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer min-h-[34px] ${
                        figureN === n
                          ? 'bg-teal-700 text-white shadow-xs'
                          : done
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-white text-slate-600 border border-teal-200'
                      }`}
                    >
                      Fig {n} {done ? '✓' : ''}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs md:text-sm text-teal-900 font-medium">
                Tap glowing green guides to snap matchsticks! (
                <span className="font-mono-math font-bold">
                  {placedIds.length}/{targetSegments.length}
                </span>{' '}
                placed)
              </p>
            </div>
            {figureN >= 3 && !isFigureComplete && placedIds.length >= 2 && (
              <button
                type="button"
                onClick={handleCompleteRemaining}
                className="w-full sm:w-auto px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition cursor-pointer"
              >
                Snap Remaining ({targetSlots.length})
              </button>
            )}
          </div>
        )}

        {labMode === 'trap' && (
          <div className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-rose-900">
                AI-Proof Trap Check: Bot claims Figure 3 needs {naiveCountFig3} sticks (3 ×{' '}
                {pattern.d + pattern.c})!
              </p>
              <p className="text-xs text-rose-700 mt-0.5">
                {isTrapDone
                  ? `Myth busted! Shared sides count only once, so Figure 3 actually uses ${actualCountFig3} sticks.`
                  : `Click the ${remainingTrapSegments.length} floating red ghost stick(s) in 3D that Bot double-counted on the shared edges!`}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-white border border-rose-200 text-rose-800">
              {isTrapDone ? 'Trap Cleared ✓' : `${bustedHere.length}/${trapIdsForPattern.length} Busted`}
            </span>
          </div>
        )}

        {labMode === 'cluster' && (
          <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                Anchor (+{pattern.c})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-teal-600 inline-block" />
                Shape 1 (+{pattern.d})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-violet-600 inline-block" />
                Shape 2 (+{pattern.d})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-600 inline-block" />
                Shape 3 (+{pattern.d})
              </span>
            </div>
            <p className="text-xs font-bold text-amber-900">
              Look! {pattern.c} + {pattern.d} + {pattern.d} + {pattern.d} = {actualCountFig3} sticks!
            </p>
          </div>
        )}

        {/* 3D WebGL Canvas */}
        <MatchstickBoard3D
          placedSegments={placedSegments}
          targetSlots={targetSlots}
          trapSegments={remainingTrapSegments}
          highlightMode={labMode === 'cluster' ? 'cluster' : 'natural'}
          onSlotClick={handleSnapSlot}
          onPlacedClick={handleRemovePlaced}
          onTrapClick={handleBustTrap}
          onBoardPointerMove={onPointerMoveBoard}
          partnerCursors={partnerCursors}
          cameraPreset={cameraPreset}
        />

        {/* Bottom Progress & Next Stage CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <Eye className="w-4 h-4 text-amber-600 shrink-0" />
            <span>1-finger drag to orbit · Pinch to zoom · Tap green guides to snap</span>
          </div>
          <button
            type="button"
            onClick={onGoToProof}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 transition cursor-pointer shadow-xs"
          >
            Next: Table & Algebraic Rule →
          </button>
        </div>
      </div>
    </div>
  );
};
