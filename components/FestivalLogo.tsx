/**
 * Official 2026 RCAF CAASUC 3 Festival Logo
 * ("Sining at Kultura ng Gitnang Luzon: Pamana at Pagkakakilanlan Tungo sa Pandaigdigang Inspirasyon")
 */
export default function FestivalLogo({
  height = 60,
  className = "",
}: {
  height?: number;
  className?: string;
}) {
  const width = Math.round((height * 520) / 290);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logos/rcaf-2026-logo.png"
      alt="CAASUC 3 RCAF 2026 — Sining at Kultura ng Gitnang Luzon"
      width={width}
      height={height}
      fetchPriority="high"
      decoding="async"
      className={"festival-logo" + (className ? ` ${className}` : "")}
      style={{ height, width: "auto" }}
    />
  );
}
