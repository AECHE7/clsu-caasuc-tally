/**
 * Official CLSU Cultural Affairs Office (CAO) seal mark.
 * Uses the white transparent monogram on dark surfaces and the green monogram on light surfaces.
 */
export default function BrandLogo({
  size = 48,
}: {
  size?: number;
  variant?: "flat" | "3d";
}) {
  return (
    <span className="brand-cao-wrap" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/clsu-cao-white.png"
        alt="CLSU Cultural Affairs Office"
        width={size}
        height={size}
        className="cao-logo cao-logo-dark"
        style={{ width: size, height: size }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logos/clsu-cao-green.png"
        alt="CLSU Cultural Affairs Office"
        width={size}
        height={size}
        className="cao-logo cao-logo-light"
        style={{ width: size, height: size }}
      />
    </span>
  );
}
