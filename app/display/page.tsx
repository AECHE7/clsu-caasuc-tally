"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useTally, asOf, ago, ageMs } from "@/lib/useTally";
import StandingsTable from "@/components/StandingsTable";

/** Anything older than this is not "Live", whatever the fetch said. */
const STALE_AFTER_MS = 150_000;

/** A silent render freeze on a projector lasts all night. Reload periodically. */
const RELOAD_EVERY_MS = 30 * 60 * 1000;

export default function Display() {
  const { data, error } = useTally(60_000);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => window.location.reload(), RELOAD_EVERY_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    QRCode.toDataURL(window.location.origin, {
      margin: 1,
      width: 320,
      color: { dark: "#0d0f11", light: "#ffffff" },
    })
      .then(setQr)
      .catch(() => setQr(null));
  }, []);

  const age = ageMs(data?.updatedAt);
  const stale = error !== null || (age !== null && age > STALE_AFTER_MS);

  const latest = [...(data?.results ?? [])]
    .filter((r) => r.announcedAt)
    .sort((a, b) => (b.announcedAt ?? "").localeCompare(a.announcedAt ?? ""))
    .slice(0, 3);

  return (
    <div className="display">
      <div className="d-top">
        <div>
          <div className="eyebrow">Regional Culture and the Arts Festival</div>
          <h1>{data?.eventName ?? "CAASUC 3 RCAF 2026"} — Medal Tally</h1>
          <div className="meta">
            <span className={"badge" + (stale ? " stale" : "")}>
              <span className="dot" />
              {stale ? "Reconnecting" : "Live"}
            </span>
            <span>
              {asOf(data?.updatedAt)} · {ago(data?.updatedAt)}
            </span>
            <span>Unofficial — official results are the signed tabulation sheets</span>
          </div>
        </div>
        {qr && (
          <div className="d-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="Scan to follow the tally on your phone" />
            <span>Scan to follow</span>
          </div>
        )}
      </div>

      {data ? <StandingsTable rows={data.standings} /> : <p className="sub">Loading…</p>}

      {latest.length > 0 && (
        <div className="ticker">
          {latest.map((c) => (
            <span key={c.competition}>
              <strong>{c.competition}:</strong>{" "}
              {c.places.slice(0, 3).map((p) => `${p.rank}. ${p.school}`).join("  ")}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
