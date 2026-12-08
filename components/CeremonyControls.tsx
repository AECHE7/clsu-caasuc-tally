"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const PRESETS = [
  {
    label: "Awarding in progress",
    text: "Awarding Ceremony in progress — standings update live after each stage announcement.",
  },
  {
    label: "Final tally notice",
    text: "Final unofficial tally as of 9 December 2026. Official results are governed by the signed tabulation sheets.",
  },
];

export default function CeremonyControls({
  initialBanner,
  initialHold,
}: {
  initialBanner: string | null;
  initialHold: boolean;
}) {
  const router = useRouter();
  const [banner, setBanner] = useState(initialBanner ?? "");
  const [hold, setHold] = useState(initialHold);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setCeremonyControls",
          banner: banner.trim(),
          holdStandings: hold,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setStatus({
        kind: "ok",
        msg: hold
          ? "Emergency hold ACTIVE — standings paused on / and /display (~30s)."
          : banner.trim()
            ? "Ceremony banner saved — live on / and /display within ~30s."
            : "Banner cleared & normal live standings active.",
      });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "err",
        msg: err instanceof Error ? err.message : "Could not update ceremony controls.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="encode-card" style={{ marginBottom: 20 }}>
      <div className="encode-head-row">
        <div className="encode-step">Ceremony Controls (Live on / &amp; /display)</div>
        <span className={"status-chip " + (hold ? "draft" : "live")}>
          {hold ? "Standings Held" : "Normal Live"}
        </span>
      </div>

      <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label className="field" htmlFor="ceremony-banner-input">
          <span>Announcement Banner Text (leave blank to hide)</span>
          <input
            id="ceremony-banner-input"
            name="ceremonyBanner"
            type="text"
            maxLength={260}
            placeholder="e.g. Awarding Ceremony in progress — updates follow each announcement"
            value={banner}
            onChange={(e) => setBanner(e.target.value)}
          />
        </label>

        <div className="chips">
          {PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              className="chip"
              onClick={() => setBanner(p.text)}
            >
              Use: {p.label}
            </button>
          ))}
          {banner && (
            <button type="button" className="chip" onClick={() => setBanner("")}>
              Clear banner
            </button>
          )}
        </div>

        <label className="inline-check strong-check" htmlFor="ceremony-hold-toggle">
          <input
            id="ceremony-hold-toggle"
            name="holdStandings"
            type="checkbox"
            checked={hold}
            onChange={(e) => setHold(e.target.checked)}
          />
          <span>
            Emergency Hold — temporarily pause standings display during a judge recount
          </span>
        </label>

        <div className="encode-submit-bar" style={{ marginTop: 4 }}>
          <span className="muted" style={{ fontSize: 12 }}>
            Applies to all phones &amp; hall projector within ~30–60s (no redeploy needed).
          </span>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save Ceremony Controls"}
          </button>
        </div>
      </form>

      {status && (
        <div
          className={"notice " + (status.kind === "ok" ? "ok-notice" : "err-notice")}
          style={{ marginTop: 12, marginBottom: 0 }}
        >
          <strong>{status.kind === "ok" ? "Updated:" : "Failed:"}</strong> {status.msg}
        </div>
      )}
    </section>
  );
}
