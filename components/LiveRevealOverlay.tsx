"use client";

import { useEffect, useMemo, useState } from "react";
import type { CompetitionResult } from "@/lib/standings";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import SchoolBadge from "./SchoolBadge";
import { IconX } from "./Icons";

const ORDINAL = ["", "1ST PLACE", "2ND PLACE", "3RD PLACE", "4TH PLACE", "5TH PLACE"];

/**
 * Dramatic Broadcast Reveal Overlay for BOTH `/` (public phones) and `/display` (hall projector):
 *  1. Incoming Event Hype Call — intense pulsing call when staff are about to publish an event.
 *  2. Cinematic 5th -> 4th -> 3rd -> 2nd -> 1st Champion Countdown Reveal — automatically plays
 *     when a new competition result is published live!
 */
export default function LiveRevealOverlay({
  incomingEvent,
  revealResult,
  onDismissReveal,
  onDismissIncoming,
  projector = false,
}: {
  incomingEvent: string | null;
  revealResult: CompetitionResult | null;
  onDismissReveal: () => void;
  onDismissIncoming?: () => void;
  projector?: boolean;
}) {
  // Ordered bottom-up: 5th -> 4th -> 3rd -> 2nd -> 1st
  const orderedPlaces = useMemo(() => {
    if (!revealResult) return [];
    return [...revealResult.places].sort((a, b) => b.rank - a.rank);
  }, [revealResult]);

  const [step, setStep] = useState<number>(0);

  useEffect(() => {
    if (!revealResult || orderedPlaces.length === 0) {
      setStep(0);
      return;
    }
    setStep(1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i < orderedPlaces.length; i++) {
      const isChampStep = orderedPlaces[i].rank === 1;
      const delay = i * 1450 + (isChampStep ? 450 : 0);
      timers.push(setTimeout(() => setStep(i + 1), delay));
    }
    // Auto-close smoothly 7.5 seconds after Champion lands
    const totalMs = orderedPlaces.length * 1450 + 8000;
    timers.push(setTimeout(() => onDismissReveal(), totalMs));

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismissReveal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [revealResult, orderedPlaces, onDismissReveal]);

  // Priority 1: Dramatic 5th -> 1st Champion Reveal
  if (revealResult && orderedPlaces.length > 0) {
    const shown = orderedPlaces.slice(0, step);
    const champShown = shown.some((p) => p.rank === 1);
    const champion = orderedPlaces.find((p) => p.rank === 1) ?? orderedPlaces[orderedPlaces.length - 1];
    const runners = shown.filter((p) => p.rank !== 1);

    return (
      <div
        className={"reveal-backdrop" + (projector ? " is-projector" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={`Live result announcement for ${revealResult.competition}`}
      >
        <div className="reveal-rays" aria-hidden="true" />
        {champShown && (
          <div className="reveal-confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => (
              <span key={i} className={`conf-px c${(i % 6) + 1}`} style={{ left: `${(i * 19 + 5) % 96}%`, animationDelay: `${(i % 5) * 0.18}s` }} />
            ))}
          </div>
        )}

        <div className="reveal-stage">
          <div className="reveal-top">
            <div>
              <span className="reveal-live-tag">OFFICIAL RESULT DROP</span>
              <div className="reveal-cluster">{revealResult.cluster}</div>
              <h2 className="reveal-title">{revealResult.competition}</h2>
            </div>
            <button
              type="button"
              className="reveal-close"
              onClick={onDismissReveal}
              aria-label="Close reveal"
            >
              <IconX size={16} />
              <span>Skip</span>
            </button>
          </div>

          {/* 1st Place Champion Centerpiece Burst */}
          {champShown && champion && (
            <div className="reveal-champ-card">
              <div className="reveal-champ-crown">CHAMPION · 1ST PLACE</div>
              <div className="reveal-champ-body">
                <MascotSprite code={champion.school} size={projector ? 96 : 74} hopping />
                <SchoolBadge
                  code={champion.school}
                  name={champion.name}
                  logoUrl={champion.logoUrl}
                  size={projector ? 72 : 56}
                  variant="3d"
                />
                <div className="reveal-champ-info">
                  <div className="reveal-champ-school">{champion.school}</div>
                  <div className="reveal-champ-moniker">
                    {MASCOT_MONIKER[champion.school] ?? champion.name}
                  </div>
                  {champion.entry && <div className="reveal-champ-entry">{champion.entry}</div>}
                </div>
                <div className="reveal-champ-pts">+{champion.points} PTS</div>
              </div>
            </div>
          )}

          {/* 5th -> 4th -> 3rd -> 2nd Dramatic Ladder */}
          <div className="reveal-ladder">
            {[...runners].reverse().map((p, idx) => (
              <div
                className={`reveal-row rank-${p.rank}`}
                key={`${p.school}-${p.rank}-${idx}`}
              >
                <span className={`reveal-rank-badge m${p.rank}`}>
                  {ORDINAL[p.rank] ?? `#${p.rank}`}
                </span>
                <MascotSprite code={p.school} size={projector ? 46 : 36} hopping />
                <SchoolBadge
                  code={p.school}
                  name={p.name}
                  logoUrl={p.logoUrl}
                  size={projector ? 38 : 30}
                  variant="3d"
                />
                <div className="reveal-who">
                  <strong>{p.school}</strong>
                  <span>{p.entry || MASCOT_MONIKER[p.school] || p.name}</span>
                </div>
                <span className="reveal-pts">+{p.points} pts</span>
              </div>
            ))}
          </div>

          {!champShown && (
            <div className="reveal-building">
              Counting up to 1st Place Champion…
            </div>
          )}
        </div>
      </div>
    );
  }

  // Priority 2: Intense "Incoming Result" Hype Call while staff are encoding
  if (incomingEvent) {
    return (
      <div
        className={"incoming-call" + (projector ? " is-projector" : "")}
        role="status"
        aria-live="assertive"
      >
        <div className="incoming-pulse-bar" aria-hidden="true" />
        <div className="incoming-inner">
          <div className="incoming-badge-row">
            <span className="incoming-dot" />
            <span className="incoming-kicker">INCOMING RESULT · STANDBY</span>
          </div>
          <div className="incoming-event">{incomingEvent}</div>
          <div className="incoming-sub">
            Tabulation is finalizing placements — 5th to 1st reveal starting shortly!
          </div>
        </div>
        {onDismissIncoming && !projector && (
          <button
            type="button"
            className="incoming-close"
            onClick={onDismissIncoming}
            aria-label="Minimize incoming alert"
          >
            <IconX size={14} />
          </button>
        )}
      </div>
    );
  }

  return null;
}
