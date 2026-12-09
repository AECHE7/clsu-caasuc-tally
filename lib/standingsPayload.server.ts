import "server-only";
import { createHash } from "node:crypto";
import { getCache } from "@vercel/functions";
import { readSheet } from "./sheets.server";
import { buildResults, buildStandings } from "./standings";
import type { Tally } from "./useTally";

export type StandingsSnapshot = {
  body: string;
  data: Tally;
  etag: string;
  at: number;
};

const RUNTIME_CACHE_KEY = "standings:v1";
const RUNTIME_CACHE_TAG = "standings-snapshot";

let lastGood: StandingsSnapshot | null = null;
let inFlight: Promise<StandingsSnapshot> | null = null;

function computeEtag(body: string): string {
  return `"${createHash("sha1").update(body).digest("base64url")}"`;
}

async function buildFreshSnapshot(): Promise<StandingsSnapshot> {
  const {
    schools,
    competitions,
    rows,
    news,
    warnings,
    counts,
    sourceUpdatedAt,
    pollMs,
    banner,
    incomingEvent,
    holdStandings,
  } = await readSheet();

  const data: Tally = {
    ok: true,
    updatedAt: sourceUpdatedAt ?? new Date().toISOString(),
    eventName: process.env.NEXT_PUBLIC_EVENT_NAME ?? "CAASUC 3 RCAF 2026",
    pollMs,
    banner,
    incomingEvent,
    holdStandings,
    standings: buildStandings(rows, schools),
    results: buildResults(rows, schools),
    competitions,
    news: news.filter((n) => n.published),
    totalCompetitions: competitions.length,
    counts: { published: counts.published },
    warningCount: warnings.length,
  };

  const body = JSON.stringify(data);
  const snap: StandingsSnapshot = {
    body,
    data,
    etag: computeEtag(body),
    at: Date.now(),
  };

  lastGood = snap;
  try {
    const cache = getCache();
    await cache.set(RUNTIME_CACHE_KEY, snap, {
      ttl: 45,
      tags: [RUNTIME_CACHE_TAG],
      name: RUNTIME_CACHE_TAG,
    });
  } catch {
    // Local dev or outside Vercel Runtime Cache: memory fallback still active
  }
  return snap;
}

export async function getStandingsPayload(): Promise<
  StandingsSnapshot & { stale: boolean }
> {
  // 1. Check shared cross-instance Runtime Cache first (avoids cold-start stampede)
  try {
    const cached = (await getCache().get(RUNTIME_CACHE_KEY)) as StandingsSnapshot | null;
    if (
      cached &&
      typeof cached.body === "string" &&
      cached.data?.ok === true &&
      Date.now() - cached.at < 30_000
    ) {
      lastGood = cached;
      return { ...cached, stale: false };
    }
  } catch {
    // Runtime Cache unavailable locally; proceed cleanly
  }

  // 2. Coalesce concurrent upstream fetches inside this instance
  try {
    inFlight =
      inFlight ??
      buildFreshSnapshot().finally(() => {
        inFlight = null;
      });
    const snap = await inFlight;
    return { ...snap, stale: false };
  } catch (err) {
    if (lastGood) {
      return { ...lastGood, stale: true };
    }
    throw err;
  }
}

export async function invalidateStandingsCache(): Promise<void> {
  lastGood = null;
  try {
    await getCache().expireTag(RUNTIME_CACHE_TAG);
  } catch {
    // Ignore outside Vercel runtime
  }
}
