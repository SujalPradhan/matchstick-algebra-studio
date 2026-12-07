import React, { useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, HelpCircle, Calculator, ArrowRight } from 'lucide-react';
import { getPatternById } from '../data/patterns';
import type { CraftReceipt, PatternDefinition } from '../types/homework';
import { sound } from '../utils/sound';

interface ProofStageProps {
  patternId: PatternDefinition['id'];
  placedByFigure: Record<string, string[]>;
  rulesProven: CraftReceipt['rulesProven'];
  onSaveProof: (
    patternId: string,
    proof: CraftReceipt['rulesProven'][string]
  ) => void;
  onGoToCreate: () => void;
}

export const ProofStage: React.FC<ProofStageProps> = ({
  patternId,
  placedByFigure,
  rulesProven,
  onSaveProof,
  onGoToCreate,
}) => {
  const pattern = getPatternById(patternId);
  const existing = rulesProven[patternId];

  // Table inputs for n=1..5 (pre-fill any figure the student already built in 3D)
  const [tableInputs, setTableInputs] = useState<Record<number, string>>(() => {
    const init: Record<number, string> = {};
    for (let n = 1; n <= 5; n++) {
      const built = placedByFigure[`${patternId}:${n}`]?.length || 0;
      const expected = pattern.buildFigure(n).length;
      init[n] = built === expected ? String(expected) : '';
    }
    return init;
  });

  // Rule assembler tiles
  const [selectedD, setSelectedD] = useState<number | null>(existing ? pattern.d : null);
  const [selectedC, setSelectedC] = useState<number | null>(existing ? pattern.c : null);
  const [wordRule, setWordRule] = useState<string>(existing?.wordRule || '');

  // Verification n=6 & n=7 (difference proof check)
  const [n6Input, setN6Input] = useState<string>(existing ? String(existing.n6Answer) : '');
  const [n7Input, setN7Input] = useState<string>(existing ? String(existing.n7Answer) : '');
  const [diffInput, setDiffInput] = useState<string>(existing?.diffChecked ? String(pattern.d) : '');
  const [feedback, setFeedback] = useState<string>('');

  const expectedCounts = useMemo(
    () => [1, 2, 3, 4, 5].map((n) => pattern.d * n + pattern.c),
    [pattern]
  );

  const tableAllCorrect = [1, 2, 3, 4, 5].every(
    (n, i) => Number(tableInputs[n]) === expectedCounts[i]
  );

  const expectedN6 = pattern.d * 6 + pattern.c;
  const expectedN7 = pattern.d * 7 + pattern.c;
  const expectedN5 = pattern.d * 5 + pattern.c;

  const isRuleCorrect = selectedD === pattern.d && selectedC === pattern.c;
  const isProofCorrect =
    isRuleCorrect &&
    Number(n6Input) === expectedN6 &&
    Number(n7Input) === expectedN7 &&
    Number(diffInput) === pattern.d &&
    wordRule.trim().length >= 8;

  const handleVerifyAll = () => {
    if (!tableAllCorrect) {
      setFeedback('Check your n = 1..5 table values first—remember shared sides count once!');
      return;
    }
    if (!isRuleCorrect) {
      setFeedback('Pick the correct growth (+d) and anchor (+c) tiles in the rule M = [d]n + [c].');
      return;
    }
    if (wordRule.trim().length < 8) {
      setFeedback('Write a short sentence explaining the pattern in your own words!');
      return;
    }
    if (Number(n6Input) !== expectedN6 || Number(n7Input) !== expectedN7) {
      setFeedback(`Plug n = 6 and n = 7 into M = ${pattern.d}n + ${pattern.c} carefully.`);
      return;
    }
    if (Number(diffInput) !== pattern.d) {
      setFeedback(`Check M(6) - M(5) = ${expectedN6} - ${expectedN5} = ?`);
      return;
    }

    sound.playSuccess();
    confetti({ particleCount: 70, spread: 75, origin: { y: 0.65 } });
    setFeedback('Rule & n = 6, 7 proofs verified! Ready for your poster.');
    onSaveProof(patternId, {
      wordRule: wordRule.trim(),
      n6Answer: expectedN6,
      n7Answer: expectedN7,
      diffChecked: true,
    });
  };

  const dChoices = Array.from(new Set([1, 2, 3, 4, 5, pattern.d])).sort((a, b) => a - b);
  const cChoices = [0, 1, 2, 3];

  return (
    <div className="space-y-6">
      {/* Step 2A: Record Table n=1..5 */}
      <div className="bg-white rounded-3xl border-2 border-amber-200/90 p-5 md:p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-800">
              1. Record & Spot the Constant Jump ({pattern.name})
            </h2>
            <p className="text-sm text-slate-600">
              Fill in the total matchsticks for Figure 1 to Figure 5 and watch the constant growth!
            </p>
          </div>
          {tableAllCorrect && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4" /> Table Complete
            </span>
          )}
        </div>

        <div>
          <table className="w-full border-collapse text-center table-fixed">
            <thead>
              <tr className="bg-[#faf6ee] text-slate-700 text-xs sm:text-sm">
                <th className="border border-amber-200 px-2 sm:px-3 py-2 text-left w-24 sm:w-44">Figure (n)</th>
                {[1, 2, 3, 4, 5].map((n) => (
                  <th key={n} className="border border-amber-200 px-1 sm:px-3 py-2 font-mono-math">
                    {n}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-amber-200 px-2 sm:px-3 py-2 text-left font-semibold text-xs sm:text-sm text-slate-700">
                  Sticks (M)
                </td>
                {[1, 2, 3, 4, 5].map((n, i) => {
                  const val = tableInputs[n] ?? '';
                  const ok = val !== '' && Number(val) === expectedCounts[i];
                  return (
                    <td key={n} className="border border-amber-200 p-1 sm:p-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={99}
                        value={val}
                        onChange={(e) =>
                          setTableInputs((prev) => ({ ...prev, [n]: e.target.value }))
                        }
                        placeholder="?"
                        className={`w-full max-w-[64px] text-center font-mono-math font-bold text-sm sm:text-base py-1.5 rounded-lg border-2 outline-none transition ${
                          ok
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                            : 'border-amber-200 bg-white focus:border-slate-700'
                        }`}
                      />
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>

        {tableAllCorrect && (
          <div className="flex flex-wrap items-center justify-center gap-3 py-2 px-4 rounded-2xl bg-teal-50 border border-teal-200 text-sm font-bold text-teal-900">
            <span>Notice the constant jump:</span>
            {[1, 2, 3, 4].map((step) => (
              <span key={step} className="px-2.5 py-0.5 rounded-full bg-white border border-teal-300 font-mono-math">
                +{pattern.d}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Step 2B: Word Rule & Generalized Algebraic Rule */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl border-2 border-amber-200/90 p-5 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-800">
            2. Assemble the General Rule
          </h2>
          <div className="p-4 rounded-2xl bg-[#faf6ee] border border-amber-200 flex flex-wrap items-center justify-center gap-2 text-xl font-mono-math font-bold text-slate-800">
            <span>M =</span>
            <span className="px-3 py-1 rounded-xl bg-teal-600 text-white min-w-[44px] text-center">
              {selectedD ?? '?'}
            </span>
            <span>· n +</span>
            <span className="px-3 py-1 rounded-xl bg-amber-500 text-white min-w-[44px] text-center">
              {selectedC ?? '?'}
            </span>
          </div>

          <div className="space-y-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-1.5">
                Growth per step (d)
              </p>
              <div className="flex flex-wrap gap-2">
                {dChoices.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedD(v)}
                    className={`px-3.5 py-1.5 rounded-xl font-mono-math font-bold text-sm border-2 cursor-pointer transition ${
                      selectedD === v
                        ? 'bg-teal-600 text-white border-teal-700'
                        : 'bg-white text-slate-700 border-amber-200 hover:border-teal-400'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700 mb-1.5">
                Starter anchor stick (c)
              </p>
              <div className="flex flex-wrap gap-2">
                {cChoices.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setSelectedC(v)}
                    className={`px-3.5 py-1.5 rounded-xl font-mono-math font-bold text-sm border-2 cursor-pointer transition ${
                      selectedC === v
                        ? 'bg-amber-500 text-white border-amber-600'
                        : 'bg-white text-slate-700 border-amber-200 hover:border-amber-400'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                Word Rule (in your own words!)
              </label>
              <textarea
                rows={2}
                value={wordRule}
                onChange={(e) => setWordRule(e.target.value)}
                placeholder="e.g., Start with 1 stick, then add..."
                className="w-full rounded-xl border-2 border-amber-200 p-2.5 text-sm focus:border-slate-800 outline-none"
              />
              <button
                type="button"
                onClick={() => setWordRule(pattern.wordRuleHint)}
                className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Need a hint?
              </button>
            </div>
          </div>
        </div>

        {/* Step 2C: Prove n=6 and n=7 */}
        <div className="bg-white rounded-3xl border-2 border-amber-200/90 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-violet-600" />
            <h2 className="font-display text-lg font-bold text-slate-800">
              3. Verify & Prove for n = 6 and n = 7
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Just like the classroom rubric, plug in n = 6 and n = 7 and verify the difference from Figure 5!
          </p>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#faf6ee] border border-amber-200">
              <span className="text-sm font-semibold text-slate-700">
                When <span className="font-mono-math font-bold">n = 6</span>, M =
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={n6Input}
                onChange={(e) => setN6Input(e.target.value)}
                placeholder="?"
                className="w-20 sm:w-24 text-center font-mono-math font-bold py-1.5 rounded-lg border-2 border-amber-200 bg-white focus:border-slate-800 outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#faf6ee] border border-amber-200">
              <span className="text-sm font-semibold text-slate-700">
                Check difference: <span className="font-mono-math">M(6) − {expectedN5}</span> =
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={diffInput}
                onChange={(e) => setDiffInput(e.target.value)}
                placeholder="?"
                className="w-20 sm:w-24 text-center font-mono-math font-bold py-1.5 rounded-lg border-2 border-amber-200 bg-white focus:border-slate-800 outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#faf6ee] border border-amber-200">
              <span className="text-sm font-semibold text-slate-700">
                When <span className="font-mono-math font-bold">n = 7</span>, M =
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={n7Input}
                onChange={(e) => setN7Input(e.target.value)}
                placeholder="?"
                className="w-20 sm:w-24 text-center font-mono-math font-bold py-1.5 rounded-lg border-2 border-amber-200 bg-white focus:border-slate-800 outline-none"
              />
            </div>
          </div>

          {feedback && (
            <p
              className={`text-xs font-semibold px-3 py-2 rounded-xl ${
                isProofCorrect ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-900'
              }`}
            >
              {feedback}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleVerifyAll}
              className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-violet-600 text-white text-sm font-bold hover:bg-violet-700 transition cursor-pointer"
            >
              Prove & Lock Rule
            </button>
            <button
              type="button"
              onClick={onGoToCreate}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 transition cursor-pointer"
            >
              Next: Invent Pattern <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
