import { readSheet } from "@/lib/sheets.server";
import { buildStandings, buildResults } from "@/lib/standings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic"; // caching is owned by the headers below

// Why 30 seconds: every poll from every phone is a metered Vercel CDN request
// even on a cache HIT, so the window is a direct lever on the monthly budget.
// stale-while-revalidate keeps the board warm; stale-if-error keeps it alive
// for a day if Apps Script or the spreadsheet goes down.
const CACHE = "s-maxage=30, stale-while-revalidate=60, stale-if-error=86400";

// Survives between invocations of the same warm function instance. It does not
// coalesce across instances, but it turns a post-deploy cold-cache stampede
// from "blank board" into "slightly stale board".
let lastGood: { body: string; at: number } | null = null;
let inFlight: Promise<string> | null = null;

async function build(): Promise<string> {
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
  return JSON.stringify({
    ok: true,
    // When the sheet was read, not when this JSON was assembled — the client
    // uses it to decide whether the board is actually fresh.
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
    // Only the published count. Publishing "18 results are decided but
    // withheld" would be a small but real leak before an awarding ceremony.
    counts: { published: counts.published },
    warningCount: warnings.length,
  });
}

export async function GET() {
  try {
    // Concurrent invocations inside one instance share a single upstream call.
    inFlight = inFlight ?? build().finally(() => { inFlight = null; });
    const body = await inFlight;
    lastGood = { body, at: Date.now() };
    return new Response(body, {
      headers: {
        "Content-Type": "application/json",
        "Vercel-CDN-Cache-Control": CACHE,
        "CDN-Cache-Control": CACHE,
        "Cache-Control": "public, max-age=90",
      },
    });
  } catch (err) {
    console.error("standings route failed:", err);
    if (lastGood) {
      return new Response(lastGood.body, {
        headers: {
          "Content-Type": "application/json",
          "Vercel-CDN-Cache-Control": "s-maxage=10, stale-while-revalidate=60",
          "Cache-Control": "public, max-age=30",
        },
      });
    }
    // Never leak the script URL, the token or a stack to the public page.
    return new Response(
      JSON.stringify({ ok: false, error: "Tally temporarily unavailable" }),
      { status: 503, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } },
    );
  }
}
