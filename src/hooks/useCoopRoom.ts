import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';
import type { Point2D, StickSegment } from '../types/homework';

const ROOM_PREFIX = 'matchstick-lab-v1-';

export interface CoopMessage {
  type: 'sync_sticks' | 'pointer' | 'reaction' | 'hello';
  sender: string;
  color: string;
  patternId?: string;
  figureN?: number;
  placedIds?: string[];
  customSegments?: StickSegment[];
  pointer?: Point2D;
  reaction?: string;
}

export interface CoopState {
  mode: 'solo' | 'hosting' | 'joined';
  roomCode: string;
  connectedPeers: string[];
  statusText: string;
  lastReaction: { sender: string; text: string; color: string } | null;
  partnerCursor: { name: string; color: string; x: number; y: number } | null;
}

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const PALETTE = ['#0D948A', '#7C3AED', '#D9483B', '#2563EB', '#D97706'];

export function useCoopRoom(
  studentName: string,
  onRemoteSync: (msg: CoopMessage) => void
) {
  const [myColor] = useState(() => PALETTE[Math.floor(Math.random() * PALETTE.length)]);
  const [state, setState] = useState<CoopState>({
    mode: 'solo',
    roomCode: '',
    connectedPeers: [],
    statusText: 'Solo / Local Pair Mode',
    lastReaction: null,
    partnerCursor: null,
  });

  const peerRef = useRef<Peer | null>(null);
  const connsRef = useRef<DataConnection[]>([]);
  const onSyncRef = useRef(onRemoteSync);
  onSyncRef.current = onRemoteSync;

  const cleanup = useCallback(() => {
    connsRef.current.forEach((c) => {
      try {
        c.close();
      } catch {}
    });
    connsRef.current = [];
    if (peerRef.current) {
      try {
        peerRef.current.destroy();
      } catch {}
      peerRef.current = null;
    }
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const attachConn = useCallback(
    (conn: DataConnection) => {
      connsRef.current.push(conn);

      conn.on('open', () => {
        conn.send({
          type: 'hello',
          sender: studentName || 'Classmate',
          color: myColor,
        } satisfies CoopMessage);
      });

      conn.on('data', (raw) => {
        const msg = raw as CoopMessage;
        if (!msg || !msg.type) return;

        if (msg.type === 'hello') {
          setState((prev) => ({
            ...prev,
            connectedPeers: Array.from(new Set([...prev.connectedPeers, msg.sender])),
            statusText: `Connected with ${msg.sender}`,
          }));
        } else if (msg.type === 'pointer' && msg.pointer) {
          setState((prev) => ({
            ...prev,
            partnerCursor: {
              name: msg.sender,
              color: msg.color,
              x: msg.pointer!.x,
              y: msg.pointer!.y,
            },
          }));
        } else if (msg.type === 'reaction' && msg.reaction) {
          setState((prev) => ({
            ...prev,
            lastReaction: { sender: msg.sender, text: msg.reaction!, color: msg.color },
          }));
        } else if (msg.type === 'sync_sticks') {
          onSyncRef.current(msg);
        }
      });

      conn.on('close', () => {
        connsRef.current = connsRef.current.filter((c) => c !== conn);
        setState((prev) => ({
          ...prev,
          statusText: connsRef.current.length > 0 ? prev.statusText : 'Partner disconnected',
        }));
      });
    },
    [myColor, studentName]
  );

  const hostRoom = useCallback(() => {
    cleanup();
    const code = randomCode();
    const peer = new Peer(`${ROOM_PREFIX}${code}`);
    peerRef.current = peer;

    setState({
      mode: 'hosting',
      roomCode: code,
      connectedPeers: [],
      statusText: `Room ${code} ready — waiting for classmate...`,
      lastReaction: null,
      partnerCursor: null,
    });

    peer.on('connection', (conn) => {
      attachConn(conn);
    });

    peer.on('error', () => {
      setState((prev) => ({
        ...prev,
        statusText: 'P2P blocked on this network — local Pair Mode still works!',
      }));
    });
  }, [attachConn, cleanup]);

  const joinRoom = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!code) return;
      cleanup();

      const peer = new Peer();
      peerRef.current = peer;

      setState({
        mode: 'joined',
        roomCode: code,
        connectedPeers: [],
        statusText: `Joining room ${code}...`,
        lastReaction: null,
        partnerCursor: null,
      });

      peer.on('open', () => {
        const conn = peer.connect(`${ROOM_PREFIX}${code}`);
        attachConn(conn);
      });

      peer.on('error', () => {
        setState((prev) => ({
          ...prev,
          statusText: `Could not reach room ${code}. Check code or use Share Link!`,
        }));
      });
    },
    [attachConn, cleanup]
  );

  const leaveRoom = useCallback(() => {
    cleanup();
    setState({
      mode: 'solo',
      roomCode: '',
      connectedPeers: [],
      statusText: 'Solo / Local Pair Mode',
      lastReaction: null,
      partnerCursor: null,
    });
  }, [cleanup]);

  const broadcast = useCallback(
    (partial: Omit<CoopMessage, 'sender' | 'color'>) => {
      const msg: CoopMessage = {
        ...partial,
        sender: studentName || 'Classmate',
        color: myColor,
      };
      connsRef.current.forEach((c) => {
        if (c.open) {
          c.send(msg);
        }
      });
    },
    [myColor, studentName]
  );

  return { state, myColor, hostRoom, joinRoom, leaveRoom, broadcast };
}
