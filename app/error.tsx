"use client";

import { useEffect } from "react";
import BrandLogo from "@/components/BrandLogo";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Route error boundary caught:", error);
  }, [error]);

  return (
    <div className="auth-shell">
      <div className="auth-card rise-card" style={{ textAlign: "center" }}>
        <div className="auth-top">
          <BrandLogo size={64} />
          <div className="eyebrow" style={{ marginTop: 14 }}>
            CAASUC 3 RCAF 2026
          </div>
          <h1 className="auth-title">Something went wrong</h1>
          <p className="auth-sub">
            We hit an unexpected display error while loading this view. Your live tally data is
            safe — try refreshing below.
          </p>
        </div>

        <div className="cta-actions" style={{ justifyContent: "center" }}>
          <button type="button" className="primary" onClick={() => reset()}>
            Try again
          </button>
          <a href="/" className="icon-btn">
            Back to Live Tally
          </a>
        </div>
      </div>
    </div>
  );
}
