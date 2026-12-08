"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import FestivalLogo from "@/components/FestivalLogo";
import MascotArcade from "@/components/MascotArcade";
import LiveRevealOverlay from "@/components/LiveRevealOverlay";
import { IconArrowLeft, IconTrophy } from "@/components/Icons";
import { useTally } from "@/lib/useTally";
import type { CompetitionResult } from "@/lib/standings";

export default function ArcadePage() {
  const { data } = useTally();
  const [revealResult, setRevealResult] = useState<CompetitionResult | null>(null);
  const [dismissedIncoming, setDismissedIncoming] = useState<string | null>(null);
  const seenCompsRef = useRef<Set<string> | null>(null);

  // Detect newly published official results while playing so players never miss a reveal
  useEffect(() => {
    const resList = data?.results;
    if (!resList) return;
    if (seenCompsRef.current === null) {
      seenCompsRef.current = new Set(resList.map((r) => r.competition.toUpperCase()));
      return;
    }
    for (const r of resList) {
      const k = r.competition.toUpperCase();
      if (!seenCompsRef.current.has(k)) {
        seenCompsRef.current.add(k);
        setRevealResult(r);
      }
    }
  }, [data?.results]);

  const activeIncoming =
    data?.incomingEvent && data.incomingEvent !== dismissedIncoming
      ? data.incomingEvent
      : null;

  const leader = data?.standings?.[0];
  const pubCount = data?.results?.length ?? 0;
  const totalCount = data?.totalCompetitions ?? 30;
  const pauseForLive = Boolean(revealResult || activeIncoming);

  return (
    <div className="wrap arcade-page-wrap">
      <header className="arcade-topbar">
        <div className="arcade-brand">
          <Link href="/" className="arcade-back-btn">
            <IconArrowLeft size={14} />
            <span>Medal Tally</span>
          </Link>
          <div className="arcade-title-group">
            <FestivalLogo height={28} />
            <div>
              <h1>CAASUC 3 Fan Arcade</h1>
              <span className="arcade-subtitle">
                Play while waiting for official results · Just for fun
              </span>
            </div>
          </div>
        </div>

        {leader && leader.points > 0 && (
          <Link href="/" className="arcade-live-pill" title="View Live Standings">
            <span className="dot" />
            <IconTrophy size={13} />
            <span>
              Live #1: <strong>{leader.school}</strong> ({leader.points} pts · {pubCount}/
              {totalCount})
            </span>
          </Link>
        )}
      </header>

      <MascotArcade pauseSignal={pauseForLive} />

      <footer className="arcade-disclaimer">
        Scores and badges in Fan Arcade are saved locally on your device for fun and social
        sharing — they do not affect official CAASUC III RCAF 2026 standings.
      </footer>

      <LiveRevealOverlay
        incomingEvent={activeIncoming}
        revealResult={revealResult}
        topSchools={data?.standings?.slice(0, 3).map((s) => s.school)}
        onDismissReveal={() => setRevealResult(null)}
        onDismissIncoming={() => setDismissedIncoming(data?.incomingEvent ?? null)}
      />
    </div>
  );
}
