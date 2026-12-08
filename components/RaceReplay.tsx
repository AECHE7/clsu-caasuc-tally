"use client";

import { useEffect, useMemo, useState } from "react";
import type { CompetitionResult, Standing } from "@/lib/standings";
import type { CompetitionMeta } from "@/lib/sheets";
import MascotSprite from "./MascotSprite";
import { IconPause, IconPlay, IconRefresh } from "./Icons";

type RaceFrame = {
  step: number;
  event: string;
  cluster: string;
  top3: string;
  totals: { school: string; name: string; logoUrl: string | null; points: number }[];
};

export default function RaceReplay({
  results,
  competitions,
  standings,
  pinnedSchool = null,
}: {
  results: CompetitionResult[];
  competitions: CompetitionMeta[];
  standings: Standing[];
  pinnedSchool?: string | null;
}) {
  const frames = useMemo<RaceFrame[]>(() => {
    const ordered = [...results].sort((a, b) =>
      (a.announcedAt ?? "").localeCompare(b.announcedAt ?? ""),
    );
    if (ordered.length === 0) return [];

    const metaMap = new Map(competitions.map((c) => [c.name.toUpperCase(), c]));
    const schoolMeta = new Map(
      standings.map((s) => [s.school, { name: s.name, logoUrl: s.logoUrl }]),
    );
    const allCodes = standings.map((s) => s.school);
    const running = new Map<string, number>();
    for (const code of allCodes) running.set(code, 0);

    const out: RaceFrame[] = [];
    ordered.forEach((ev, idx) => {
      const topSet = new Set<string>();
      for (const p of ev.places) {
        running.set(p.school, (running.get(p.school) ?? 0) + p.points);
        topSet.add(p.school);
      }
      const meta = metaMap.get(ev.competition.toUpperCase());
      if (meta && meta.scale !== "talent") {
        const participants =
          meta.participants && meta.participants.length > 0 ? meta.participants : allCodes;
        for (const code of participants) {
          if (!topSet.has(code) && running.has(code)) {
            running.set(code, (running.get(code) ?? 0) + 1);
          }
        }
      }

      const totals = allCodes
        .map((code) => ({
          school: code,
          name: schoolMeta.get(code)?.name ?? code,
          logoUrl: schoolMeta.get(code)?.logoUrl ?? null,
          points: running.get(code) ?? 0,
        }))
        .sort((a, b) => b.points - a.points || a.school.localeCompare(b.school));

      const top3 = ev.places
        .slice(0, 3)
        .map((p) => `#${p.rank} ${p.school}`)
        .join(" · ");

      out.push({
        step: idx + 1,
        event: ev.competition,
        cluster: ev.cluster,
        top3,
        totals,
      });
    });

    return out;
  }, [results, competitions, standings]);

  const [frameIdx, setFrameIdx] = useState<number>(Math.max(0, frames.length - 1));
  const [playing, setPlaying] = useState<boolean>(false);
  const [fast, setFast] = useState<boolean>(false);

  useEffect(() => {
    if (frameIdx >= frames.length && frames.length > 0) {
      setFrameIdx(frames.length - 1);
    }
  }, [frames.length, frameIdx]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const ms = fast ? 650 : 1250;
    const t = setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => clearInterval(t);
  }, [playing, fast, frames.length]);

  if (frames.length < 2) return null;

  const active = frames[Math.min(frameIdx, frames.length - 1)];
  const maxPts = Math.max(1, active.totals[0]?.points ?? 1);

  const handlePlayToggle = () => {
    if (!playing && frameIdx >= frames.length - 1) {
      setFrameIdx(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  };

  return (
    <section className="race-card rise-card" aria-label="Animated championship race replay">
      <div className="race-head">
        <div>
          <div className="kpi-label" style={{ marginBottom: 2 }}>
            Championship Race Replay
          </div>
          <div className="race-event-line">
            <strong>
              Event {active.step} / {frames.length}:
            </strong>{" "}
            {active.event}
          </div>
          {active.top3 && <div className="race-top3">{active.top3}</div>}
        </div>
        <div className="race-controls">
          <button type="button" className="primary" style={{ padding: "6px 12px", fontSize: 12 }} onClick={handlePlayToggle}>
            {playing ? <IconPause size={12} /> : <IconPlay size={12} />}
            <span>{playing ? "Pause" : frameIdx >= frames.length - 1 ? "Replay" : "Play"}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setFast((f) => !f)}
            title="Toggle playback speed"
          >
            {fast ? "2×" : "1×"}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setPlaying(false);
              setFrameIdx(0);
            }}
            aria-label="Reset race replay"
            title="Reset to Event 1"
          >
            <IconRefresh size={13} />
          </button>
        </div>
      </div>

      <div className="race-scrubber-wrap">
        <input
          id="race-scrubber"
          name="raceScrubber"
          type="range"
          min={0}
          max={frames.length - 1}
          value={Math.min(frameIdx, frames.length - 1)}
          onChange={(e) => {
            setPlaying(false);
            setFrameIdx(Number(e.target.value));
          }}
          aria-label="Scrub through competition timeline"
          className="race-scrubber"
        />
      </div>

      <div className="race-bars">
        {active.totals.slice(0, 8).map((row, idx) => {
          const pct = row.points > 0 ? Math.max(6, Math.round((row.points / maxPts) * 100)) : 2;
          const isPinned = pinnedSchool === row.school;
          const isLead = idx === 0 && row.points > 0;
          return (
            <div className="race-row" key={row.school}>
              <span className={"race-rank" + (idx < 3 ? " top" : "")}>{idx + 1}</span>
              <MascotSprite
                code={row.school}
                size={34}
                mode={playing ? "sprint" : i === 0 && row.points > 0 ? "celebrate" : "idle"}
              />
              <span className="race-code">{row.school}</span>
              <div className="race-track">
                <div
                  className={
                    "race-fill" +
                    (isLead ? " lead" : isPinned ? " pinned" : "")
                  }
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="race-pts">{row.points}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
