import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Wand2, Share2, Check, Trash2, Trophy, ArrowRight } from 'lucide-react';
import type { CustomPatternSpec, Point2D, StickSegment } from '../types/homework';
import { makeSegmentId, pointKey, roundCoord } from '../data/patterns';
import { MatchstickBoard3D } from './MatchstickBoard3D';
import { sound } from '../utils/sound';

interface CreatorStageProps {
  studentName: string;
  customPattern: CustomPatternSpec | null;
  incomingChallenge: CustomPatternSpec | null;
  onSaveCustomPattern: (spec: CustomPatternSpec) => void;
  onClearIncomingChallenge: () => void;
  onGoToPoster: () => void;
}

const GRID_PEGS: Point2D[] = [];
for (let y = 0; y <= 2; y++) {
  for (let x = 0; x <= 2; x++) {
    GRID_PEGS.push({ x, y });
  }
}

export function buildCustomFigure(
  unitSegments: StickSegment[],
  stepOffset: Point2D,
  n: number
): StickSegment[] {
  const map = new Map<string, StickSegment>();
  for (let i = 0; i < n; i++) {
    const dx = stepOffset.x * i;
    const dy = stepOffset.y * i;
    for (const seg of unitSegments) {
      const a = { x: roundCoord(seg.a.x + dx), y: roundCoord(seg.a.y + dy) };
      const b = { x: roundCoord(seg.b.x + dx), y: roundCoord(seg.b.y + dy) };
      const id = makeSegmentId(a, b);
      if (!map.has(id)) {
        map.set(id, {
          id,
          a,
          b,
          role: i === 0 ? 'growth' : 'growth',
          stepIndex: i + 1,
        });
      }
    }
  }
  return Array.from(map.values());
}

export function encodeChallengeHash(spec: CustomPatternSpec): string {
  const compact = {
    t: spec.title,
    c: spec.creatorName,
    dx: spec.stepOffset.x,
    dy: spec.stepOffset.y,
    s: spec.unitSegments.map((seg) => [seg.a.x, seg.a.y, seg.b.x, seg.b.y]),
  };
  const json = JSON.stringify(compact);
  const b64 = btoa(unescape(encodeURIComponent(json)));
  return `#challenge=${b64}`;
}

export function decodeChallengeHash(hash: string): CustomPatternSpec | null {
  try {
    if (!hash.startsWith('#challenge=')) return null;
    const b64 = hash.slice('#challenge='.length);
    const json = decodeURIComponent(escape(atob(b64)));
    const parsed = JSON.parse(json) as {
      t: string;
      c: string;
      dx: number;
      dy: number;
      s: [number, number, number, number][];
    };
    const unitSegments: StickSegment[] = parsed.s.map(([x1, y1, x2, y2]) => {
      const a = { x: x1, y: y1 };
      const b = { x: x2, y: y2 };
      return { id: makeSegmentId(a, b), a, b };
    });
    const stepOffset = { x: parsed.dx, y: parsed.dy };
    const m1 = buildCustomFigure(unitSegments, stepOffset, 1).length;
    const m2 = buildCustomFigure(unitSegments, stepOffset, 2).length;
    const d = m2 - m1;
    const c = m1 - d;
    return {
      id: 'incoming',
      title: parsed.t || 'Mystery Pattern',
      creatorName: parsed.c || 'Classmate',
      unitSegments,
      stepOffset,
      d,
      c,
    };
  } catch {
    return null;
  }
}

export const CreatorStage: React.FC<CreatorStageProps> = ({
  studentName,
  customPattern,
  incomingChallenge,
  onSaveCustomPattern,
  onClearIncomingChallenge,
  onGoToPoster,
}) => {
  const [title, setTitle] = useState(customPattern?.title || 'My Rocket Chain');
  const [unitSegments, setUnitSegments] = useState<StickSegment[]>(
    customPattern?.unitSegments || [
      { id: makeSegmentId({ x: 0, y: 0 }, { x: 1, y: 0 }), a: { x: 0, y: 0 }, b: { x: 1, y: 0 } },
      { id: makeSegmentId({ x: 0, y: 0 }, { x: 0, y: 1 }), a: { x: 0, y: 0 }, b: { x: 0, y: 1 } },
      { id: makeSegmentId({ x: 0, y: 1 }, { x: 1, y: 1 }), a: { x: 0, y: 1 }, b: { x: 1, y: 1 } },
      { id: makeSegmentId({ x: 1, y: 0 }, { x: 1, y: 1 }), a: { x: 1, y: 0 }, b: { x: 1, y: 1 } },
      { id: makeSegmentId({ x: 1, y: 1 }, { x: 2, y: 1 }), a: { x: 1, y: 1 }, b: { x: 2, y: 1 } },
    ]
  );
  const [stepOffset, setStepOffset] = useState<Point2D>(
    customPattern?.stepOffset || { x: 1, y: 0 }
  );
  const [previewN, setPreviewN] = useState<number>(1);
  const [selectedPeg, setSelectedPeg] = useState<Point2D | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Incoming challenge solver state
  const [challengeN, setChallengeN] = useState(2);
  const [guessD, setGuessD] = useState('');
  const [guessC, setGuessC] = useState('');
  const [guessN6, setGuessN6] = useState('');
  const [challengeSolved, setChallengeSolved] = useState(false);
  const [challengeHint, setChallengeHint] = useState('');

  const counts = useMemo(() => {
    return [1, 2, 3, 4].map((n) => buildCustomFigure(unitSegments, stepOffset, n).length);
  }, [unitSegments, stepOffset]);

  const d = counts[1] - counts[0];
  const c = counts[0] - d;
  const isLinearPattern = unitSegments.length >= 2 && counts[2] - counts[1] === d && counts[3] - counts[2] === d;

  const displayedSegments = useMemo(() => {
    if (previewN === 1) return unitSegments;
    return buildCustomFigure(unitSegments, stepOffset, previewN);
  }, [previewN, unitSegments, stepOffset]);

  const handlePegClick = (peg: Point2D) => {
    if (previewN !== 1) setPreviewN(1);
    if (!selectedPeg) {
      setSelectedPeg(peg);
      return;
    }
    if (pointKey(selectedPeg) === pointKey(peg)) {
      setSelectedPeg(null);
      return;
    }
    const dist = Math.hypot(peg.x - selectedPeg.x, peg.y - selectedPeg.y);
    if (dist > 1.45) {
      // Too far—select new peg instead
      setSelectedPeg(peg);
      return;
    }

    const id = makeSegmentId(selectedPeg, peg);
    const exists = unitSegments.some((s) => s.id === id);
    if (exists) {
      sound.playPop();
      setUnitSegments((prev) => prev.filter((s) => s.id !== id));
    } else {
      sound.playSnap();
      setUnitSegments((prev) => [...prev, { id, a: selectedPeg, b: peg }]);
    }
    setSelectedPeg(null);
  };

  const handleSaveAndShare = () => {
    if (!isLinearPattern) return;
    const spec: CustomPatternSpec = {
      id: 'custom-1',
      title: title.trim() || 'My Original Pattern',
      creatorName: studentName || 'Grade 7 Explorer',
      unitSegments,
      stepOffset,
      d,
      c,
    };
    onSaveCustomPattern(spec);
    sound.playSuccess();
    confetti({ particleCount: 55, spread: 70, origin: { y: 0.65 } });

    const url = `${window.location.origin}${window.location.pathname}${encodeChallengeHash(spec)}`;
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }).catch(() => {});
  };

  // Solve incoming classmate challenge view
  if (incomingChallenge) {
    const chSegs = buildCustomFigure(
      incomingChallenge.unitSegments,
      incomingChallenge.stepOffset,
      challengeN
    );
    const chCounts = [1, 2, 3].map(
      (n) => buildCustomFigure(incomingChallenge.unitSegments, incomingChallenge.stepOffset, n).length
    );

    const checkIncoming = () => {
      const targetN6 = incomingChallenge.d * 6 + incomingChallenge.c;
      if (
        Number(guessD) === incomingChallenge.d &&
        Number(guessC) === incomingChallenge.c &&
        Number(guessN6) === targetN6
      ) {
        sound.playSuccess();
        confetti({ particleCount: 75, spread: 80, origin: { y: 0.65 } });
        setChallengeSolved(true);
        setChallengeHint('You cracked your classmate’s original pattern!');
      } else {
        setChallengeHint(
          `Hint: Look at Figure 1 (${chCounts[0]} sticks) → Figure 2 (${chCounts[1]} sticks) → Figure 3 (${chCounts[2]} sticks). How many sticks are added each step?`
        );
      }
    };

    return (
      <div className="bg-white rounded-3xl border-2 border-violet-300 p-5 md:p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-violet-100 text-violet-800">
              Classmate Challenge from {incomingChallenge.creatorName}
            </span>
            <h2 className="font-display text-2xl font-bold text-slate-800 mt-1">
              Crack "{incomingChallenge.title}"
            </h2>
          </div>
          <button
            type="button"
            onClick={onClearIncomingChallenge}
            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Back to My Own Pattern Studio
          </button>
        </div>

        <div className="flex items-center gap-2">
          {[1, 2, 3].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setChallengeN(n)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                challengeN === n
                  ? 'bg-violet-700 text-white'
                  : 'bg-[#faf6ee] border border-amber-200 text-slate-700'
              }`}
            >
              View Figure {n} ({chCounts[n - 1]} sticks)
            </button>
          ))}
        </div>

        <MatchstickBoard3D placedSegments={chSegs} highlightMode="cluster" heightClass="h-[360px]" />

        <div className="grid sm:grid-cols-4 gap-3 items-end bg-[#faf6ee] p-4 rounded-2xl border border-amber-200">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Growth (d)</label>
            <input
              type="number"
              inputMode="numeric"
              value={guessD}
              onChange={(e) => setGuessD(e.target.value)}
              placeholder="?"
              className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 font-mono-math font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Anchor (c)</label>
            <input
              type="number"
              inputMode="numeric"
              value={guessC}
              onChange={(e) => setGuessC(e.target.value)}
              placeholder="?"
              className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 font-mono-math font-bold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Sticks for n = 6</label>
            <input
              type="number"
              inputMode="numeric"
              value={guessN6}
              onChange={(e) => setGuessN6(e.target.value)}
              placeholder="?"
              className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 font-mono-math font-bold"
            />
          </div>
          <button
            type="button"
            onClick={checkIncoming}
            className="px-4 py-2.5 rounded-xl bg-violet-700 text-white font-bold text-sm hover:bg-violet-800 cursor-pointer"
          >
            {challengeSolved ? 'Solved! ✓' : 'Check Answer'}
          </button>
        </div>

        {challengeHint && (
          <p className="text-sm font-semibold text-violet-900 bg-violet-50 px-4 py-2 rounded-xl">
            {challengeHint}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl border-2 border-amber-200/90 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700">
              <Wand2 className="w-3.5 h-3.5" /> AI-Proof Original Creation
            </div>
            <h2 className="font-display text-xl font-bold text-slate-800">
              Invent Your Own Matchstick Pattern & Challenge a Friend
            </h2>
            <p className="text-xs md:text-sm text-slate-600">
              Tap any two neighboring brass pegs in Figure 1 to add/remove a matchstick, then preview how your pattern grows!
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPreviewN(1);
              setUnitSegments([]);
              setSelectedPeg(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Pegboard
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Pattern Name</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border-2 border-amber-200 px-3 py-2 text-sm font-semibold focus:border-slate-800 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Repeat Direction</label>
            <select
              value={`${stepOffset.x},${stepOffset.y}`}
              onChange={(e) => {
                const [dx, dy] = e.target.value.split(',').map(Number);
                setStepOffset({ x: dx, y: dy });
              }}
              className="w-full rounded-xl border-2 border-amber-200 px-3 py-2 text-sm font-semibold bg-white focus:border-slate-800 outline-none"
            >
              <option value="1,0">Attach +1 unit Right (shared edge)</option>
              <option value="2,0">Attach +2 units Right</option>
              <option value="0,1">Stack +1 unit Up</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Preview Growth</label>
            <div className="flex gap-1.5">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    setSelectedPeg(null);
                    setPreviewN(n);
                  }}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                    previewN === n
                      ? 'bg-slate-800 text-white'
                      : 'bg-[#faf6ee] border border-amber-200 text-slate-700'
                  }`}
                >
                  {n === 1 ? 'Edit Fig 1' : `Fig ${n} (${counts[n - 1]})`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <MatchstickBoard3D
          placedSegments={displayedSegments}
          pegs={previewN === 1 ? GRID_PEGS : undefined}
          selectedPeg={previewN === 1 ? selectedPeg : null}
          onPegClick={previewN === 1 ? handlePegClick : undefined}
          highlightMode={previewN === 1 ? 'natural' : 'cluster'}
          heightClass="h-[380px]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#faf6ee] border border-amber-200">
          <div>
            {isLinearPattern ? (
              <div className="flex flex-wrap items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-600" />
                <span className="text-sm font-bold text-slate-800">
                  Your Derived Rule:{' '}
                  <span className="font-mono-math text-teal-800 bg-teal-100 px-2 py-0.5 rounded-lg">
                    M = {d}n {c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`}
                  </span>
                </span>
                <span className="text-xs text-slate-500">
                  (Fig 1: {counts[0]}, Fig 2: {counts[1]}, Fig 3: {counts[2]}, Fig 4: {counts[3]})
                </span>
              </div>
            ) : (
              <p className="text-xs font-semibold text-amber-900">
                Place at least 2 sticks in Figure 1 with a steady linear growth across Figure 1–4.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
            <button
              type="button"
              disabled={!isLinearPattern}
              onClick={handleSaveAndShare}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 disabled:opacity-40 transition cursor-pointer"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
              {copiedLink ? 'Challenge Link Copied!' : 'Save & Copy Challenge Link'}
            </button>
            <button
              type="button"
              onClick={onGoToPoster}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 transition cursor-pointer"
            >
              Next: A4 Homework Poster <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
