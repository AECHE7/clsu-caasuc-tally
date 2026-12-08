import BrandLogo from "@/components/BrandLogo";

export default function NotFound() {
  return (
    <div className="auth-shell">
      <div className="auth-card rise-card" style={{ textAlign: "center" }}>
        <div className="auth-top">
          <BrandLogo size={64} />
          <div className="eyebrow" style={{ marginTop: 14 }}>
            404 · Page Not Found
          </div>
          <h1 className="auth-title">This page doesn&apos;t exist</h1>
          <p className="auth-sub">
            The link you followed may be outdated. Return to the CAASUC 3 RCAF 2026 live medal
            tally, program schedule, or venue map.
          </p>
        </div>

        <div className="cta-actions" style={{ justifyContent: "center" }}>
          <a href="/" className="primary-link">
            Open Live Medal Tally →
          </a>
          <a href="/?tab=schedule" className="icon-btn">
            Program &amp; Map
          </a>
        </div>
      </div>
    </div>
  );
}
