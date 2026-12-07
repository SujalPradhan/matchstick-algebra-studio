import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Calculator,
  FileText,
  RotateCcw,
  Users,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import type {
  CraftReceipt,
  CustomPatternSpec,
  PatternDefinition,
  Point2D,
  StageId,
} from './types/homework';
import { getPatternById } from './data/patterns';
import { LabStage } from './components/LabStage';
import { ProofStage } from './components/ProofStage';
import { CreatorStage, decodeChallengeHash } from './components/CreatorStage';
import { PosterStage } from './components/PosterStage';
import { CoopModal } from './components/CoopModal';
import { useCoopRoom, type CoopMessage } from './hooks/useCoopRoom';
import { sound } from './utils/sound';

const STORAGE_KEY = 'matchstick-algebra-studio-v1';

interface SavedHomework {
  studentName: string;
  classSection: string;
  patternId: PatternDefinition['id'];
  figureN: number;
  placedByFigure: Record<string, string[]>;
  customPattern: CustomPatternSpec | null;
  receipt: CraftReceipt;
}

const DEFAULT_SAVED: SavedHomework = {
  studentName: '',
  classSection: 'Grade VII',
  patternId: 'triangles',
  figureN: 1,
  placedByFigure: {},
  customPattern: null,
  receipt: {
    labBuiltFigures: {},
    trapsCleared: {},
    clustersTagged: {},
    rulesProven: {},
    customCreated: false,
    coopPartners: [],
    totalSnaps: 0,
    startedAt: new Date().toISOString(),
  },
};

function loadSaved(): SavedHomework {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SAVED;
    return { ...DEFAULT_SAVED, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SAVED;
  }
}

export const App: React.FC = () => {
  const [saved, setSaved] = useState<SavedHomework>(loadSaved);
  const [stage, setStage] = useState<StageId>('lab');
  const [muted, setMuted] = useState(false);
  const [coopOpen, setCoopOpen] = useState(false);
  const [incomingChallenge, setIncomingChallenge] = useState<CustomPatternSpec | null>(() =>
    typeof window !== 'undefined' ? decodeChallengeHash(window.location.hash) : null
  );

  // Persist homework progress locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {}
  }, [saved]);

  // Jump straight to Stage 3 if opened via a classmate #challenge=... URL
  useEffect(() => {
    if (incomingChallenge) {
      setStage('create');
    }
  }, [incomingChallenge]);

  const handleRemoteSync = useCallback((msg: CoopMessage) => {
    if (msg.type === 'sync_sticks' && msg.patternId && msg.figureN && msg.placedIds) {
      const figKey = `${msg.patternId}:${msg.figureN}`;
      setSaved((prev) => ({
        ...prev,
        placedByFigure: {
          ...prev.placedByFigure,
          [figKey]: msg.placedIds!,
        },
        receipt: {
          ...prev.receipt,
          coopPartners: Array.from(new Set([...prev.receipt.coopPartners, msg.sender])),
        },
      }));
    }
  }, []);

  const coop = useCoopRoom(saved.studentName || 'Classmate', handleRemoteSync);

  // Auto-join room if ?room=XXXX in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const room = params.get('room');
    if (room && coop.state.mode === 'solo') {
      coop.joinRoom(room);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track connected peers in craft receipt
  useEffect(() => {
    if (coop.state.connectedPeers.length > 0) {
      setSaved((prev) => ({
        ...prev,
        receipt: {
          ...prev.receipt,
          coopPartners: Array.from(
            new Set([...prev.receipt.coopPartners, ...coop.state.connectedPeers])
          ),
        },
      }));
    }
  }, [coop.state.connectedPeers]);

  const handleUpdatePlaced = (key: string, ids: string[], deltaSnaps = 0) => {
    const [patId, figStr] = key.split(':');
    const figN = Number(figStr);
    const pattern = getPatternById(patId as PatternDefinition['id']);
    const isComplete = ids.length === pattern.buildFigure(figN).length;

    setSaved((prev) => {
      const prevBuilt = prev.receipt.labBuiltFigures[patId] || [];
      const nextBuilt = isComplete
        ? Array.from(new Set([...prevBuilt, figN])).sort((a, b) => a - b)
        : prevBuilt.filter((n) => n !== figN);

      return {
        ...prev,
        placedByFigure: { ...prev.placedByFigure, [key]: ids },
        receipt: {
          ...prev.receipt,
          totalSnaps: prev.receipt.totalSnaps + deltaSnaps,
          labBuiltFigures: {
            ...prev.receipt.labBuiltFigures,
            [patId]: nextBuilt,
          },
        },
      };
    });

    coop.broadcast({
      type: 'sync_sticks',
      patternId: patId,
      figureN: figN,
      placedIds: ids,
    });
  };

  const handlePointerBoard = (pos: Point2D) => {
    if (coop.state.connectedPeers.length > 0) {
      coop.broadcast({ type: 'pointer', pointer: pos });
    }
  };

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  const handleResetAll = () => {
    if (window.confirm('Start a fresh Matchstick Homework sheet?')) {
      setSaved(DEFAULT_SAVED);
      setStage('lab');
    }
  };

  const stages: { id: StageId; label: string; shortLabel: string; icon: React.ReactNode }[] = [
    { id: 'lab', label: '1. 3D Matchstick Lab', shortLabel: '1. 3D Lab', icon: <Box className="w-4 h-4 shrink-0" /> },
    { id: 'proof', label: '2. Table & Rule Proof', shortLabel: '2. Rule Proof', icon: <Calculator className="w-4 h-4 shrink-0" /> },
    { id: 'create', label: '3. Invent & Challenge', shortLabel: '3. Invent', icon: <Wand2 className="w-4 h-4 shrink-0" /> },
    { id: 'poster', label: '4. A4 Poster', shortLabel: '4. A4 Poster', icon: <FileText className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen chart-paper-bg flex flex-col">
      {/* Top Navigation Header */}
      <header className="no-print sticky top-0 z-30 bg-[#FAF6EE]/92 backdrop-blur-md border-b-2 border-amber-200/80">
        <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-slate-800 flex items-center justify-center shadow-sm shrink-0">
              <div className="w-5 h-1.5 rounded-full bg-amber-300 relative rotate-[-35deg]">
                <span className="absolute -right-1 -top-0.5 w-2.5 h-2.5 rounded-full bg-rose-500" />
              </div>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1 className="font-display text-base sm:text-lg md:text-xl font-bold text-slate-800 leading-tight truncate">
                  Matchstick Algebra 3D
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-amber-200/80 text-amber-950 shrink-0">
                  Grade VII
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">
                Blender 3D Craft Desk · Build, Bust Traps, Prove & Collaborate
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCoopOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold border-2 transition cursor-pointer min-h-[36px] ${
                coop.state.connectedPeers.length > 0
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-amber-300 hover:border-slate-700'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">
                {coop.state.connectedPeers.length > 0 ? coop.state.roomCode : 'Co-op'}
              </span>
              <span className="hidden sm:inline">
                {coop.state.connectedPeers.length > 0
                  ? `Co-op (${coop.state.roomCode})`
                  : 'Invite Classmate'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleMute}
              title={muted ? 'Unmute wood sounds' : 'Mute wood sounds'}
              className="p-2 rounded-xl bg-white border border-amber-200 text-slate-600 hover:text-slate-900 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              title="Reset homework sheet"
              className="p-2 rounded-xl bg-white border border-amber-200 text-slate-500 hover:text-rose-600 cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4-Stage Stepper Tabs (2x2 clean grid on mobile, row on desktop) */}
        <div className="max-w-6xl mx-auto px-3 sm:px-4 pb-2.5 grid grid-cols-2 sm:flex gap-1.5 sm:gap-2">
          {stages.map((s) => {
            const active = stage === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStage(s.id)}
                className={`inline-flex items-center justify-center sm:justify-start gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl text-xs md:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'bg-white/80 text-slate-600 border border-amber-200 hover:bg-white'
                }`}
              >
                {s.icon}
                <span className="sm:hidden">{s.shortLabel}</span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Live Co-op Reaction Toast */}
      {coop.state.lastReaction && (
        <div className="no-print max-w-6xl mx-auto px-4 pt-3 w-full">
          <div
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold text-white shadow-sm"
            style={{ backgroundColor: coop.state.lastReaction.color }}
          >
            <span>{coop.state.lastReaction.sender}:</span>
            <span>{coop.state.lastReaction.text}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-4 py-4 sm:py-6">
        {stage === 'lab' && (
          <LabStage
            patternId={saved.patternId}
            onSelectPattern={(id) => setSaved((p) => ({ ...p, patternId: id, figureN: 1 }))}
            figureN={saved.figureN}
            onSelectFigure={(n) => setSaved((p) => ({ ...p, figureN: n }))}
            placedByFigure={saved.placedByFigure}
            onUpdatePlaced={handleUpdatePlaced}
            trapsCleared={saved.receipt.trapsCleared}
            onClearTrap={(patId) =>
              setSaved((p) => ({
                ...p,
                receipt: {
                  ...p.receipt,
                  trapsCleared: { ...p.receipt.trapsCleared, [patId]: true },
                },
              }))
            }
            clustersTagged={saved.receipt.clustersTagged}
            onTagCluster={(patId) =>
              setSaved((p) => ({
                ...p,
                receipt: {
                  ...p.receipt,
                  clustersTagged: { ...p.receipt.clustersTagged, [patId]: true },
                },
              }))
            }
            onPointerMoveBoard={handlePointerBoard}
            partnerCursors={coop.state.partnerCursor ? [coop.state.partnerCursor] : []}
            onGoToProof={() => setStage('proof')}
          />
        )}

        {stage === 'proof' && (
          <ProofStage
            key={saved.patternId}
            patternId={saved.patternId}
            placedByFigure={saved.placedByFigure}
            rulesProven={saved.receipt.rulesProven}
            onSaveProof={(patId, proof) =>
              setSaved((p) => ({
                ...p,
                receipt: {
                  ...p.receipt,
                  rulesProven: { ...p.receipt.rulesProven, [patId]: proof },
                },
              }))
            }
            onGoToCreate={() => setStage('create')}
          />
        )}

        {stage === 'create' && (
          <CreatorStage
            studentName={saved.studentName}
            customPattern={saved.customPattern}
            incomingChallenge={incomingChallenge}
            onSaveCustomPattern={(spec) =>
              setSaved((p) => ({
                ...p,
                customPattern: spec,
                receipt: { ...p.receipt, customCreated: true },
              }))
            }
            onClearIncomingChallenge={() => {
              setIncomingChallenge(null);
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
            }}
            onGoToPoster={() => setStage('poster')}
          />
        )}

        {stage === 'poster' && (
          <PosterStage
            studentName={saved.studentName}
            classSection={saved.classSection}
            onUpdateStudent={(name, section) =>
              setSaved((p) => ({ ...p, studentName: name, classSection: section }))
            }
            patternId={saved.patternId}
            receipt={saved.receipt}
            customPattern={saved.customPattern}
          />
        )}
      </main>

      <CoopModal
        open={coopOpen}
        onClose={() => setCoopOpen(false)}
        studentName={saved.studentName}
        onChangeName={(name) => setSaved((p) => ({ ...p, studentName: name }))}
        coopState={coop.state}
        onHostRoom={coop.hostRoom}
        onJoinRoom={coop.joinRoom}
        onLeaveRoom={coop.leaveRoom}
        onSendReaction={(text) => coop.broadcast({ type: 'reaction', reaction: text })}
      />
    </div>
  );
};
