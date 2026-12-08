import type { CompetitionResult } from "@/lib/standings";
import SchoolBadge from "./SchoolBadge";

const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

function when(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-PH", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

export default function CompetitionCard({
  result,
  showCluster = false,
  highlightSchool = null,
}: {
  result: CompetitionResult;
  showCluster?: boolean;
  highlightSchool?: string | null;
}) {
  const stamp = when(result.announcedAt);
  return (
    <div className="comp rise-card" data-cluster={result.cluster}>
      <div className="comp-head">
        <div>
          {showCluster && <span className="tag">{result.cluster}</span>}
          <h3>{result.competition}</h3>
        </div>
        {stamp && <span className="when">{stamp}</span>}
      </div>
      {result.places.map((p, i) => (
        <div
          className={"place" + (highlightSchool === p.school ? " hl" : "")}
          key={`${p.school}-${p.rank}-${i}`}
        >
          <span className={"r m" + p.rank}>{ORDINAL[p.rank] ?? p.rank}</span>
          <SchoolBadge code={p.school} name={p.name} logoUrl={p.logoUrl} size={28} />
          <span className="who">
            <strong>{p.school}</strong>
            {p.entry && <span className="e">{p.entry}</span>}
          </span>
          <span className="p">+{p.points} pts</span>
        </div>
      ))}
    </div>
  );
}
