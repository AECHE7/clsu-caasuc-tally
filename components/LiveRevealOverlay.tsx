"use client";

import { useEffect, useMemo, useState } from "react";
import type { CompetitionResult } from "@/lib/standings";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import { triggerHaptic } from "@/lib/webPlatform";
import SchoolBadge from "./SchoolBadge";
import { IconRefresh, IconX } from "./Icons";

const ORDINAL = ["", "1ST", "2ND", "3RD", "4TH", "5TH"];
const ORDINAL_FULL = ["", "1ST PLACE", "2ND PLACE", "3RD PLACE", "4TH PLACE", "5TH PLACE"];

/**
 * Broadcast-Grade Live Reveal & Hype Overlay for `/` (phones) and `/display` (hall projector):
 *  1. Incoming Event Hype Call — drumroll equalizer, hopping top-3 mascots, sweep scanline.
 *  2. Cinematic 5th -> 4th -> 3rd -> 2nd -> 1st Champion Reveal — step pills, drumroll teaser,
 *     golden halo burst, grounded hopping pixel mascots, and 24-piece pixel confetti.
 */
export default function LiveRevealOverlay({
  incomingEvent,
  revealResult,
  topSchools = ["CLSU", "NEUST", "PSAU"],
  onDismissReveal,
  onDismissIncoming,
  projector = false,
}: {
  incomingEvent: string | null;
  revealResult: CompetitionResult | null;
  topSchools?: string[];
  onDismissReveal: () => void;
  onDismissIncoming?: () => void;
  projector?: boolean;
}) {
  const orderedPlaces = useMemo(() => {
    if (!revealResult) return [];
    return [...revealResult.places].sort((a, b) => b.rank - a.rank);
  }, [revealResult]);

  const [step, setStep] = useState<number>(0);
  const [replayNonce, setReplayNonce] = useState<number>(0);

  useEffect(() => {
    if (!revealResult || orderedPlaces.length === 0) {
      setStep(0);
      return;
    }
    setStep(1);
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i < orderedPlaces.length; i++) {
      const isChampStep = orderedPlaces[i].rank === 1;
      const delay = i * 1400 + (isChampStep ? 650 : 0);
      timers.push(
        setTimeout(() => {
          setStep(i + 1);
          if (!projector) triggerHaptic(isChampStep ? "reveal" : "tap");
        }, delay),
      );
    }
    const totalMs = orderedPlaces.length * 1400 + 8500;
    timers.push(setTimeout(() => onDismissReveal(), totalMs));

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismissReveal();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("keydown", onKey);
    };
  }, [revealResult, orderedPlaces, onDismissReveal, replayNonce]);

  // Priority 1: Cinematic 5th -> 1st Champion Reveal
  if (revealResult && orderedPlaces.length > 0) {
    const shown = orderedPlaces.slice(0, step);
    const champShown = shown.some((p) => p.rank === 1);
    const aboutToDropChamp =
      !champShown &&
      step < orderedPlaces.length &&
      orderedPlaces[step]?.rank === 1;
    const champion =
      orderedPlaces.find((p) => p.rank === 1) ?? orderedPlaces[orderedPlaces.length - 1];
    const runners = shown.filter((p) => p.rank !== 1);

    return (
      <div
        className={"reveal-backdrop" + (projector ? " is-projector" : "")}
        role="dialog"
        aria-modal="true"
        aria-label={`Live result announcement for ${revealResult.competition}`}
        onClick={() => {
          if (champShown) onDismissReveal();
        }}
      >
        <div className="reveal-rays" aria-hidden="true" />
        {champShown && (
          <div className="reveal-confetti" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <span
                key={i}
                className={`conf-px c${(i % 6) + 1}`}
                style={{
                  left: `${(i * 17 + 3) % 96}%`,
                  animationDelay: `${(i % 7) * 0.16}s`,
                  animationDuration: `${2.8 + (i % 4) * 0.45}s`,
                }}
              />
            ))}
          </div>
        )}

        <div className="reveal-stage" onClick={(e) => e.stopPropagation()}>
          <div className="reveal-top">
            <div>
              <div className="reveal-badge-line">
                <span className="reveal-live-tag">OFFICIAL RESULT DROP</span>
                <span className="reveal-cluster">{revealResult.cluster}</span>
              </div>
              <h2 className="reveal-title">{revealResult.competition}</h2>
            </div>
            <div className="reveal-top-actions">
              {champShown && (
                <button
                  type="button"
                  className="reveal-close"
                  onClick={() => setReplayNonce((n) => n + 1)}
                  aria-label="Replay countdown"
                >
                  <IconRefresh size={14} />
                  <span>Replay</span>
                </button>
              )}
              <button
                type="button"
                className="reveal-close"
                onClick={onDismissReveal}
                aria-label="Close reveal"
              >
                <IconX size={15} />
                <span>{champShown ? "Done" : "Skip"}</span>
              </button>
            </div>
          </div>

          {/* Step Countdown Pills: 5TH -> 4TH -> 3RD -> 2ND -> 1ST */}
          <div className="reveal-steps" aria-hidden="true">
            {orderedPlaces.map((p, idx) => {
              const reached = idx < step;
              const current = idx === step - 1;
              return (
                <span
                  key={`${p.rank}-${idx}`}
                  className={
                    "reveal-step-pill" +
                    (reached ? " reached" : "") +
                    (current ? " current" : "") +
                    (p.rank === 1 ? " is-gold" : "")
                  }
                >
                  {ORDINAL[p.rank] ?? `#${p.rank}`}
                </span>
              );
            })}
          </div>

          {/* 1st Place Champion Halo Centerpiece */}
          {champShown && champion && (
            <div className="reveal-champ-card">
              <div className="reveal-champ-crown">1ST PLACE CHAMPION</div>
              <div className="reveal-champ-body">
                <div className="reveal-champ-mascot-wrap">
                  <div className="reveal-halo" aria-hidden="true" />
                  <MascotSprite code={champion.school} size={projector ? 112 : 84} mode="celebrate" />
                  <div className="pixel-pedestal" aria-hidden="true" />
                </div>
                <SchoolBadge
                  code={champion.school}
                  name={champion.name}
                  logoUrl={champion.logoUrl}
                  size={projector ? 72 : 54}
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

          {/* Dramatic Drumroll Teaser right before 1st Place */}
          {!champShown && (
            <div className={"reveal-building" + (aboutToDropChamp ? " is-climax" : "")}>
              <span className="eq-bars" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>
                {aboutToDropChamp
                  ? "AND THE 1ST PLACE CHAMPION IS…"
                  : "Counting up to 1st Place Champion…"}
              </span>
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
                  {ORDINAL_FULL[p.rank] ?? `#${p.rank}`}
                </span>
                <div className="reveal-mini-mascot">
                  <MascotSprite code={p.school} size={projector ? 48 : 38} mode="celebrate" />
                </div>
                <SchoolBadge
                  code={p.school}
                  name={p.name}
                  logoUrl={p.logoUrl}
                  size={projector ? 36 : 28}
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
        </div>
      </div>
    );
  }

  // Priority 2: Broadcast "Incoming Result" Hype Call with Drumroll Equalizer & Hopping Mascot Trio
  if (incomingEvent) {
    const trio = topSchools.slice(0, 3);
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
            <span className="incoming-kicker">LIVE CALL · INCOMING RESULT</span>
            <span className="eq-bars" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="incoming-event">{incomingEvent}</div>
          <div className="incoming-sub">
            Standby — 5th to 1st reveal launching as soon as results publish!
          </div>
        </div>

        <div className="incoming-right">
          <div className="incoming-mascots" aria-hidden="true">
            {trio.map((code) => (
              <MascotSprite key={code} code={code} size={projector ? 46 : 34} mode="sprint" />
            ))}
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
        <div className="incoming-progress-line" aria-hidden="true" />
      </div>
    );
  }

  return null;
}
