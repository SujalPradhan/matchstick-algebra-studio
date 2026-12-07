import React, { useState } from 'react';
import { Printer, ShieldCheck, Users, Sparkles } from 'lucide-react';
import { getPatternById } from '../data/patterns';
import type { CraftReceipt, CustomPatternSpec, PatternDefinition, StickSegment } from '../types/homework';
import { Matchbox3D } from './Matchbox3D';
import { buildCustomFigure } from './CreatorStage';

interface PosterStageProps {
  studentName: string;
  classSection: string;
  onUpdateStudent: (name: string, section: string) => void;
  patternId: PatternDefinition['id'];
  receipt: CraftReceipt;
  customPattern: CustomPatternSpec | null;
}

const MiniMatchstickSVG: React.FC<{ segments: StickSegment[]; width?: number; height?: number }> = ({
  segments,
  width = 135,
  height = 85,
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
      width={width}
      height={height}
      viewBox={`${minX - pad} ${-(maxY + pad)} ${vbW} ${vbH}`}
      className="mx-auto overflow-visible"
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
              strokeWidth={0.075}
              strokeLinecap="round"
            />
            <circle cx={mx} cy={my} r={0.068} fill="#D93829" />
          </g>
        );
      })}
    </svg>
  );
};

export const PosterStage: React.FC<PosterStageProps> = ({
  studentName,
  classSection,
  onUpdateStudent,
  patternId,
  receipt,
  customPattern,
}) => {
  const pattern = getPatternById(patternId);
  const [matchboxOpen, setMatchboxOpen] = useState(false);

  const proof = receipt.rulesProven[patternId];
  const builtCount = (receipt.labBuiltFigures[patternId] || []).length;
  const trapOk = !!receipt.trapsCleared[patternId];
  const clusterOk = !!receipt.clustersTagged[patternId];

  return (
    <div className="space-y-5">
      {/* Controls bar (hidden on print) */}
      <div className="no-print bg-white rounded-3xl border-2 border-amber-200 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 shadow-sm">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3 w-full sm:w-auto">
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">Student Name(s)</label>
            <input
              type="text"
              value={studentName}
              onChange={(e) => onUpdateStudent(e.target.value, classSection)}
              placeholder="e.g., Alex & Maya"
              className="w-full sm:w-48 rounded-xl border border-amber-300 px-3 py-1.5 text-sm font-semibold focus:border-slate-800 outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500">Class / Section</label>
            <input
              type="text"
              value={classSection}
              onChange={(e) => onUpdateStudent(studentName, e.target.value)}
              placeholder="Grade VII"
              className="w-full sm:w-36 rounded-xl border border-amber-300 px-3 py-1.5 text-sm font-semibold focus:border-slate-800 outline-none"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 transition cursor-pointer shadow-sm"
        >
          <Printer className="w-4 h-4" /> Print / Save A4 Homework PDF
        </button>
      </div>

      {/* Printable A4 Chart Paper Poster */}
      <div className="print-poster mx-auto max-w-4xl bg-[#FAF6EE] rounded-3xl border-4 border-amber-300/80 shadow-lg p-4 sm:p-6 md:p-8 space-y-5 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-amber-300/70 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-teal-700">
              Grade VII Mathematics · Exploring Algebra
            </p>
            <h1 className="font-display text-3xl md:text-4xl font-bold text-slate-800 mt-0.5">
              Algebraic Patterns using Matchsticks
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Featured Pattern: <strong className="text-slate-900">{pattern.name}</strong>
            </p>
          </div>
          <div className="text-right text-sm font-semibold text-slate-700 bg-white/80 px-4 py-2 rounded-2xl border border-amber-200">
            <p>By: {studentName || 'Student Explorer'}</p>
            <p className="text-xs text-slate-500">{classSection || 'Grade VII'}</p>
          </div>
        </div>

        {/* Figures 1-5 Diagram Row */}
        <div>
          <h2 className="font-display text-lg font-bold text-slate-800 mb-3">
            1. Sequential Figures (n = 1 to 5)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="bg-white rounded-2xl border border-amber-200 p-2.5 text-center flex flex-col justify-between"
              >
                <span className="text-xs font-bold text-teal-700">Figure {n}</span>
                <div className="py-2">
                  <MiniMatchstickSVG segments={pattern.buildFigure(n)} width={120} height={74} />
                </div>
                <span className="text-xs font-mono-math font-bold text-slate-700">
                  M = {pattern.d * n + pattern.c}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Table + Interactive 3D Matchbox Fun Fact */}
        <div className="grid md:grid-cols-3 gap-5 items-stretch">
          <div className="md:col-span-2 bg-white rounded-2xl border border-amber-200 p-4 space-y-3">
            <h2 className="font-display text-lg font-bold text-slate-800">
              2. Observation Table, Rule & Proof
            </h2>
            <table className="w-full border-collapse text-center text-sm">
              <thead>
                <tr className="bg-[#faf6ee]">
                  <th className="border border-amber-200 px-2 py-1.5 text-left">Figure (n)</th>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <th key={n} className="border border-amber-200 px-2 py-1.5 font-mono-math">
                      {n}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-amber-200 px-2 py-1.5 text-left font-semibold">
                    Matchsticks (M)
                  </td>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <td key={n} className="border border-amber-200 px-2 py-1.5 font-mono-math font-bold">
                      {pattern.d * n + pattern.c}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>

            <div className="grid sm:grid-cols-2 gap-3 text-sm pt-1">
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200">
                <p className="text-xs font-bold uppercase text-teal-700">Generalized Rule</p>
                <p className="font-mono-math text-xl font-bold text-slate-900 mt-0.5">
                  M = {pattern.d}n + {pattern.c}
                </p>
                <p className="text-xs text-slate-700 mt-1">
                  {proof?.wordRule || pattern.wordRuleHint}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-violet-50 border border-violet-200">
                <p className="text-xs font-bold uppercase text-violet-700">Verification (n = 6, 7)</p>
                <p className="font-mono-math text-xs text-slate-800 mt-1">
                  n = 6 → {pattern.d}×6 + {pattern.c} = <strong>{pattern.d * 6 + pattern.c}</strong> (diff = +{pattern.d})
                </p>
                <p className="font-mono-math text-xs text-slate-800 mt-1">
                  n = 7 → {pattern.d}×7 + {pattern.c} = <strong>{pattern.d * 7 + pattern.c}</strong> (diff = +{pattern.d})
                </p>
              </div>
            </div>
          </div>

          {/* 3D Blender Matchbox Fun Fact Flap */}
          <div className="bg-white rounded-2xl border-2 border-amber-300 p-3.5 flex flex-col justify-between space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm text-amber-900 flex items-center gap-1">
                <Sparkles className="w-4 h-4 text-amber-500" /> Fun Fact Matchbox!
              </span>
            </div>
            <div className="no-print">
              <Matchbox3D isOpen={matchboxOpen} onToggle={() => setMatchboxOpen((o) => !o)} />
            </div>
            <div
              className={`text-xs leading-relaxed p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-slate-700 transition-all ${
                matchboxOpen ? 'ring-2 ring-amber-400' : ''
              }`}
            >
              {pattern.funFact}
            </div>
          </div>
        </div>

        {/* Custom Invented Pattern (if created) */}
        {customPattern && (
          <div className="bg-white rounded-2xl border border-amber-200 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-800">
                3. My Original Pattern: "{customPattern.title}"
              </h2>
              <span className="font-mono-math text-sm font-bold px-3 py-0.5 rounded-full bg-amber-100 text-amber-900">
                Rule: M = {customPattern.d}n {customPattern.c >= 0 ? `+ ${customPattern.c}` : `- ${Math.abs(customPattern.c)}`}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map((n) => {
                const segs = buildCustomFigure(customPattern.unitSegments, customPattern.stepOffset, n);
                return (
                  <div key={n} className="rounded-xl bg-[#faf6ee] border border-amber-200 p-2 text-center">
                    <span className="text-[11px] font-bold text-slate-600">Figure {n} ({segs.length} sticks)</span>
                    <MiniMatchstickSVG segments={segs} width={120} height={66} />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* AI-Proof Craft Process Receipt */}
        <div className="bg-slate-800 text-amber-50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold text-sm">AI-Proof Craft Process Receipt</p>
              <p className="text-slate-300">
                3D Matchsticks Snapped: <strong>{receipt.totalSnaps}</strong> · Figures Built:{' '}
                <strong>{builtCount}/5</strong> · Double-Count Trap:{' '}
                <strong>{trapOk ? 'Busted ✓' : 'Pending'}</strong> · Clusters:{' '}
                <strong>{clusterOk ? 'Explored ✓' : 'Pending'}</strong> · Proof:{' '}
                <strong>{proof ? 'Verified ✓' : 'Pending'}</strong>
              </p>
            </div>
          </div>
          {receipt.coopPartners.length > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-700 text-white font-bold">
              <Users className="w-3.5 h-3.5" /> Co-op with {receipt.coopPartners.join(', ')}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
