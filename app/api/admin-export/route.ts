import { cookies } from "next/headers";
import { checkAuthCookies } from "@/lib/auth.server";
import { readSheet } from "@/lib/sheets.server";
import { buildStandings } from "@/lib/standings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function csvCell(v: string | number): string {
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function GET() {
  const store = await cookies();
  const { isAdmin } = checkAuthCookies(store);
  if (!isAdmin) {
    return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sheet = await readSheet("admin");
    const standings = buildStandings(sheet.rows, sheet.schools);
    const lines = [
      ["Position", "Code", "University", "1st (Gold)", "2nd (Silver)", "3rd (Bronze)", "4th", "5th", "Participations", "Total Points"]
        .map(csvCell)
        .join(","),
      ...standings.map((r) =>
        [
          r.points > 0 ? r.position : "-",
          r.school,
          r.name,
          r.medals[0],
          r.medals[1],
          r.medals[2],
          r.medals[3],
          r.medals[4],
          r.participations,
          r.points,
        ]
          .map(csvCell)
          .join(","),
      ),
    ];

    const dateTag = new Date().toISOString().slice(0, 10);
    return new Response(lines.join("\r\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="caasuc3-standings-${dateTag}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return Response.json(
      { ok: false, error: "Could not export standings from Google Sheets." },
      { status: 503 },
    );
  }
}
