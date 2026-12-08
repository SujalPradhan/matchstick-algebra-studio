import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Plus, Minus, Eye, Sparkles, CheckCircle2, Camera, Palette } from 'lucide-react';
import { PATTERNS, getPatternById } from '../data/patterns';
import type { LessonProgress, PatternDefinition, Point2D, StickSegment } from '../types/homework';
import { MatchstickBoard3D, type PartnerCursor } from './MatchstickBoard3D';
import { Matchbox3D } from './Matchbox3D';
import { sound } from '../utils/sound';

interface ExploreWorkspaceProps {
  patternId: PatternDefinition['id'];
  onSelectPattern: (id: PatternDefinition['id']) => void;
  figureN: number;
  onChangeFigureN: (n: number) => void;
  progress: LessonProgress;
  onSaveCheck: (patternId: string, n6Guess: number, n7Guess: number, completed: boolean) => void;
  onPointerMoveBoard?: (pos: Point2D) => void;
  partnerCursors?: PartnerCursor[];
}

export const MiniStickSVG: React.FC<{ segments: StickSegment[]; height?: number }> = ({
  segments,
  height = 46,
}) => {
  if (segments.length === 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of segments) {
    minX = Math.min(minX, s.a.x, s.b.x);
    maxX = Math.max(maxX, s.a.x, s.b.x);
    minY = Math.min(minY, s.a.y, s.b.y);
    maxY = Math.max(maxY, s.a.y, s.b.y);
  }
  const pad = 0.25;
  const vbW = Math.max(1.2, maxX - minX + pad * 2);
  const vbH = Math.max(1.0, maxY - minY + pad * 2);

  return (
    <svg
      viewBox={`${minX - pad} ${-(maxY + pad)} ${vbW} ${vbH}`}
      style={{ height }}
      className="w-full mx-auto overflow-visible"
    >
      {segments.map((s) => {
        const x1 = s.a.x;
        const y1 = -s.a.y;
        const x2 = s.b.x;
        const y2 = -s.b.y;
        const mx = x1 + (x2 - x1) * 0.88;
        const my = y1 + (y2 - y1) * 0.88;
        return (
          <g key={s.id}>
            <line
              x1={x1}
              y1={y1}
              x2={mx}
              y2={my}
              stroke="#C9975B"
              strokeWidth={0.09}
              strokeLinecap="round"
            />
            <circle cx={mx} cy={my} r={0.075} fill="#D93829" />
          </g>
        );
      })}
    </svg>
  );
};

export const ExploreWorkspace: React.FC<ExploreWorkspaceProps> = ({
  patternId,
  onSelectPattern,
  figureN,
  onChangeFigureN,
  progress,
  onSaveCheck,
  onPointerMoveBoard,
  partnerCursors = [],
}) => {
  const pattern = getPatternById(patternId);
  const [highlightMode, setHighlightMode] = useState<'newest' | 'formula' | 'natural'>('newest');
  const [cameraPreset, setCameraPreset] = useState<'tilt' | 'top'>('tilt');
  const [matchboxOpen, setMatchboxOpen] = useState(false);

  const savedRule = progress.solvedRules[patternId];
  const [n6Input, setN6Input] = useState(savedRule?.n6Guess ? String(savedRule.n6Guess) : '');
  const [n7Input, setN7Input] = useState(savedRule?.n7Guess ? String(savedRule.n7Guess) : '');
  const [checkMsg, setCheckMsg] = useState('');

  const highestExplored = Math.max(figureN, progress.exploredPatterns[patternId] || 1);
  const placedSegments = useMemo(() => pattern.buildFigure(figureN), [pattern, figureN]);
  const sharedEdges = useMemo(() => pattern.getSharedEdgeIds(figureN), [pattern, figureN]);

  const totalSticks = pattern.d * figureN + pattern.c;
  const separateTotal = pattern.separateCount * figureN;
  const savedSticks = separateTotal - totalSticks;

  const expectedN6 = pattern.d * 6 + pattern.c;
  const expectedN7 = pattern.d * 7 + pattern.c;

  const handleStep = (nextN: number) => {
    const clamped = Math.max(1, Math.min(8, nextN));
    if (clamped === figureN) return;
    if (clamped > figureN) sound.playSnap();
    else sound.playPop();
    onChangeFigureN(clamped);
  };

  const handleCheckAnswers = () => {
    const g6 = Number(n6Input);
    const g7 = Number(n7Input);
    if (g6 === expectedN6 && g7 === expectedN7) {
      sound.playSuccess();
      confetti({ particleCount: 65, spread: 70, origin: { y: 0.65 } });
      setCheckMsg(
        `Awesome! Figure 6 = ${expectedN6} sticks and Figure 7 = ${expectedN7} sticks (${pattern.d} added each step).`
      );
      onSaveCheck(patternId, g6, g7, true);
    } else {
      setCheckMsg(
        `Try counting with the rule: start with ${pattern.c} anchor stick + ${pattern.d} sticks for each ${pattern.singularName}!`
      );
    }
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      {/* Friendly Pattern Chooser */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5">
        {PATTERNS.map((p) => {
          const active = p.id === patternId;
          const solved = progress.solvedRules[p.id]?.ruleCompleted;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPattern(p.id)}
              className={`text-left px-3 py-2 sm:py-2.5 rounded-2xl border-2 transition cursor-pointer ${
                active
                  ? 'bg-white border-slate-800 shadow-sm'
                  : 'bg-white/80 border-amber-200/80 hover:border-amber-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: p.badgeColor }}
                />
                <span className="font-display font-bold text-slate-800 text-sm flex-1 truncate">
                  {p.name}
                </span>
                {solved && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">{p.subtitle}</p>
            </button>
          );
        })}
      </div>

      {/* Unified Side-by-Side Desk + Live Notebook */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
        {/* LEFT: Interactive 3D Matchstick Desk */}
        <div className="lg:col-span-7 bg-white rounded-3xl border-2 border-amber-200/90 shadow-sm p-3.5 sm:p-5 space-y-3.5">
          {/* Plain-English Live Teacher Callout */}
          <div className="rounded-2xl bg-amber-50/90 border border-amber-200 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg sm:text-xl font-bold text-slate-800">
                  Figure {figureN}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-amber-100 font-mono-math text-xs font-bold">
                  {totalSticks} sticks
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 mt-1">
                {figureN === 1 ? (
                  <>
                    1 {pattern.singularName} takes <strong>{totalSticks}</strong> matchsticks. Tap{' '}
                    <strong>+ Add {pattern.singularName}</strong> below to attach another!
                  </>
                ) : (
                  <>
                    {figureN} separate {pattern.name.toLowerCase()} would take{' '}
                    <strong>{separateTotal}</strong> sticks—but they{' '}
                    <span className="underline decoration-amber-500 decoration-2 font-semibold">
                      share {figureN - 1} {figureN - 1 === 1 ? 'wall' : 'walls'}
                    </span>
                    , saving {savedSticks}! Only <strong>+{pattern.d}</strong> added per step.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* 3D View Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 bg-[#faf6ee] p-1 rounded-xl border border-amber-200">
              <button
                type="button"
                onClick={() => setHighlightMode('newest')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  highlightMode === 'newest'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Highlight Added
              </button>
              <button
                type="button"
                onClick={() => setHighlightMode('formula')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  highlightMode === 'formula'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Palette className="w-3.5 h-3.5" /> Color Rule
              </button>
              <button
                type="button"
                onClick={() => setHighlightMode('natural')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  highlightMode === 'natural'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Wood
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCameraPreset((c) => (c === 'tilt' ? 'top' : 'tilt'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-200 bg-[#faf6ee] text-xs font-semibold text-slate-700 hover:bg-amber-100/70 transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              {cameraPreset === 'tilt' ? 'Top View' : '3D View'}
            </button>
          </div>

          {/* 3D Blender Matchstick Desk */}
          <MatchstickBoard3D
            placedSegments={placedSegments}
            animateStep={figureN}
            sharedEdgeIds={sharedEdges}
            highlightMode={highlightMode}
            onBoardPointerMove={onPointerMoveBoard}
            partnerCursors={partnerCursors}
            cameraPreset={cameraPreset}
          />

          {/* Big Tactile Stepper Controls */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
            <div className="flex items-center gap-1.5 justify-center">
              <button
                type="button"
                disabled={figureN <= 1}
                onClick={() => handleStep(figureN - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border-2 border-amber-200 bg-[#faf6ee] text-xs sm:text-sm font-bold text-slate-700 disabled:opacity-40 hover:border-slate-700 cursor-pointer"
              >
                <Minus className="w-4 h-4" /> Remove
              </button>

              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleStep(n)}
                    className={`w-8 h-9 rounded-xl font-mono-math text-xs font-bold transition cursor-pointer ${
                      figureN === n
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'bg-[#faf6ee] text-slate-600 border border-amber-200 hover:border-slate-500'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={figureN >= 8}
              onClick={() => handleStep(figureN + 1)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 disabled:opacity-40 transition cursor-pointer shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Add {pattern.singularName} (+{pattern.d} sticks)
            </button>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Eye className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            Drag to rotate in 3D · Gold glow = shared wall already counted
          </p>
        </div>

        {/* RIGHT: Live Pattern Table, Visual Formula & Quick Check (No Tab Switching!) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Live Visual Strip Figures 1-5 */}
          <div className="bg-white rounded-3xl border-2 border-amber-200/90 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-800">
                Watch the Numbers Grow
              </h2>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                +{pattern.d} each time
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => {
                const seen = n <= highestExplored;
                const active = n === figureN;
                const count = pattern.d * n + pattern.c;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => handleStep(n)}
                    className={`rounded-xl p-1.5 border text-center transition cursor-pointer flex flex-col justify-between ${
                      active
                        ? 'bg-amber-50 border-slate-800 ring-1 ring-slate-800'
                        : seen
                        ? 'bg-[#faf6ee] border-amber-200 hover:border-amber-400'
                        : 'bg-slate-50 border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-500">Fig {n}</span>
                    <div className="py-1">
                      <MiniStickSVG segments={pattern.buildFigure(n)} height={32} />
                    </div>
                    <span className="font-mono-math text-xs font-bold text-slate-800">
                      {seen ? count : '?'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Visual Formula Card */}
            <div className="rounded-2xl bg-[#faf6ee] border border-amber-200 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  The Pattern Rule
                </span>
                <span className="font-mono-math text-base sm:text-lg font-bold text-slate-900 bg-white px-3 py-0.5 rounded-xl border border-amber-200">
                  M = {pattern.d}n + {pattern.c}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                <span className="inline-block px-1.5 py-0.5 rounded bg-amber-200/80 font-bold text-amber-950">
                  {pattern.c} starter stick
                </span>{' '}
                +{' '}
                <span className="inline-block px-1.5 py-0.5 rounded bg-teal-100 font-bold text-teal-900">
                  {figureN} × {pattern.d} added sticks
                </span>{' '}
                ={' '}
                <strong className="font-mono-math text-slate-900">
                  {pattern.d}×{figureN} + {pattern.c} = {totalSticks}
                </strong>
              </p>
            </div>
          </div>

          {/* Predict Figure 6 & 7 (Instant Live Feedback) */}
          <div className="bg-white rounded-3xl border-2 border-amber-200/90 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-800">
                Try It! Predict Fig 6 & Fig 7
              </h2>
              {savedRule?.ruleCompleted && (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  Solved ✓
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-xl bg-[#faf6ee] border border-amber-200">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Figure 6 (<span className="font-mono-math">n = 6</span>)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={n6Input}
                  onChange={(e) => setN6Input(e.target.value)}
                  placeholder="?"
                  className="w-full rounded-lg border-2 border-amber-200 bg-white px-2.5 py-1.5 font-mono-math font-bold text-center focus:border-slate-800 outline-none"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-[#faf6ee] border border-amber-200">
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Figure 7 (<span className="font-mono-math">n = 7</span>)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  value={n7Input}
                  onChange={(e) => setN7Input(e.target.value)}
                  placeholder="?"
                  className="w-full rounded-lg border-2 border-amber-200 bg-white px-2.5 py-1.5 font-mono-math font-bold text-center focus:border-slate-800 outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCheckAnswers}
                className="flex-1 py-2 rounded-xl bg-slate-800 text-white text-xs sm:text-sm font-bold hover:bg-slate-900 transition cursor-pointer"
              >
                Check Answer
              </button>
              <button
                type="button"
                onClick={() => handleStep(6)}
                className="px-3 py-2 rounded-xl border border-amber-300 bg-[#faf6ee] text-xs font-bold text-slate-700 hover:bg-amber-100/70 transition cursor-pointer"
              >
                See Fig 6 in 3D
              </button>
            </div>

            {checkMsg && (
              <p
                className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                  savedRule?.ruleCompleted && Number(n6Input) === expectedN6 && Number(n7Input) === expectedN7
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                {checkMsg}
              </p>
            )}
          </div>

          {/* Interactive 3D Matchbox Fun Fact */}
          <div className="bg-white rounded-3xl border-2 border-amber-200/90 shadow-sm p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-amber-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" /> Fun Fact Matchbox
              </span>
              <span className="text-[11px] text-slate-500">Tap box to open</span>
            </div>
            <Matchbox3D isOpen={matchboxOpen} onToggle={() => setMatchboxOpen((o) => !o)} />
            {matchboxOpen && (
              <p className="text-xs leading-relaxed p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-slate-700">
                {pattern.funFact}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
