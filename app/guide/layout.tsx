import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Staff Operations Guide · CAASUC 3 RCAF 2026",
  robots: { index: false, follow: false },
};

export default function GuideLayout({ children }: { children: React.ReactNode }) {
  return children;
}
