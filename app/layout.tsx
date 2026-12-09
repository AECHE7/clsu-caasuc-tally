import type { Metadata } from "next";
import { Archivo, Inter } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import PwaRegister from "@/components/PwaRegister";
import "./globals.css";

const display = Archivo({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-display",
  display: "swap",
});

const sans = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://clsu-caasuc-tally.vercel.app",
  ),
  openGraph: {
    type: "website",
    siteName: "CAASUC 3 RCAF 2026",
    title: "CAASUC 3 RCAF 2026 — Live Medal Tally",
    description:
      "Live medal tally for the CAASUC 3 Regional Culture and the Arts Festival, NEUST Cabanatuan City, 6–10 December 2026. Unofficial.",
    images: [
      {
        url: "/logos/rcaf-2026-logo.png",
        width: 520,
        height: 290,
        alt: "CAASUC 3 RCAF 2026 Official Festival Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "CAASUC 3 RCAF 2026 — Live Medal Tally",
    description:
      "Live medal tally, 5-day program, and NEUST venue map for CAASUC 3 RCAF 2026.",
    images: ["/logos/rcaf-2026-logo.png"],
  },
  title: "CAASUC 3 RCAF 2026 — Live Medal Tally",
  description:
    "Unofficial live medal tally for the CAASUC 3 Regional Culture and the Arts Festival, NEUST Cabanatuan City, 6–10 December 2026.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0e11" },
    { media: "(prefers-color-scheme: light)", color: "#f7f6f1" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var p=window.location.pathname;if(p==='/display'){document.documentElement.setAttribute('data-theme','dark');return;}var t=window.localStorage.getItem('caasuc-theme');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;

const SPECULATION_RULES = JSON.stringify({
  prerender: [
    {
      source: "list",
      urls: ["/arcade", "/"],
      eagerness: "moderate",
    },
  ],
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script
          type="speculationrules"
          dangerouslySetInnerHTML={{ __html: SPECULATION_RULES }}
        />
      </head>
      <body>
        <PwaRegister />
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
