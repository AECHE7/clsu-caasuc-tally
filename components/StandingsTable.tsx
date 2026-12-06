import type { Standing } from "@/lib/standings";

/** A school with no placements shows a dash — a 0 reads as "scored nothing". */
const num = (n: number, cls = "") =>
  n === 0 ? <span className="zero">—</span> : <span className={cls}>{n}</span>;

/**
 * On a phone the 4th/5th/participation columns are hidden, which would leave a
 * school sitting on points with nothing but dashes beside it. This spells out
 * what those points came from, in one short line.
 */
function lowerPlaces(r: Standing) {
  const bits: string[] = [];
  if (r.medals[3]) bits.push(`${r.medals[3]}x 4th`);
  if (r.medals[4]) bits.push(`${r.medals[4]}x 5th`);
  if (r.participations) bits.push(`${r.participations} part.`);
  return bits.join(" · ");
}

export default function StandingsTable({ rows }: { rows: Standing[] }) {
  // Genuinely tied schools are marked, so the alphabetical sort fallback never
  // looks like the system picked a winner the rules did not.
  const tiedAt = new Set(
    rows
      .filter((r) => r.points > 0)
      .map((r) => r.position)
      .filter((p, i, a) => a.indexOf(p) !== i),
  );
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">School</th>
          <th className="g">1st</th>
          <th className="s">2nd</th>
          <th className="b">3rd</th>
          <th className="hide-sm">4th</th>
          <th className="hide-sm">5th</th>
          <th className="hide-sm" title="6th to 13th place, 1 point each">
            Part.
          </th>
          <th>Pts</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.school}>
            <td className={"pos" + (r.position <= 3 && r.points > 0 ? " top" : "")}>
              {r.points > 0 ? `${tiedAt.has(r.position) ? "T" : ""}${r.position}` : "—"}
            </td>
            <td>
              <span className="code">{r.school}</span>
              <span className="full">{r.name}</span>
              {lowerPlaces(r) && <span className="lower">{lowerPlaces(r)}</span>}
            </td>
            <td>{num(r.medals[0], "g")}</td>
            <td>{num(r.medals[1], "s")}</td>
            <td>{num(r.medals[2], "b")}</td>
            <td className="hide-sm">{num(r.medals[3])}</td>
            <td className="hide-sm">{num(r.medals[4])}</td>
            <td className="hide-sm">{num(r.participations)}</td>
            <td className="pts">{r.points}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
