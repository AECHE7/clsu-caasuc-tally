import "server-only";
import { neon } from "@neondatabase/serverless";
import type { ArcadeGameId } from "./arcade";
import type { DuelLeaderboardRow, DuelOpenLobby, DuelRoom, DuelStatus } from "./duel";

type SqlClient = ReturnType<typeof neon>;

let cachedSql: SqlClient | null = null;
let tableReady: Promise<void> | null = null;

function getSql(): SqlClient {
  if (cachedSql) return cachedSql;
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured for 1v1 Arcade.");
  }
  cachedSql = neon(url);
  return cachedSql;
}

async function ensureTable(): Promise<SqlClient> {
  const sql = getSql();
  if (!tableReady) {
    tableReady = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS arcade_duels (
          code TEXT PRIMARY KEY,
          game TEXT NOT NULL DEFAULT 'dash',
          status TEXT NOT NULL DEFAULT 'waiting',
          redirect_code TEXT,
          seed INTEGER NOT NULL DEFAULT 0,
          duration_sec INTEGER NOT NULL DEFAULT 45,
          starts_at TIMESTAMPTZ,
          p1_id TEXT NOT NULL,
          p1_name TEXT NOT NULL,
          p1_school TEXT NOT NULL,
          p1_ready BOOLEAN NOT NULL DEFAULT FALSE,
          p1_score INTEGER NOT NULL DEFAULT 0,
          p1_combo INTEGER NOT NULL DEFAULT 0,
          p1_done BOOLEAN NOT NULL DEFAULT FALSE,
          p2_id TEXT,
          p2_name TEXT,
          p2_school TEXT,
          p2_ready BOOLEAN NOT NULL DEFAULT FALSE,
          p2_score INTEGER NOT NULL DEFAULT 0,
          p2_combo INTEGER NOT NULL DEFAULT 0,
          p2_done BOOLEAN NOT NULL DEFAULT FALSE,
          winner_slot TEXT,
          winner_school TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`
        CREATE INDEX IF NOT EXISTS idx_arcade_duels_status_updated
          ON arcade_duels (status, updated_at DESC)
      `;
    })().catch((err) => {
      tableReady = null;
      throw err;
    });
  }
  await tableReady;
  return sql;
}

function toIso(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

type DbRow = Record<string, unknown>;

function mapRow(row: DbRow): DuelRoom {
  const serverNow = toIso(row.server_now) ?? new Date().toISOString();
  return {
    code: String(row.code),
    game: (String(row.game) as ArcadeGameId) || "dash",
    status: (String(row.status) as DuelStatus) || "waiting",
    redirectCode: row.redirect_code ? String(row.redirect_code) : null,
    seed: Number(row.seed) || 0,
    durationSec: Number(row.duration_sec) || 45,
    startsAt: toIso(row.starts_at),
    serverNow,
    p1: {
      id: String(row.p1_id),
      name: String(row.p1_name),
      school: String(row.p1_school),
      ready: Boolean(row.p1_ready),
      score: Number(row.p1_score) || 0,
      combo: Number(row.p1_combo) || 0,
      done: Boolean(row.p1_done),
    },
    p2: row.p2_id
      ? {
          id: String(row.p2_id),
          name: String(row.p2_name ?? "Rival"),
          school: String(row.p2_school ?? "NEUST"),
          ready: Boolean(row.p2_ready),
          score: Number(row.p2_score) || 0,
          combo: Number(row.p2_combo) || 0,
          done: Boolean(row.p2_done),
        }
      : null,
    winnerSlot: row.winner_slot ? (String(row.winner_slot) as "p1" | "p2" | "draw") : null,
    winnerSchool: row.winner_school ? String(row.winner_school) : null,
    updatedAt: toIso(row.updated_at) ?? serverNow,
  };
}

function makeRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

async function finalizeIfExpired(sql: SqlClient, code: string): Promise<void> {
  await sql`
    UPDATE arcade_duels
    SET
      status = 'finished',
      winner_slot = CASE
        WHEN p1_score > p2_score THEN 'p1'
        WHEN p2_score > p1_score THEN 'p2'
        ELSE 'draw'
      END,
      winner_school = CASE
        WHEN p1_score > p2_score THEN p1_school
        WHEN p2_score > p1_score THEN p2_school
        ELSE NULL
      END,
      updated_at = NOW()
    WHERE code = ${code}
      AND status = 'playing'
      AND (
        (p1_done = TRUE AND p2_done = TRUE)
        OR (starts_at IS NOT NULL AND NOW() > starts_at + make_interval(secs => duration_sec + 8))
      )
  `;
}

export async function listLounge(): Promise<{
  lobbies: DuelOpenLobby[];
  leaderboard: DuelLeaderboardRow[];
  serverNow: string;
}> {
  const sql = await ensureTable();
  const [lobbyRows, leaderRows, nowRows] = await Promise.all([
    sql`
      SELECT code, game, p1_id, p1_name, p1_school, updated_at
      FROM arcade_duels
      WHERE status = 'waiting'
        AND p2_id IS NULL
        AND updated_at > NOW() - INTERVAL '15 minutes'
      ORDER BY updated_at DESC
      LIMIT 24
    ` as Promise<DbRow[]>,
    sql`
      SELECT winner_school AS school, COUNT(*)::INTEGER AS wins
      FROM arcade_duels
      WHERE status = 'finished'
        AND winner_school IS NOT NULL
      GROUP BY winner_school
      ORDER BY wins DESC, school ASC
      LIMIT 12
    ` as Promise<DbRow[]>,
    sql`SELECT NOW() AS server_now` as Promise<DbRow[]>,
  ]);

  const lobbies: DuelOpenLobby[] = lobbyRows.map((r) => ({
    code: String(r.code),
    game: (String(r.game) as ArcadeGameId) || "dash",
    hostId: String(r.p1_id),
    hostName: String(r.p1_name),
    hostSchool: String(r.p1_school),
    updatedAt: toIso(r.updated_at) ?? new Date().toISOString(),
  }));

  const leaderboard: DuelLeaderboardRow[] = leaderRows.map((r) => ({
    school: String(r.school),
    wins: Number(r.wins) || 0,
  }));

  const serverNow = toIso(nowRows[0]?.server_now) ?? new Date().toISOString();
  return { lobbies, leaderboard, serverNow };
}

export async function getRoom(code: string): Promise<DuelRoom | null> {
  const sql = await ensureTable();
  await finalizeIfExpired(sql, code);
  const rows = (await sql`
    SELECT *, NOW() AS server_now
    FROM arcade_duels
    WHERE code = ${code}
    LIMIT 1
  `) as DbRow[];
  if (!rows[0]) return null;
  return mapRow(rows[0]);
}

export async function createRoom(opts: {
  playerId: string;
  name: string;
  school: string;
  game: ArcadeGameId;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  await sql`
    DELETE FROM arcade_duels
    WHERE p1_id = ${opts.playerId} AND status = 'waiting'
  `;

  for (let attempt = 0; attempt < 6; attempt++) {
    const code = makeRoomCode();
    const inserted = (await sql`
      INSERT INTO arcade_duels (
        code, game, status, duration_sec,
        p1_id, p1_name, p1_school, p1_ready
      ) VALUES (
        ${code}, ${opts.game}, 'waiting', 45,
        ${opts.playerId}, ${opts.name}, ${opts.school}, FALSE
      )
      ON CONFLICT (code) DO NOTHING
      RETURNING *, NOW() AS server_now
    `) as DbRow[];
    if (inserted[0]) {
      return mapRow(inserted[0]);
    }
  }
  throw new Error("Could not allocate a room code. Please try again.");
}

export async function joinRoom(opts: {
  code: string;
  playerId: string;
  name: string;
  school: string;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  const existing = (await sql`
    SELECT *, NOW() AS server_now
    FROM arcade_duels
    WHERE code = ${opts.code}
    LIMIT 1
  `) as DbRow[];

  const row = existing[0];
  if (!row) {
    throw new Error(`Room "${opts.code}" was not found or has expired.`);
  }

  if (row.status === "redirected" && row.redirect_code) {
    return joinRoom({
      code: String(row.redirect_code),
      playerId: opts.playerId,
      name: opts.name,
      school: opts.school,
    });
  }

  // Already P1 or P2: sync name & school cleanly
  if (row.p1_id === opts.playerId) {
    const updated = (await sql`
      UPDATE arcade_duels
      SET p1_name = ${opts.name}, p1_school = ${opts.school}, updated_at = NOW()
      WHERE code = ${opts.code}
      RETURNING *, NOW() AS server_now
    `) as DbRow[];
    return mapRow(updated[0]);
  }
  if (row.p2_id === opts.playerId) {
    const updated = (await sql`
      UPDATE arcade_duels
      SET p2_name = ${opts.name}, p2_school = ${opts.school}, updated_at = NOW()
      WHERE code = ${opts.code}
      RETURNING *, NOW() AS server_now
    `) as DbRow[];
    return mapRow(updated[0]);
  }

  if (row.status !== "waiting" || row.p2_id) {
    throw new Error(`Room "${opts.code}" already has 2 players.`);
  }

  const joined = (await sql`
    UPDATE arcade_duels
    SET
      p2_id = ${opts.playerId},
      p2_name = ${opts.name},
      p2_school = ${opts.school},
      p2_ready = FALSE,
      p2_score = 0,
      p2_combo = 0,
      p2_done = FALSE,
      p1_ready = FALSE,
      status = 'ready',
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status = 'waiting'
      AND p2_id IS NULL
    RETURNING *, NOW() AS server_now
  `) as DbRow[];

  if (!joined[0]) {
    throw new Error(`Room "${opts.code}" was just claimed by another challenger.`);
  }
  return mapRow(joined[0]);
}

export async function quickMatch(opts: {
  playerId: string;
  name: string;
  school: string;
  game: ArcadeGameId;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  const candidates = (await sql`
    SELECT code, game
    FROM arcade_duels
    WHERE status = 'waiting'
      AND p2_id IS NULL
      AND p1_id <> ${opts.playerId}
      AND updated_at > NOW() - INTERVAL '10 minutes'
    ORDER BY (CASE WHEN game = ${opts.game} THEN 0 ELSE 1 END), updated_at ASC
    LIMIT 3
  `) as DbRow[];

  for (const c of candidates) {
    try {
      return await joinRoom({
        code: String(c.code),
        playerId: opts.playerId,
        name: opts.name,
        school: opts.school,
      });
    } catch {
      // Another challenger grabbed it; try next candidate
    }
  }

  return createRoom(opts);
}

export async function arrangeMatch(opts: {
  codeA: string;
  codeB: string;
  game?: ArcadeGameId;
}): Promise<DuelRoom> {
  if (opts.codeA === opts.codeB) {
    throw new Error("Pick two different waiting players to arrange a 1v1 match.");
  }
  const sql = await ensureTable();
  const rows = (await sql`
    SELECT *
    FROM arcade_duels
    WHERE code IN (${opts.codeA}, ${opts.codeB})
  `) as DbRow[];

  const roomA = rows.find((r) => String(r.code) === opts.codeA);
  const roomB = rows.find((r) => String(r.code) === opts.codeB);
  if (!roomA || !roomB) {
    throw new Error("One of the selected lobbies is no longer waiting.");
  }
  if (roomA.status !== "waiting" || roomB.status !== "waiting" || roomA.p2_id || roomB.p2_id) {
    throw new Error("Both selected players must still be waiting in open lobbies.");
  }
  if (roomA.p1_id === roomB.p1_id) {
    throw new Error("Cannot pair a player against themselves.");
  }

  const finalGame = opts.game ?? ((String(roomA.game) as ArcadeGameId) || "dash");
  const paired = (await sql`
    UPDATE arcade_duels
    SET
      p2_id = ${String(roomB.p1_id)},
      p2_name = ${String(roomB.p1_name)},
      p2_school = ${String(roomB.p1_school)},
      p2_ready = FALSE,
      p2_score = 0,
      p2_combo = 0,
      p2_done = FALSE,
      p1_ready = FALSE,
      p1_score = 0,
      p1_combo = 0,
      p1_done = FALSE,
      game = ${finalGame},
      status = 'ready',
      updated_at = NOW()
    WHERE code = ${opts.codeA}
      AND status = 'waiting'
      AND p2_id IS NULL
    RETURNING *, NOW() AS server_now
  `) as DbRow[];

  if (!paired[0]) {
    throw new Error("Could not pair those lobbies — try refreshing the lounge.");
  }

  await sql`
    UPDATE arcade_duels
    SET
      status = 'redirected',
      redirect_code = ${opts.codeA},
      updated_at = NOW()
    WHERE code = ${opts.codeB}
      AND status = 'waiting'
  `;

  return mapRow(paired[0]);
}

export async function setRoomGame(opts: {
  code: string;
  playerId: string;
  game: ArcadeGameId;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  const updated = (await sql`
    UPDATE arcade_duels
    SET
      game = ${opts.game},
      p1_ready = FALSE,
      p2_ready = FALSE,
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status IN ('waiting', 'ready')
      AND (p1_id = ${opts.playerId} OR p2_id = ${opts.playerId})
    RETURNING *, NOW() AS server_now
  `) as DbRow[];

  if (!updated[0]) {
    throw new Error("Cannot change game right now.");
  }
  return mapRow(updated[0]);
}

export async function setPlayerReady(opts: {
  code: string;
  playerId: string;
  ready: boolean;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  const updated = (await sql`
    UPDATE arcade_duels
    SET
      p1_ready = CASE WHEN p1_id = ${opts.playerId} THEN ${opts.ready} ELSE p1_ready END,
      p2_ready = CASE WHEN p2_id = ${opts.playerId} THEN ${opts.ready} ELSE p2_ready END,
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status IN ('waiting', 'ready')
      AND (p1_id = ${opts.playerId} OR p2_id = ${opts.playerId})
    RETURNING *, NOW() AS server_now
  `) as DbRow[];

  const row = updated[0];
  if (!row) {
    throw new Error("Room is not ready for check-in.");
  }

  if (row.status === "ready" && row.p2_id && row.p1_ready === true && row.p2_ready === true) {
    const seed = Math.floor(Math.random() * 2_147_483_646) + 1;
    const started = (await sql`
      UPDATE arcade_duels
      SET
        status = 'playing',
        seed = ${seed},
        starts_at = NOW() + INTERVAL '3 seconds',
        p1_score = 0,
        p1_combo = 0,
        p1_done = FALSE,
        p2_score = 0,
        p2_combo = 0,
        p2_done = FALSE,
        winner_slot = NULL,
        winner_school = NULL,
        updated_at = NOW()
      WHERE code = ${opts.code}
        AND status = 'ready'
        AND p2_id IS NOT NULL
        AND p1_ready = TRUE
        AND p2_ready = TRUE
      RETURNING *, NOW() AS server_now
    `) as DbRow[];
    if (started[0]) return mapRow(started[0]);
  }

  return mapRow(row);
}

export async function heartbeatScore(opts: {
  code: string;
  playerId: string;
  score: number;
  combo: number;
}): Promise<DuelRoom | null> {
  const sql = await ensureTable();
  await sql`
    UPDATE arcade_duels
    SET
      p1_score = CASE WHEN p1_id = ${opts.playerId} AND p1_done = FALSE THEN ${opts.score} ELSE p1_score END,
      p1_combo = CASE WHEN p1_id = ${opts.playerId} AND p1_done = FALSE THEN ${opts.combo} ELSE p1_combo END,
      p2_score = CASE WHEN p2_id = ${opts.playerId} AND p2_done = FALSE THEN ${opts.score} ELSE p2_score END,
      p2_combo = CASE WHEN p2_id = ${opts.playerId} AND p2_done = FALSE THEN ${opts.combo} ELSE p2_combo END,
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status = 'playing'
      AND (p1_id = ${opts.playerId} OR p2_id = ${opts.playerId})
  `;
  return getRoom(opts.code);
}

export async function finishPlayer(opts: {
  code: string;
  playerId: string;
  score: number;
  combo: number;
}): Promise<DuelRoom | null> {
  const sql = await ensureTable();
  await sql`
    UPDATE arcade_duels
    SET
      p1_score = CASE WHEN p1_id = ${opts.playerId} THEN GREATEST(p1_score, ${opts.score}) ELSE p1_score END,
      p1_combo = CASE WHEN p1_id = ${opts.playerId} THEN GREATEST(p1_combo, ${opts.combo}) ELSE p1_combo END,
      p1_done = CASE WHEN p1_id = ${opts.playerId} THEN TRUE ELSE p1_done END,
      p2_score = CASE WHEN p2_id = ${opts.playerId} THEN GREATEST(p2_score, ${opts.score}) ELSE p2_score END,
      p2_combo = CASE WHEN p2_id = ${opts.playerId} THEN GREATEST(p2_combo, ${opts.combo}) ELSE p2_combo END,
      p2_done = CASE WHEN p2_id = ${opts.playerId} THEN TRUE ELSE p2_done END,
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status = 'playing'
      AND (p1_id = ${opts.playerId} OR p2_id = ${opts.playerId})
  `;
  return getRoom(opts.code);
}

export async function requestRematch(opts: {
  code: string;
  playerId: string;
}): Promise<DuelRoom> {
  const sql = await ensureTable();
  const updated = (await sql`
    UPDATE arcade_duels
    SET
      status = CASE WHEN p2_id IS NOT NULL THEN 'ready' ELSE 'waiting' END,
      p1_ready = (p1_id = ${opts.playerId}),
      p2_ready = (p2_id = ${opts.playerId}),
      p1_score = 0,
      p1_combo = 0,
      p1_done = FALSE,
      p2_score = 0,
      p2_combo = 0,
      p2_done = FALSE,
      starts_at = NULL,
      winner_slot = NULL,
      winner_school = NULL,
      updated_at = NOW()
    WHERE code = ${opts.code}
      AND status = 'finished'
      AND (p1_id = ${opts.playerId} OR p2_id = ${opts.playerId})
    RETURNING *, NOW() AS server_now
  `) as DbRow[];

  if (!updated[0]) {
    throw new Error("Could not start rematch.");
  }
  return mapRow(updated[0]);
}

export async function leaveRoom(opts: {
  code: string;
  playerId: string;
}): Promise<{ ok: true }> {
  const sql = await ensureTable();
  const rows = (await sql`
    SELECT *
    FROM arcade_duels
    WHERE code = ${opts.code}
    LIMIT 1
  `) as DbRow[];
  const row = rows[0];
  if (!row) return { ok: true };

  if (row.status === "waiting" && row.p1_id === opts.playerId) {
    await sql`DELETE FROM arcade_duels WHERE code = ${opts.code}`;
    return { ok: true };
  }

  if (row.p2_id === opts.playerId) {
    if (row.status === "finished") {
      // Preserve finished match history on leaderboard, just clear P2? Better: keep finished record intact!
      return { ok: true };
    }
    await sql`
      UPDATE arcade_duels
      SET
        p2_id = NULL,
        p2_name = NULL,
        p2_school = NULL,
        p2_ready = FALSE,
        p2_score = 0,
        p2_combo = 0,
        p2_done = FALSE,
        p1_ready = FALSE,
        status = 'waiting',
        updated_at = NOW()
      WHERE code = ${opts.code} AND status = 'ready'
    `;
    return { ok: true };
  }

  if (row.p1_id === opts.playerId) {
    if (row.status === "finished") {
      return { ok: true };
    }
    if (row.p2_id) {
      await sql`
        UPDATE arcade_duels
        SET
          p1_id = p2_id,
          p1_name = p2_name,
          p1_school = p2_school,
          p1_ready = FALSE,
          p1_score = 0,
          p1_combo = 0,
          p1_done = FALSE,
          p2_id = NULL,
          p2_name = NULL,
          p2_school = NULL,
          p2_ready = FALSE,
          p2_score = 0,
          p2_combo = 0,
          p2_done = FALSE,
          status = 'waiting',
          updated_at = NOW()
        WHERE code = ${opts.code} AND status = 'ready'
      `;
    } else {
      await sql`DELETE FROM arcade_duels WHERE code = ${opts.code}`;
    }
  }

  return { ok: true };
}
