import type { CompetitionResult } from "@/lib/standings";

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
}: {
  result: CompetitionResult;
  showCluster?: boolean;
}) {
  const stamp = when(result.announcedAt);
  return (
    <div className="comp" data-cluster={result.cluster}>
      <div className="comp-head">
        <div>
          {showCluster && <span className="tag">{result.cluster}</span>}
          <h3>{result.competition}</h3>
        </div>
        {stamp && <span className="when">{stamp}</span>}
      </div>
      {result.places.map((p, i) => (
        <div className="place" key={`${p.school}-${p.rank}-${i}`}>
          <span className={"r m" + p.rank}>{p.rank}</span>
          <span>
            <strong>{p.school}</strong>
            {p.entry && <span className="e"> — {p.entry}</span>}
          </span>
          <span className="p">+{p.points}</span>
        </div>
      ))}
    </div>
  );
}
