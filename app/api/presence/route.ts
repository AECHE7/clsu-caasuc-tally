export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lightweight active-viewer presence tracker (in-memory sliding 90s TTL).
 * Tracks anonymous per-tab session IDs with zero database cost or PII.
 */
const TTL_MS = 90_000;
const activeViewers = new Map<string, number>();

function pruneAndCount(now: number): number {
  for (const [id, lastSeen] of activeViewers) {
    if (now - lastSeen > TTL_MS) activeViewers.delete(id);
  }
  return activeViewers.size;
}

export async function GET() {
  const viewers = Math.max(1, pruneAndCount(Date.now()));
  return Response.json(
    { ok: true, viewers },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: Request) {
  const now = Date.now();
  let sid = "";
  try {
    const body = (await req.json()) as { sid?: string; leaving?: boolean };
    sid = String(body?.sid ?? "").trim().slice(0, 48);
    if (sid && body?.leaving) {
      activeViewers.delete(sid);
      return Response.json(
        { ok: true, viewers: pruneAndCount(now) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  } catch {
    // ignore malformed body
  }

  if (sid && activeViewers.size < 20_000) {
    activeViewers.set(sid, now);
  }
  const viewers = Math.max(1, pruneAndCount(now));
  return Response.json(
    { ok: true, viewers },
    { headers: { "Cache-Control": "no-store" } },
  );
}
