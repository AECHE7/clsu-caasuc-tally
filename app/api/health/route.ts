import { readSheet } from "@/lib/sheets.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Lightweight pre-event diagnostics endpoint.
 * Never exposes tokens, script URLs, or internal stack traces.
 */
export async function GET() {
  const started = Date.now();
  const envReady = {
    appsScriptUrl: Boolean(process.env.APPS_SCRIPT_URL),
    publicToken: Boolean(process.env.APPS_SCRIPT_TOKEN),
    adminToken: Boolean(process.env.APPS_SCRIPT_ADMIN_TOKEN),
    staffKey: Boolean(process.env.STAFF_KEY),
    adminKey: Boolean(process.env.ADMIN_KEY),
  };

  try {
    const sheet = await readSheet("public");
    return Response.json(
      {
        ok: true,
        status: "healthy",
        latencyMs: Date.now() - started,
        schools: sheet.schools.length,
        competitions: sheet.competitions.length,
        publishedRows: sheet.counts.published,
        sourceUpdatedAt: sheet.sourceUpdatedAt,
        envReady,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        ok: false,
        status: "degraded",
        latencyMs: Date.now() - started,
        error: "Upstream sheet check failed",
        envReady,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
