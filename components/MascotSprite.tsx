/**
 * 32-bit retro RPG chibi pixel-art mascot sprites modeled directly on the
 * 12 CAASUC III RCAF 2026 SUC character illustrations (The Blaze).
 * Transparent 160x160 PNGs served from /public/mascots/{CODE}.png with
 * signature per-SUC CSS idle animations and Race Replay sprint hopping.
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

export default function MascotSprite({
  code,
  size = 34,
  hopping = false,
  className = "",
}: {
  code: string;
  size?: number;
  hopping?: boolean;
  className?: string;
}) {
  const upper = code.toUpperCase();
  const moniker = MASCOT_MONIKER[upper];
  if (!moniker) return null;

  return (
    <img
      src={`/mascots/${upper}.png`}
      alt={`${upper} ${moniker} mascot`}
      width={size}
      height={size}
      decoding="async"
      draggable={false}
      data-mascot={upper}
      className={
        `pixel-sprite anim-${upper.toLowerCase()}` +
        (hopping ? " hopping" : "") +
        (className ? ` ${className}` : "")
      }
      style={{ width: size, height: size }}
    />
  );
}
