"use client";

import { useState } from "react";

const KNOWN_SEALS = new Set([
  "ASCOT",
  "BASC",
  "BPSU",
  "CLSU",
  "NAAP",
  "NEUST",
  "PMMA",
  "PRMSU",
  "PSAU",
  "PSU",
  "TAU",
  "TSU",
]);

/**
 * Official SUC seal on its own transparent square canvas.
 * Design system rules:
 *   - Never recolour, outline, ring, or crop a seal.
 *   - Minimum size 28px; padded, never stretched.
 *   - Flat by default; 3D embossed for dark projector/podium surfaces.
 */
export default function SchoolBadge({
  code,
  name,
  logoUrl,
  size = 32,
  variant = "flat",
}: {
  code: string;
  name?: string;
  logoUrl?: string | null;
  size?: number;
  variant?: "flat" | "3d";
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const upper = code.toUpperCase();
  const safeSize = Math.max(28, size);
  const localSrc = KNOWN_SEALS.has(upper)
    ? `/logos/${variant === "3d" ? "3d" : "flat"}/${upper}.png`
    : null;
  const src = logoUrl || localSrc;

  if (!src || imgFailed) {
    return (
      <span
        className="seal-fallback"
        style={{ width: safeSize, height: safeSize }}
        title={name ?? upper}
      >
        {upper.slice(0, 4)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`${name ?? upper} seal`}
      title={name ?? upper}
      width={safeSize}
      height={safeSize}
      decoding="async"
      className="suc-seal"
      style={{ width: safeSize, height: safeSize }}
      onError={() => setImgFailed(true)}
    />
  );
}
