"use client";

import { useState } from "react";
import { triggerHaptic } from "@/lib/webPlatform";

/**
 * 32-bit retro RPG 24-frame (8 distinct hand-drawn action poses) Retina WebP
 * mascot sprites modeled directly on the 12 CAASUC III RCAF 2026 SUC character
 * illustrations (The Blaze). Served from /public/mascots/sheets24/{CODE}.webp
 * (960x640, 6x4 grid of 160x160 zero-ghosting frames) with GPU steps(6)xsteps(4)
 * playback and interactive Tap-to-Cheer micro-interaction.
 */

export const MASCOT_MONIKER: Record<string, string> = {
  CLSU: "Green Cobras",
  NEUST: "Phoenix",
  PSAU: "Sinukuan Vanguards",
  BASC: "Raging Buffalo",
  TSU: "Firefox",
  BPSU: "Stallions",
  PRMSU: "Blue Jaguars",
  PSU: "Golden Artisans",
  ASCOT: "Dolphins",
  TAU: "Carabaos",
  NAAP: "Iron Eagles",
  PMMA: "Marines",
};

const MASCOT_AURA: Record<string, string> = {
  CLSU: "#4ade80",
  NEUST: "#fbbf24",
  PSAU: "#a3e635",
  BASC: "#fb7185",
  TSU: "#f97316",
  BPSU: "#ef4444",
  PRMSU: "#60a5fa",
  PSU: "#facc15",
  ASCOT: "#2dd4bf",
  TAU: "#38bdf8",
  NAAP: "#22d3ee",
  PMMA: "#38bdf8",
};

export type MascotMode = "idle" | "sprint" | "celebrate";

export default function MascotSprite({
  code,
  size = 34,
  hopping = false,
  mode,
  showFx = true,
  className = "",
}: {
  code: string;
  size?: number;
  hopping?: boolean;
  mode?: MascotMode;
  showFx?: boolean;
  className?: string;
}) {
  const [cheering, setCheering] = useState(false);
  const upper = code.toUpperCase();
  const moniker = MASCOT_MONIKER[upper];
  if (!moniker) return null;

  const resolvedMode: MascotMode = cheering
    ? "celebrate"
    : (mode ?? (hopping ? "sprint" : "idle"));
  const auraColor = MASCOT_AURA[upper] ?? "#facc15";
  const showSparks = showFx && (size >= 34 || cheering);

  const handleCheer = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCheering(true);
    triggerHaptic("tap");
    window.setTimeout(() => setCheering(false), 700);
  };

  return (
    <span
      className={
        `mascot-stage mode-${resolvedMode}` +
        (cheering ? " cheering" : "") +
        (className ? ` ${className}` : "")
      }
      data-mascot={upper}
      onClick={handleCheer}
      style={
        {
          width: size,
          height: size,
          "--mascot-aura": auraColor,
          "--sprite-size": `${size}px`,
        } as React.CSSProperties
      }
    >
      <span className="mascot-shadow" aria-hidden="true" />
      {showSparks && (
        <>
          <span className="mascot-spark mascot-spark-a" aria-hidden="true" />
          <span className="mascot-spark mascot-spark-b" aria-hidden="true" />
        </>
      )}
      <span
        role="img"
        aria-label={`${upper} ${moniker} animated mascot`}
        className={
          `pixel-sheet pixel-sprite sheet-${resolvedMode}` +
          (resolvedMode === "sprint" ? " hopping" : "") +
          (resolvedMode === "celebrate" ? " celebrating" : "")
        }
        style={{
          width: size,
          height: size,
          backgroundImage: `url(/mascots/sheets30/${upper}.webp)`,
        }}
      />
    </span>
  );
}
