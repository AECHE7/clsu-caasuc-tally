import type { ArcadeGameId } from "@/lib/arcade";
import { normalizeRoomCode } from "@/lib/duel";
import {
  arrangeMatch,
  createRoom,
  finishPlayer,
  getRoom,
  heartbeatScore,
  joinRoom,
  leaveRoom,
  listLounge,
  quickMatch,
  requestRematch,
  setPlayerReady,
  setRoomGame,
} from "@/lib/duelStore.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const VALID_GAMES = new Set<ArcadeGameId>(["dash", "catch", "match", "beat"]);
const VALID_SCHOOLS = new Set([
  "CLSU",
  "NEUST",
  "PSAU",
  "BASC",
  "TSU",
  "BPSU",
  "PRMSU",
  "PSU",
  "ASCOT",
  "TAU",
  "NAAP",
  "PMMA",
]);

function sanitizeGame(raw: unknown): ArcadeGameId {
  const s = String(raw ?? "dash").toLowerCase() as ArcadeGameId;
  return VALID_GAMES.has(s) ? s : "dash";
}

function sanitizeSchool(raw: unknown): string {
  const s = String(raw ?? "CLSU").toUpperCase().trim();
  return VALID_SCHOOLS.has(s) ? s : "CLSU";
}

function sanitizeName(raw: unknown): string {
  const cleaned = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 22);
  return cleaned || "CAASUC Player";
}

function sanitizePlayerId(raw: unknown): string {
  const cleaned = String(raw ?? "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
  if (cleaned.length < 6) {
    throw new Error("Missing valid player ID.");
  }
  return cleaned;
}

function sanitizeInt(raw: unknown, max: number): number {
  const n = Math.floor(Number(raw) || 0);
  return Math.max(0, Math.min(max, n));
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const codeParam = searchParams.get("code");
    if (codeParam) {
      const code = normalizeRoomCode(codeParam);
      if (!code) {
        return Response.json({ ok: false, error: "Invalid room code." }, { status: 400, headers: NO_STORE });
      }
      const room = await getRoom(code);
      if (!room) {
        return Response.json({ ok: false, error: "Room not found." }, { status: 404, headers: NO_STORE });
      }
      const roomEtag = `"${room.updatedAt}|${room.status}|${room.p1.score}|${room.p2?.score ?? 0}|${room.p1.ready}|${room.p2?.ready ?? false}"`;
      const reqTag = req.headers.get("if-none-match")?.replace(/^W\//i, "").trim();
      if (reqTag && reqTag === roomEtag) {
        return new Response(null, {
          status: 304,
          headers: { ...NO_STORE, ETag: roomEtag },
        });
      }
      return Response.json({ ok: true, room }, { headers: { ...NO_STORE, ETag: roomEtag } });
    }

    const lounge = await listLounge();
    return Response.json({ ok: true, ...lounge }, { headers: NO_STORE });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Could not load 1v1 lobby." },
      { status: 500, headers: NO_STORE },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body?.action ?? "").trim();

    if (action === "create") {
      const room = await createRoom({
        playerId: sanitizePlayerId(body.playerId),
        name: sanitizeName(body.name),
        school: sanitizeSchool(body.school),
        game: sanitizeGame(body.game),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "join") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Enter a valid 6-character room code.");
      const room = await joinRoom({
        code,
        playerId: sanitizePlayerId(body.playerId),
        name: sanitizeName(body.name),
        school: sanitizeSchool(body.school),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "quickMatch") {
      const room = await quickMatch({
        playerId: sanitizePlayerId(body.playerId),
        name: sanitizeName(body.name),
        school: sanitizeSchool(body.school),
        game: sanitizeGame(body.game),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "arrange") {
      const codeA = normalizeRoomCode(String(body.codeA ?? ""));
      const codeB = normalizeRoomCode(String(body.codeB ?? ""));
      if (!codeA || !codeB) throw new Error("Select two waiting lobbies to pair.");
      const room = await arrangeMatch({
        codeA,
        codeB,
        game: body.game ? sanitizeGame(body.game) : undefined,
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "setGame") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Missing room code.");
      const room = await setRoomGame({
        code,
        playerId: sanitizePlayerId(body.playerId),
        game: sanitizeGame(body.game),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "ready") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Missing room code.");
      const room = await setPlayerReady({
        code,
        playerId: sanitizePlayerId(body.playerId),
        ready: Boolean(body.ready),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "heartbeat") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Missing room code.");
      const room = await heartbeatScore({
        code,
        playerId: sanitizePlayerId(body.playerId),
        score: sanitizeInt(body.score, 99999),
        combo: sanitizeInt(body.combo, 999),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "finish") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Missing room code.");
      const room = await finishPlayer({
        code,
        playerId: sanitizePlayerId(body.playerId),
        score: sanitizeInt(body.score, 99999),
        combo: sanitizeInt(body.combo, 999),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "rematch") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) throw new Error("Missing room code.");
      const room = await requestRematch({
        code,
        playerId: sanitizePlayerId(body.playerId),
      });
      return Response.json({ ok: true, room }, { headers: NO_STORE });
    }

    if (action === "leave") {
      const code = normalizeRoomCode(String(body.code ?? ""));
      if (!code) return Response.json({ ok: true }, { headers: NO_STORE });
      const res = await leaveRoom({
        code,
        playerId: sanitizePlayerId(body.playerId),
      });
      return Response.json(res, { headers: NO_STORE });
    }

    return Response.json(
      { ok: false, error: `Unknown duel action "${action}".` },
      { status: 400, headers: NO_STORE },
    );
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "Duel action failed." },
      { status: 400, headers: NO_STORE },
    );
  }
}
