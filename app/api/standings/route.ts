import { getStandingsPayload } from "@/lib/standingsPayload.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic"; // caching is owned by the headers below

// Why 30 seconds: every poll from every phone is a metered Vercel CDN request
// even on a cache HIT, so the window is a direct lever on the monthly budget.
// stale-while-revalidate keeps the board warm; stale-if-error keeps it alive
// for a day if Apps Script or the spreadsheet goes down.
const CACHE = "s-maxage=30, stale-while-revalidate=60, stale-if-error=86400";

export async function GET(req: Request) {
  try {
    const snap = await getStandingsPayload();
    const headers: Record<string, string> = snap.stale
      ? {
          "Content-Type": "application/json",
          ETag: snap.etag,
          "Vercel-CDN-Cache-Control": "s-maxage=10, stale-while-revalidate=60",
          "Cache-Control": "public, max-age=30",
        }
      : {
          "Content-Type": "application/json",
          ETag: snap.etag,
          "Vercel-CDN-Cache-Control": CACHE,
          "CDN-Cache-Control": CACHE,
          "Cache-Control": "public, max-age=90",
        };

    const reqTag = req.headers.get("if-none-match")?.replace(/^W\//i, "").trim();
    if (reqTag && reqTag === snap.etag) {
      return new Response(null, { status: 304, headers });
    }

    return new Response(snap.body, { headers });
  } catch (err) {
    console.error("standings route failed:", err);
    // Never leak the script URL, the token or a stack to the public page.
    return new Response(
      JSON.stringify({ ok: false, error: "Tally temporarily unavailable" }),
      {
        status: 503,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      },
    );
  }
}
