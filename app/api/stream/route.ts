import { readSheet } from "@/lib/sheets.server";
import { buildResults, buildStandings } from "@/lib/standings";
import { getLiveRevision } from "@/lib/liveSignal.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Server-Sent Events (SSE) live stream for real-time updates on /display and /.
 * Streams an initial snapshot and checks for sheet updates every 15s for up to
 * 50s before closing cleanly (EventSource automatically reconnects).
 */
export async function GET(req: Request) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };

      const fetchSnapshot = async () => {
        const sheet = await readSheet("public");
        return {
          ok: true,
          updatedAt: sheet.sourceUpdatedAt ?? new Date().toISOString(),
          eventName: process.env.NEXT_PUBLIC_EVENT_NAME ?? "CAASUC 3 RCAF 2026",
          pollMs: sheet.pollMs,
          banner: sheet.banner,
          incomingEvent: sheet.incomingEvent,
          holdStandings: sheet.holdStandings,
          standings: buildStandings(sheet.rows, sheet.schools),
          results: buildResults(sheet.rows, sheet.schools),
          competitions: sheet.competitions,
          news: sheet.news.filter((n) => n.published),
          totalCompetitions: sheet.competitions.length,
          counts: { published: sheet.counts.published },
          warningCount: sheet.warnings.length,
        };
      };

      let lastStamp = "";
      let lastRev = getLiveRevision();
      const pushIfChanged = async (force = false) => {
        try {
          const snap = await fetchSnapshot();
          const rev = getLiveRevision();
          const sig = `${snap.updatedAt}|${snap.counts.published}|${snap.banner ?? ""}|${snap.incomingEvent ?? ""}|${snap.holdStandings}|${rev}`;
          if (force || sig !== lastStamp || rev !== lastRev) {
            lastStamp = sig;
            lastRev = rev;
            send("standings", snap);
          } else {
            send("ping", { at: Date.now() });
          }
        } catch {
          send("ping", { at: Date.now() });
        }
      };

      await pushIfChanged(true);

      const started = Date.now();
      const timer = setInterval(async () => {
        if (closed || req.signal.aborted || Date.now() - started >= 48_000) {
          clearInterval(timer);
          if (!closed) {
            closed = true;
            try {
              controller.close();
            } catch {
              // already closed
            }
          }
          return;
        }
        await pushIfChanged(false);
      }, 8_000);

      req.signal.addEventListener("abort", () => {
        closed = true;
        clearInterval(timer);
        try {
          controller.close();
        } catch {
          // ignore
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
