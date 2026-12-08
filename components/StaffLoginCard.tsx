"use client";

import { useState } from "react";
import FestivalLogo from "./FestivalLogo";

export default function StaffLoginCard({
  nextPath,
  eyebrow,
  title,
  subtitle,
  buttonLabel,
  bad,
}: {
  nextPath: "/encode" | "/admin";
  eyebrow: string;
  title: string;
  subtitle: string;
  buttonLabel: string;
  bad?: string | boolean;
}) {
  const [show, setShow] = useState(false);
  const isRateLimited = bad === "rate";

  return (
    <div className="auth-shell">
      <div className="auth-card rise-card">
        <div className="auth-top">
          <div className="dual-brand-marks" style={{ justifyContent: "center" }}>
            <FestivalLogo height={64} />
            <span className="brand-divider" aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logos/clsu-cao-white.png"
              alt="CLSU Cultural Affairs Office"
              className="cao-logo cao-logo-dark"
              width={56}
              height={56}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logos/clsu-cao-green.png"
              alt="CLSU Cultural Affairs Office"
              className="cao-logo cao-logo-light"
              width={56}
              height={56}
            />
          </div>
          <div className="eyebrow" style={{ marginTop: 14 }}>
            {eyebrow}
          </div>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-sub">{subtitle}</p>
        </div>

        {bad && (
          <div className="notice err-notice" style={{ marginBottom: 16 }}>
            <strong>{isRateLimited ? "Too many attempts." : "Access denied."}</strong>{" "}
            {isRateLimited
              ? "Please wait 5 minutes before trying again."
              : "Check the designated password and try again."}
          </div>
        )}

        <form method="post" action="/api/admin-login" className="auth-form">
          <input type="hidden" name="next" value={nextPath} />

          <label className="field">
            <span>Designated Password</span>
            <div className="pw-wrap">
              <input
                type={show ? "text" : "password"}
                name="key"
                placeholder="Enter password"
                autoComplete="current-password"
                autoFocus
                required
              />
              <button
                type="button"
                className="pw-toggle"
                onClick={() => setShow((v) => !v)}
                aria-label={show ? "Hide password" : "Show password"}
              >
                {show ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          <button type="submit" className="primary auth-submit">
            {buttonLabel}
          </button>
        </form>

        <div className="auth-footer" style={{ justifyContent: "center" }}>
          <a href="/">← Back to public tally</a>
        </div>
      </div>
    </div>
  );
}
