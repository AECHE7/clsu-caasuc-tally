import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://caasuc-tally.vercel.app",
  ),
  openGraph: {
    type: "website",
    siteName: "CAASUC 3 RCAF 2026",
    title: "CAASUC 3 RCAF 2026 — Live Tally",
    description:
      "Live medal tally for the CAASUC 3 Regional Culture and the Arts Festival, NEUST Cabanatuan City, 6-10 December 2026. Unofficial.",
  },
  title: "CAASUC 3 RCAF 2026 — Live Tally",
  description:
    "Unofficial live medal tally for the CAASUC 3 Regional Culture and the Arts Festival, NEUST Cabanatuan City, 6-10 December 2026.",
};

export const viewport = { themeColor: "#0d0f11" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
