"use client";

import { useMemo, useState } from "react";
import { useTally, asOf, ago, ageMs } from "@/lib/useTally";
import StandingsTable from "@/components/StandingsTable";
import CompetitionCard from "@/components/CompetitionCard";

const EVENT_DATES = "6–10 December 2026 · NEUST, Cabanatuan City";

export default function Home() {
  const { data, error, paused, resume } = useTally(30_000);
  const [cluster, setCluster] = useState<string>("All");

  // stale-if-error means the CDN can serve a day-old payload with ok:true and
  // HTTP 200, so staleness must come from the data's age, not the fetch result.
  const age = ageMs(data?.updatedAt);
  const stale = data !== null && (error !== null || (age !== null && age > 150_000));
  const results = data?.results ?? [];

  const clusters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results) counts.set(r.cluster, (counts.get(r.cluster) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [results]);

  const latest = useMemo(
    () =>
      [...results]
        .filter((r) => r.announcedAt)
        .sort((a, b) => (b.announcedAt ?? "").localeCompare(a.announcedAt ?? ""))
        .slice(0, 3),
    [results],
  );

  const shown = cluster === "All" ? results : results.filter((r) => r.cluster === cluster);
  const podium = (data?.standings ?? []).filter((s) => s.points > 0).slice(0, 3);

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="eyebrow">Regional Culture and the Arts Festival</div>
        <h1>{data?.eventName ?? "CAASUC 3 RCAF 2026"}</h1>
        <p className="dates">{EVENT_DATES}</p>
        <div className="meta">
          <span className={"badge" + (stale ? " stale" : error ? " err" : "")}>
            <span className="dot" />
            {error && !data ? "Offline" : stale ? "Stale" : "Live"}
          </span>
          <span title={asOf(data?.updatedAt)}>Updated {ago(data?.updatedAt)}</span>
          {data && <span>{data.counts.published} results in</span>}
          <a href="/display">Projector view →</a>
        </div>
      </header>

      <div className="notice">
        <strong>Unofficial — for information only.</strong> The official results are
        the signed tabulation sheets of the Board of Judges.
      </div>

      {!data && !error && <p className="sub">Loading the tally…</p>}
      {!data && error && (
        <p className="sub">Could not reach the tally. It will keep retrying.</p>
      )}

      {data && (
        <>
          {podium.length > 0 && (
            <div className="podium">
              {podium.map((s, i) => (
                <div className={`pod p${i + 1}`} key={s.school}>
                  <div className="rank">
                    {podium.filter((x) => x.position === s.position).length > 1
                      ? `Tied ${s.position}${s.position === 1 ? "st" : s.position === 2 ? "nd" : "rd"}`
                      : s.position === 1
                        ? "Leading"
                        : `${s.position}${s.position === 2 ? "nd" : "rd"}`}
                  </div>
                  <div className="school">{s.school}</div>
                  <div className="score">
                    {s.points}
                    <span>pts</span>
                  </div>
                  <div className="mini">
                    {s.medals[0]} gold · {s.medals[1]} silver · {s.medals[2]} bronze
                  </div>
                </div>
              ))}
            </div>
          )}

          {latest.length > 0 && (
            <>
              <h2>Just announced</h2>
              <p className="sub">The most recent competitions to be published.</p>
              {latest.map((c) => (
                <CompetitionCard key={c.competition} result={c} showCluster />
              ))}
            </>
          )}

          <h2>Overall standings</h2>
          <p className="sub">
            All {data.standings.length} member institutions, ordered by total points.
          </p>
          <StandingsTable rows={data.standings} />

          <h2>Results by competition</h2>
          <p className="sub">
            Only the announced top five appear. Competitions the committee has not
            published yet are not listed.
          </p>

          <div className="chips">
            <button
              className="chip"
              aria-pressed={cluster === "All"}
              onClick={() => setCluster("All")}
            >
              All<span className="n">{results.length}</span>
            </button>
            {clusters.map(([name, n]) => (
              <button
                key={name}
                className="chip"
                aria-pressed={cluster === name}
                onClick={() => setCluster(name)}
              >
                {name}
                <span className="n">{n}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 && <p className="sub">Nothing published here yet.</p>}
          {shown.map((c) => (
            <CompetitionCard key={c.competition} result={c} showCluster={cluster === "All"} />
          ))}
        </>
      )}

      <footer>
        Points per the CAASUC 3 Manual of Operation: 1st = 10, 2nd = 8, 3rd = 6,
        4th = 4, 5th = 2, and 1 point for 6th to 13th place. The Mr. and Ms.
        CAASUC 3 talent competition uses 5, 4, 3, 2, 1. Standings are ordered by
        total points; the tie-break shown here — most 1st places, then 2nd, and
        so on — is not specified in the manual and awaits confirmation from the
        Board of Management.
      </footer>

      {paused && (
        <div className="paused">
          <span>Updates paused to save data.</span>
          <button className="primary" onClick={resume}>
            Resume
          </button>
        </div>
      )}
    </div>
  );
}
