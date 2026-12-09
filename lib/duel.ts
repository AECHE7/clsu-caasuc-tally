import type { ArcadeGameId } from "./arcade";

export type DuelStatus = "waiting" | "ready" | "playing" | "finished" | "redirected";

export type DuelPlayerSlot = {
  id: string;
  name: string;
  school: string;
  ready: boolean;
  score: number;
  combo: number;
  done: boolean;
};

export type DuelRoom = {
  code: string;
  game: ArcadeGameId;
  status: DuelStatus;
  redirectCode: string | null;
  seed: number;
  durationSec: number;
  startsAt: string | null;
  serverNow: string;
  p1: DuelPlayerSlot;
  p2: DuelPlayerSlot | null;
  winnerSlot: "p1" | "p2" | "draw" | null;
  winnerSchool: string | null;
  updatedAt: string;
};

export type DuelOpenLobby = {
  code: string;
  game: ArcadeGameId;
  hostName: string;
  hostSchool: string;
  hostId: string;
  updatedAt: string;
};

export type DuelLeaderboardRow = {
  school: string;
  wins: number;
};

export type DuelLoungeResponse = {
  ok: true;
  lobbies: DuelOpenLobby[];
  leaderboard: DuelLeaderboardRow[];
  serverNow: string;
};

export type DuelRoomResponse = {
  ok: true;
  room: DuelRoom;
};

const PLAYER_ID_KEY = "caasuc3_duel_pid_v1";

/**
 * Deterministic Mulberry32 PRNG so both players receive identical spawns & decks.
 */
export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getOrCreateDuelPlayerId(): string {
  try {
    const existing = localStorage.getItem(PLAYER_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,32}$/.test(existing)) {
      return existing;
    }
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let generated = "";
    const bytes = new Uint8Array(16);
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    for (let i = 0; i < bytes.length; i++) {
      generated += alphabet[bytes[i] % alphabet.length];
    }
    localStorage.setItem(PLAYER_ID_KEY, generated);
    return generated;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
}

export async function duelRequest<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/duel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
  if (!res.ok || !json.ok) {
    throw new Error(json.error ?? `Duel request failed (HTTP ${res.status})`);
  }
  return json as T;
}
