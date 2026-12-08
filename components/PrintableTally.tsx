import type { Standing } from "@/lib/standings";
import SchoolBadge from "./SchoolBadge";

function formatPrintStamp(iso: string | undefined) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleString("en-PH", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Manila",
    }) + " PHT"
  );
}

export default function PrintableTally({
  eventName,
  standings,
  eventsPublished,
  totalCompetitions,
  updatedAt,
}: {
  eventName: string;
  standings: Standing[];
  eventsPublished: number;
  totalCompetitions: number;
  updatedAt?: string;
}) {
  const tiedAt = new Set(
    standings
      .filter((r) => r.points > 0)
      .map((r) => r.position)
      .filter((p, i, a) => a.indexOf(p) !== i),
  );

  const totals = standings.reduce(
    (acc, r) => ({
      g: acc.g + r.medals[0],
      s: acc.s + r.medals[1],
      b: acc.b + r.medals[2],
      p4: acc.p4 + r.medals[3],
      p5: acc.p5 + r.medals[4],
      part: acc.part + r.participations,
      pts: acc.pts + r.points,
    }),
    { g: 0, s: 0, b: 0, p4: 0, p5: 0, part: 0, pts: 0 },
  );

  return (
    <section className="print-sheet" aria-hidden="true">
      {/* Official Templated Header */}
      <div className="ps-header">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logos/rcaf-2026-logo.png"
          alt="CAASUC 3 RCAF 2026"
          className="ps-festival-logo"
        />
        <div className="ps-title-block">
          <div className="ps-eyebrow">Regional Culture and the Arts Festival</div>
          <h1 className="ps-title">{eventName} — Medal Tally</h1>
          <div className="ps-sub">
            6–10 December 2026 · Nueva Ecija University of Science and Technology, Cabanatuan City
          </div>
        </div>
        <div className="ps-right-seals">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/flat/CLSU.png" alt="CLSU" className="ps-seal" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logos/clsu-cao-green.png"
            alt="CLSU Cultural Affairs Office"
            className="ps-seal"
          />
        </div>
      </div>

      {/* Metadata Strip */}
      <div className="ps-meta-bar">
        <span>
          <strong>Status:</strong> Unofficial Live Tally
        </span>
        <span>
          <strong>Events Published:</strong> {eventsPublished} / {totalCompetitions}
        </span>
        <span>
          <strong>Competing SUCs:</strong> {standings.length}
        </span>
        <span>
          <strong>As of:</strong> {formatPrintStamp(updatedAt)}
        </span>
      </div>

      {/* Official Standings Table */}
      <table className="ps-table">
        <thead>
          <tr>
            <th className="ps-c-rank">Rank</th>
            <th className="ps-c-school">State University / College</th>
            <th className="ps-c-num ps-gold">1st</th>
            <th className="ps-c-num ps-silver">2nd</th>
            <th className="ps-c-num ps-bronze">3rd</th>
            <th className="ps-c-num">4th</th>
            <th className="ps-c-num">5th</th>
            <th className="ps-c-num">Part.</th>
            <th className="ps-c-pts">Points</th>
          </tr>
        </thead>
        <tbody>
          {standings.map((r) => (
            <tr key={r.school} className={r.position <= 3 && r.points > 0 ? "ps-top-row" : ""}>
              <td className="ps-c-rank">
                {r.points > 0 ? `${tiedAt.has(r.position) ? "T" : ""}${r.position}` : "—"}
              </td>
              <td className="ps-c-school">
                <div className="ps-school-cell">
                  <SchoolBadge
                    code={r.school}
                    name={r.name}
                    logoUrl={r.logoUrl}
                    size={28}
                    variant="flat"
                  />
                  <div>
                    <strong className="ps-code">{r.school}</strong>
                    <span className="ps-name"> — {r.name}</span>
                  </div>
                </div>
              </td>
              <td className="ps-c-num ps-gold">{r.medals[0] || "—"}</td>
              <td className="ps-c-num ps-silver">{r.medals[1] || "—"}</td>
              <td className="ps-c-num ps-bronze">{r.medals[2] || "—"}</td>
              <td className="ps-c-num">{r.medals[3] || "—"}</td>
              <td className="ps-c-num">{r.medals[4] || "—"}</td>
              <td className="ps-c-num">{r.participations || "—"}</td>
              <td className="ps-c-pts">{r.points}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2} className="ps-foot-label">
              Total Awarded
            </td>
            <td className="ps-c-num">{totals.g}</td>
            <td className="ps-c-num">{totals.s}</td>
            <td className="ps-c-num">{totals.b}</td>
            <td className="ps-c-num">{totals.p4}</td>
            <td className="ps-c-num">{totals.p5}</td>
            <td className="ps-c-num">{totals.part}</td>
            <td className="ps-c-pts">{totals.pts}</td>
          </tr>
        </tfoot>
      </table>

      {/* Scoring Legend & Disclaimer Footer */}
      <div className="ps-footer">
        <div className="ps-scoring">
          <strong>Scoring System (CAASUC 3 Manual of Operation, Item 15):</strong> Standard Events —
          1st = 10 pts, 2nd = 8 pts, 3rd = 6 pts, 4th = 4 pts, 5th = 2 pts, 6th–12th = 1 pt each.
          Talent Competition — 1st = 5, 2nd = 4, 3rd = 3, 4th = 2, 5th = 1.
        </div>
        <div className="ps-disclaimer">
          <strong>UNOFFICIAL — FOR INFORMATION ONLY.</strong> Official final rankings are governed
          solely by the signed tabulation sheets of the CAASUC 3 Board of Judges.
        </div>
        <div className="ps-signoff">
          <span>CLSU Cultural Affairs Office · Live Delegation Tally</span>
          <span>clsu-caasuc-tally.vercel.app</span>
        </div>
      </div>
    </section>
  );
}
