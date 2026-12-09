"use client";

import "./display.css";
import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { useTally, asOf, ago, ageMs, type Tally } from "@/lib/useTally";
import type { CompetitionResult } from "@/lib/standings";
import BrandLogo from "@/components/BrandLogo";
import FestivalLogo from "@/components/FestivalLogo";
import LiveRevealOverlay from "@/components/LiveRevealOverlay";
import SchoolBadge from "@/components/SchoolBadge";
import StandingsTable from "@/components/StandingsTable";
import { IconArrowLeft, IconRefresh, IconTrophy, IconZoomIn } from "@/components/Icons";

const STALE_AFTER_MS = 150_000;
const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

function manilaClock(): string {
  try {
    return (
      new Date().toLocaleTimeString("en-PH", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Manila",
      }) + " PHT"
    );
  } catch {
    return "";
  }
}

export default function Display() {
  const { data, error, offline, retry } = useTally(60_000);
  const [streamData, setStreamData] = useState<Tally | null>(null);
  const lastGoodRef = useRef<Tally | null>(null);
  const latestData =
    streamData && (!data || streamData.updatedAt >= data.updatedAt) ? streamData : data;
  if (latestData) lastGoodRef.current = latestData;
  const shownData = latestData ?? lastGoodRef.current;

  // Real-time SSE live stream for instant projector updates (falls back cleanly to useTally polling)
  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    try {
      es = new EventSource("/api/stream");
      es.addEventListener("standings", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as Tally;
          if (parsed && parsed.ok === true && Array.isArray(parsed.standings)) {
            setStreamData(parsed);
          }
        } catch {
          // ignore malformed SSE chunk
        }
      });
    } catch {
      // ignore if EventSource unsupported
    }
    return () => {
      es?.close();
    };
  }, []);

  const [qr, setQr] = useState<string | null>(null);
  const [clock, setClock] = useState<string>("");
  const [spotIdx, setSpotIdx] = useState<number>(0);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [awake, setAwake] = useState<boolean>(false);
  const [revealResult, setRevealResult] = useState<CompetitionResult | null>(null);
  const seenCompsRef = useRef<Set<string> | null>(null);

  // Live Manila clock (ticks every 15s so "ago()" stays fresh too)
  useEffect(() => {
    setClock(manilaClock());
    const t = setInterval(() => setClock(manilaClock()), 15_000);
    return () => clearInterval(t);
  }, []);

  // Generate high-contrast QR code for audience phones
  useEffect(() => {
    QRCode.toDataURL(window.location.origin, {
      margin: 1,
      width: 320,
      color: { dark: "#0b0e12", light: "#ffffff" },
    })
      .then(setQr)
      .catch(() => setQr(null));
  }, []);

  // Keep projector laptop awake during the ceremony (Screen Wake Lock API)
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const requestWake = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === "visible") {
          lock = await nav.wakeLock.request("screen");
          setAwake(true);
        }
      } catch {
        setAwake(false);
      }
    };
    void requestWake();
    const onVis = () => {
      if (document.visibilityState === "visible") void requestWake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock?.release().catch(() => {});
    };
  }, []);

  // Track fullscreen state + keyboard shortcut 'f'
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "f" || e.key === "F") {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          void document.exitFullscreen?.().catch(() => {});
        }
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const latest = useMemo(
    () =>
      [...(shownData?.results ?? [])]
        .filter((r) => r.announcedAt)
        .sort((a, b) => (b.announcedAt ?? "").localeCompare(a.announcedAt ?? ""))
        .slice(0, 4),
    [shownData?.results],
  );

  // Rotate "Just Announced" spotlight every 8 seconds
  useEffect(() => {
    if (latest.length <= 1) return;
    const t = setInterval(() => {
      setSpotIdx((prev) => (prev + 1) % latest.length);
    }, 8000);
    return () => clearInterval(t);
  }, [latest.length]);

  // Automatically trigger dramatic 5th -> 1st Champion Reveal on projector when a new event is published
  useEffect(() => {
    const resList = shownData?.results ?? [];
    if (resList.length === 0) return;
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
  }, [shownData?.results]);

  const activeSpot = latest.length > 0 ? latest[spotIdx % latest.length] : null;
  const age = ageMs(shownData?.updatedAt);
  const stale = offline || error !== null || (age !== null && age > STALE_AFTER_MS);
  const totalComps = shownData?.totalCompetitions ?? 30;
  const pubCount = shownData?.results.length ?? 0;
  const progressPct = totalComps > 0 ? Math.min(100, Math.round((pubCount / totalComps) * 100)) : 0;

  return (
    <div className="display">
      {/* Subtle hover-revealed operator controls */}
      <div className="d-controls" aria-label="Projector operator controls">
        <a href="/" className="d-ctrl-btn">
          <IconArrowLeft size={13} />
          <span>Board</span>
        </a>
        <button type="button" className="d-ctrl-btn" onClick={retry}>
          <IconRefresh size={13} />
          <span>Refresh</span>
        </button>
        {latest.length > 0 && (
          <button
            type="button"
            className="d-ctrl-btn"
            onClick={() => setRevealResult(latest[0])}
          >
            <IconTrophy size={13} />
            <span>Test Reveal</span>
          </button>
        )}
        <button type="button" className="d-ctrl-btn" onClick={toggleFullscreen}>
          <IconZoomIn size={13} />
          <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen (F)"}</span>
        </button>
      </div>

      {/* Broadcast Header */}
      <header className="d-top">
        <div className="brand-lockup" style={{ alignItems: "center" }}>
          <div className="dual-brand-marks">
            <FestivalLogo height={62} />
            <span className="brand-divider" aria-hidden="true" />
            <BrandLogo size={46} variant="3d" />
          </div>
          <div>
            <div className="eyebrow">Regional Culture and the Arts Festival · NEUST Cabanatuan</div>
            <h1>{shownData?.eventName ?? "CAASUC 3 RCAF 2026"} — Live Medal Tally</h1>
            <div className="meta">
              <span className={"badge" + (stale ? " stale" : "")}>
                <span className="dot" />
                {offline ? "Offline (Cached)" : stale ? "Reconnecting" : "Live"}
              </span>
              {clock && <span>{clock}</span>}
              {shownData && (
                <span>
                  Updated {asOf(shownData.updatedAt)} ({ago(shownData.updatedAt)})
                </span>
              )}
              {awake && <span className="d-awake-tag">Screen awake</span>}
            </div>
          </div>
        </div>
      </header>

      {/* Sheet-Driven Ceremony Announcement Banner */}
      {shownData?.banner && (
        <div className="d-banner" role="status" aria-live="polite">
          {shownData.banner}
        </div>
      )}

      {/* Main Two-Column Broadcast Grid */}
      <div className="d-grid">
        <div className="d-main">
          {shownData?.holdStandings ? (
            <div className="d-hold-card">
              <div className="d-card-label">Verification in Progress</div>
              <h2>Standings Paused Briefly</h2>
              <p>
                {shownData.banner ??
                  "The CAASUC 3 Tabulation Committee is verifying final results. Live standings will resume automatically."}
              </p>
            </div>
          ) : (
            shownData && <StandingsTable rows={shownData.standings} compact />
          )}
        </div>

        <aside className="d-side" aria-label="Live progress, latest winner, and audience QR">
          {/* Events Progress Card */}
          <div className="d-card">
            <div className="d-card-label">Events Published</div>
            <div className="d-prog-row">
              <strong className="d-prog-num">{pubCount}</strong>
              <span className="d-prog-den">/ {totalComps}</span>
              <span className="d-prog-pct">{progressPct}%</span>
            </div>
            <div className="d-prog-track">
              <div className="d-prog-fill" style={{ width: `${progressPct}%` }} />
            </div>
            {(() => {
              const s = shownData?.standings ?? [];
              const top1 = s[0];
              const top2 = s[1];
              if (!top1 || top1.points <= 0 || !top2) return null;
              return (
                <div className="d-lead-pill">
                  {top1.points === top2.points ? (
                    <>
                      Tied #1 · <strong>{top1.school}</strong> &amp; <strong>{top2.school}</strong> (
                      {top1.points} pts)
                    </>
                  ) : (
                    <>
                      <strong>{top1.school}</strong> leads {top2.school} by{" "}
                      <strong>{top1.points - top2.points} pts</strong>
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Rotating Just Announced Spotlight */}
          {activeSpot && (
            <div className="d-card d-spot" key={activeSpot.competition}>
              <div className="d-spot-head">
                <span className="d-card-label" style={{ marginBottom: 0 }}>
                  Just Announced
                </span>
                {latest.length > 1 && (
                  <span className="d-spot-count">
                    {(spotIdx % latest.length) + 1} / {latest.length}
                  </span>
                )}
              </div>
              <div className="d-spot-cluster">{activeSpot.cluster}</div>
              <div className="d-spot-title">{activeSpot.competition}</div>
              <div className="d-spot-list">
                {activeSpot.places.slice(0, 3).map((p, i) => (
                  <div className="d-spot-row" key={`${p.school}-${p.rank}-${i}`}>
                    <span className={"r m" + p.rank}>{ORDINAL[p.rank] ?? p.rank}</span>
                    <SchoolBadge
                      code={p.school}
                      name={p.name}
                      logoUrl={p.logoUrl}
                      size={28}
                      variant="3d"
                    />
                    <strong className="d-spot-school">{p.school}</strong>
                    <span className="d-spot-pts">+{p.points}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Audience QR Card */}
          {qr && (
            <div className="d-qr-card">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Scan to follow the tally on your phone" />
              <div className="d-qr-copy">
                <strong>Follow on your phone</strong>
                <span>Scan for live standings, program &amp; NEUST map</span>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Footer Disclaimer */}
      <footer className="d-foot">
        <span>
          <strong>Unofficial — for information only.</strong> Official final rankings are governed
          by the signed tabulation sheets of the CAASUC 3 Board of Judges.
        </span>
        <span>clsu-caasuc-tally.vercel.app</span>
      </footer>

      <LiveRevealOverlay
        incomingEvent={shownData?.incomingEvent ?? null}
        revealResult={revealResult}
        topSchools={(shownData?.standings ?? []).slice(0, 3).map((s) => s.school)}
        onDismissReveal={() => setRevealResult(null)}
        projector
      />
    </div>
  );
}
