import React, { useState } from 'react';
import { Users, Copy, Check, X, Sparkles, LogOut } from 'lucide-react';
import type { CoopState } from '../hooks/useCoopRoom';

interface CoopModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
  onChangeName: (name: string) => void;
  coopState: CoopState;
  onHostRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendReaction: (text: string) => void;
}

const QUICK_REACTIONS = [
  'Nice catch! 👍',
  'Check the shared edge! 🔍',
  'Look at the +d cluster! ✨',
  'Ready for n = 6, 7! 🚀',
];

export const CoopModal: React.FC<CoopModalProps> = ({
  open,
  onClose,
  studentName,
  onChangeName,
  coopState,
  onHostRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendReaction,
}) => {
  const [joinInput, setJoinInput] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const inviteUrl = coopState.roomCode
    ? `${window.location.origin}${window.location.pathname}?room=${coopState.roomCode}`
    : '';

  const copyInvite = () => {
    if (!inviteUrl) return;
    navigator.clipboard?.writeText(inviteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {});
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#FAF6EE] rounded-3xl border-2 border-amber-300 shadow-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-teal-600 text-white">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-slate-800">
                Co-op Desk (Pair Mode)
              </h2>
              <p className="text-xs text-slate-500">Build 3D matchsticks live with a classmate!</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-amber-200/60 text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">Your First Name</label>
          <input
            type="text"
            value={studentName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="e.g., Maya"
            className="w-full rounded-xl border-2 border-amber-200 bg-white px-3 py-2 text-sm font-semibold focus:border-slate-800 outline-none"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-white border border-amber-200 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-500">Status</span>
            <span className="text-teal-700">{coopState.statusText}</span>
          </div>

          {coopState.mode === 'solo' ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={onHostRoom}
                className="w-full py-2.5 rounded-xl bg-teal-700 text-white font-bold text-sm hover:bg-teal-800 transition cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Create Live Co-op Room
              </button>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                  placeholder="Enter 4-letter code"
                  className="flex-1 rounded-xl border-2 border-amber-200 px-3 py-2 font-mono-math text-sm font-bold uppercase"
                />
                <button
                  type="button"
                  onClick={() => onJoinRoom(joinInput)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-white text-sm font-bold hover:bg-slate-900 cursor-pointer"
                >
                  Join
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between bg-[#faf6ee] p-3 rounded-xl border border-amber-200">
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-500">Room Code</p>
                  <p className="font-mono-math text-2xl font-bold text-slate-900 tracking-widest">
                    {coopState.roomCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-700 hover:bg-amber-50 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy Invite Link'}
                </button>
              </div>

              {coopState.connectedPeers.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                    Send Study Nudge
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REACTIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onSendReaction(r)}
                        className="px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-900 hover:bg-teal-100 cursor-pointer"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={onLeaveRoom}
                className="w-full py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-bold hover:bg-rose-50 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Leave Co-op Room
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
