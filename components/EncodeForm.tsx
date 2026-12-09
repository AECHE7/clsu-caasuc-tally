"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { pointsFor, type ResultRow, type School } from "@/lib/standings";
import type { CompetitionMeta } from "@/lib/sheets";
import SchoolBadge from "./SchoolBadge";
import { IconCheck, IconCopy } from "./Icons";

type DraftRow = {
  id: number;
  rank: number;
  school: string;
  entry: string;
  pointsOverride: string;
};

const defaultRows = (): DraftRow[] => [
  { id: 1, rank: 1, school: "", entry: "", pointsOverride: "" },
  { id: 2, rank: 2, school: "", entry: "", pointsOverride: "" },
  { id: 3, rank: 3, school: "", entry: "", pointsOverride: "" },
  { id: 4, rank: 4, school: "", entry: "", pointsOverride: "" },
  { id: 5, rank: 5, school: "", entry: "", pointsOverride: "" },
];

export default function EncodeForm({
  schools,
  competitions,
  existingRows,
  initialIncoming = null,
}: {
  schools: School[];
  competitions: CompetitionMeta[];
  existingRows: ResultRow[];
  initialIncoming?: string | null;
}) {
  const router = useRouter();
  const clusters = useMemo(() => {
    const set = new Set(competitions.map((c) => c.cluster));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [competitions]);

  const [cluster, setCluster] = useState<string>(clusters[0] ?? "");
  const filteredComps = useMemo(
    () => competitions.filter((c) => !cluster || c.cluster === cluster),
    [competitions, cluster],
  );
  const [competition, setCompetition] = useState<string>(filteredComps[0]?.name ?? "");
  const [rows, setRows] = useState<DraftRow[]>(defaultRows);
  const [published, setPublished] = useState<boolean>(true);
  const [enteredBy, setEnteredBy] = useState<string>("");
  const [formNo, setFormNo] = useState<string>("");
  const [showOverride, setShowOverride] = useState<boolean>(false);
  const [submitState, setSubmitState] = useState<"idle" | "sending" | "failed" | "written">("idle");
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const [confirmRow, setConfirmRow] = useState<number | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [lastSummary, setLastSummary] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [partCodes, setPartCodes] = useState<string[]>([]);
  const [partDirty, setPartDirty] = useState<boolean>(false);
  const [savingParts, setSavingParts] = useState<boolean>(false);
  const [hypeActive, setHypeActive] = useState<boolean>(
    Boolean(initialIncoming && initialIncoming.toUpperCase() === (filteredComps[0]?.name ?? "").toUpperCase()),
  );
  const [sendingHype, setSendingHype] = useState<boolean>(false);
  const [step1Msg, setStep1Msg] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);
  const [pendingOnly, setPendingOnly] = useState<boolean>(false);
  const [partsExpandedMobile, setPartsExpandedMobile] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("caasuc-encoder-name");
      if (saved) setEnteredBy(saved);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (confirmRow === null) return;
    const t = setTimeout(() => setConfirmRow(null), 4000);
    return () => clearTimeout(t);
  }, [confirmRow]);

  const updateEnteredBy = (val: string) => {
    setEnteredBy(val);
    try {
      window.localStorage.setItem("caasuc-encoder-name", val);
    } catch {
      // ignore
    }
  };

  const selectedMeta = competitions.find((c) => c.name === competition) ?? null;
  const scale = selectedMeta?.scale ?? "default";
  const schoolByCode = useMemo(() => new Map(schools.map((s) => [s.code, s])), [schools]);

  // Count non-derived encoded rows per competition so staff spot pending events immediately
  const encodedCountByComp = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of existingRows) {
      if (r.derived) continue;
      const key = r.competition.toUpperCase();
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [existingRows]);

  const totalComps = competitions.length;
  const pendingCompsList = useMemo(
    () => competitions.filter((c) => (encodedCountByComp.get(c.name.toUpperCase()) ?? 0) === 0),
    [competitions, encodedCountByComp],
  );
  const encodedCompsCount = totalComps - pendingCompsList.length;
  const progressPct = totalComps > 0 ? Math.round((encodedCompsCount / totalComps) * 100) : 0;

  const visibleComps = useMemo(() => {
    if (!pendingOnly || pendingCompsList.length === 0) return filteredComps;
    const onlyPending = filteredComps.filter(
      (c) => (encodedCountByComp.get(c.name.toUpperCase()) ?? 0) === 0 || c.name === competition,
    );
    return onlyPending.length > 0 ? onlyPending : filteredComps;
  }, [filteredComps, pendingOnly, pendingCompsList.length, encodedCountByComp, competition]);

  // Sync participating SUCs chips whenever the selected competition changes
  useEffect(() => {
    const allCodes = schools.map((s) => s.code);
    const metaParts = selectedMeta?.participants;
    setPartCodes(metaParts && metaParts.length > 0 ? metaParts : allCodes);
    setPartDirty(false);
    setHypeActive(
      Boolean(initialIncoming && initialIncoming.toUpperCase() === competition.toUpperCase()),
    );
    setStep1Msg(null);
  }, [competition, selectedMeta, schools, initialIncoming]);

  const toggleIncomingHype = async (activate: boolean) => {
    if (!competition) return;
    setSendingHype(true);
    setStep1Msg(null);
    setStatus(null);
    try {
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setIncoming",
          competition: activate ? competition : "",
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setHypeActive(activate);
      const msg = activate
        ? `Live Incoming Call ACTIVE for "${competition}" — showing on / and /display within ~15–30s.`
        : "Incoming Call cleared.";
      setStep1Msg({ kind: "ok", msg });
      setStatus({ kind: "ok", msg });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Could not trigger incoming call.";
      const hint = raw.toLowerCase().includes("rank") || raw.toLowerCase().includes("row 1")
        ? "Your Google Apps Script needs the latest Code.gs deployed (Deploy -> Manage deployments -> Edit -> New version -> Deploy)."
        : raw;
      setStep1Msg({ kind: "err", msg: hint });
      setStatus({ kind: "err", msg: hint });
    } finally {
      setSendingHype(false);
    }
  };

  const togglePart = (code: string) => {
    setPartCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code],
    );
    setPartDirty(true);
  };

  const saveParticipants = async () => {
    if (!competition) return;
    setSavingParts(true);
    setStatus(null);
    try {
      const allSelected = partCodes.length === schools.length;
      const ordered = schools.map((s) => s.code).filter((c) => partCodes.includes(c));
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setParticipants",
          competition,
          participants: allSelected ? "ALL" : ordered.join(","),
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setPartDirty(false);
      setStatus({
        kind: "ok",
        msg: `Saved participating SUCs for "${competition}" (${ordered.length}/${schools.length}).`,
      });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "err",
        msg: err instanceof Error ? err.message : "Could not save participants.",
      });
    } finally {
      setSavingParts(false);
    }
  };

  // Existing non-derived rows in the Google Sheet for this competition
  const alreadyEncoded = useMemo(
    () =>
      existingRows
        .filter((r) => !r.derived && r.competition.toUpperCase() === competition.toUpperCase())
        .sort((a, b) => a.rank - b.rank || a.school.localeCompare(b.school)),
    [existingRows, competition],
  );

  const onClusterChange = (nextCluster: string) => {
    setCluster(nextCluster);
    const list = competitions.filter((c) => c.cluster === nextCluster);
    const nextComp =
      pendingOnly && pendingCompsList.length > 0
        ? list.find((c) => (encodedCountByComp.get(c.name.toUpperCase()) ?? 0) === 0) ?? list[0]
        : list[0];
    setCompetition(nextComp?.name ?? "");
    setStatus(null);
    setSubmitState("idle");
  };

  const jumpToNextPending = () => {
    if (pendingCompsList.length === 0) return;
    const currentIdx = pendingCompsList.findIndex(
      (c) => c.name.toUpperCase() === competition.toUpperCase(),
    );
    const next =
      currentIdx >= 0
        ? pendingCompsList[(currentIdx + 1) % pendingCompsList.length]
        : pendingCompsList[0];
    if (!next) return;
    setCluster(next.cluster);
    setCompetition(next.name);
    setStatus(null);
    setSubmitState("idle");
  };

  const clearDraftRows = () => {
    setRows(defaultRows());
    setSubmitState("idle");
  };

  const updateRow = (id: number, patch: Partial<DraftRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    if (submitState !== "idle") setSubmitState("idle");
  };

  const addRow = () => {
    setRows((prev) => {
      const nextRank = Math.min(13, (prev[prev.length - 1]?.rank ?? 0) + 1);
      return [...prev, { id: Date.now(), rank: nextRank, school: "", entry: "", pointsOverride: "" }];
    });
  };

  const removeRow = (id: number) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  // Real-time validation & readback (matches PDF Wireframe pp. 5-6)
  const validation = useMemo(() => {
    const filled = rows.filter((r) => r.school.trim() !== "");
    const blank = rows.filter((r) => r.school.trim() === "");
    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. Duplicate (school, rank) inside form or vs alreadyEncoded
    const seenPairs = new Set<string>(
      alreadyEncoded.map((r) => `${r.school}|${r.rank}`),
    );
    const schoolCounts = new Map<string, number>();
    for (const r of filled) {
      const k = `${r.school}|${r.rank}`;
      if (seenPairs.has(k)) {
        errors.push(`${r.school} at #${r.rank} is duplicated (in this form or already encoded).`);
      }
      seenPairs.add(k);
      schoolCounts.set(r.school, (schoolCounts.get(r.school) ?? 0) + 1);
    }

    // 2. Same school at different ranks (valid for soloists, confirm)
    for (const [code, cnt] of schoolCounts) {
      if (cnt > 1) {
        warnings.push(`${code} appears ${cnt} times at different ranks (valid for soloists — confirm).`);
      }
    }

    // 3. Blank rows
    if (filled.length > 0 && blank.length > 0) {
      const ranks = blank.map((b) => `#${b.rank}`).join(", ");
      warnings.push(
        `${ranks} ${blank.length === 1 ? "has" : "have"} no university selected and will be skipped on submit.`,
      );
    }

    // 4. Tie-skip check: if two rows share rank N, rank N+1 must be skipped
    const rankCounts = new Map<number, number>();
    for (const r of filled) rankCounts.set(r.rank, (rankCounts.get(r.rank) ?? 0) + 1);
    const tiedRanks: number[] = [];
    for (const [rk, cnt] of rankCounts) {
      if (cnt > 1) {
        tiedRanks.push(rk);
        for (let skip = rk + 1; skip < rk + cnt; skip++) {
          if (rankCounts.has(skip)) {
            warnings.push(
              `Tie at #${rk} (${cnt} entries) — #${skip} should be skipped per the manual; next place is #${rk + cnt}.`,
            );
          }
        }
      }
    }

    // 5. Total points readback
    let totalPts = 0;
    for (const r of filled) {
      const ov = r.pointsOverride.trim() !== "" ? Number(r.pointsOverride.trim()) : null;
      totalPts += ov !== null && Number.isFinite(ov) ? ov : pointsFor(r.rank, scale);
    }

    const tieNote =
      tiedRanks.length > 0
        ? ` · tie at ${tiedRanks.sort((a, b) => a - b).map((x) => `#${x}`).join(", ")}`
        : "";
    const partNote =
      scale === "talent"
        ? " · talent scale (no 6th–13th participation pts)"
        : " · ranks 6–13 credited from the event's participant list";
    const readback =
      filled.length > 0
        ? `Readback: ${filled.length} placement${filled.length === 1 ? "" : "s"}${tieNote} · ${totalPts} points${partNote}.`
        : null;

    return {
      filled,
      errors,
      warnings,
      issueCount: errors.length + warnings.length,
      totalPts,
      readback,
    };
  }, [rows, alreadyEncoded, scale]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!competition) {
      setStatus({ kind: "err", msg: "Select a competition first." });
      return;
    }
    if (validation.filled.length === 0) {
      setStatus({ kind: "err", msg: "Select at least one winning university." });
      return;
    }
    if (validation.errors.length > 0) {
      setStatus({ kind: "err", msg: validation.errors[0] });
      return;
    }

    setSubmitState("sending");
    setStatus(null);
    try {
      const payload = {
        rows: validation.filled.map((r) => ({
          competition,
          school: r.school,
          rank: Number(r.rank),
          entry: r.entry.trim(),
          published,
          enteredBy: enteredBy.trim(),
          formNo: formNo.trim(),
          pointsOverride:
            r.pointsOverride.trim() === "" ? null : Number(r.pointsOverride.trim()),
        })),
      };
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        startRow?: number;
        count?: number;
      };
      if (!res.ok || !json.ok) {
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }
      const rangeMsg = json.startRow
        ? ` (RESULTS rows ${json.startRow}–${json.startRow + (json.count ?? validation.filled.length) - 1})`
        : "";
      const summaryLines = [
        `CAASUC 3 RCAF 2026 — ${competition} (${selectedMeta?.cluster ?? cluster})`,
        ...[...validation.filled]
          .sort((a, b) => a.rank - b.rank)
          .map((r) => `#${r.rank} ${r.school}${r.entry.trim() ? ` — ${r.entry.trim()}` : ""}`),
        `Live tally: ${window.location.origin}`,
      ];
      setLastSummary(summaryLines.join("\n"));
      setCopiedSummary(false);
      setSubmitState("written");
      setStatus({
        kind: "ok",
        msg: `Written ${json.count ?? validation.filled.length} placement(s) for "${competition}"${rangeMsg}. ${
          published ? "On the public board within ~30s." : "Staged as Draft — publish below when ready."
        }`,
      });
      setRows(defaultRows());
      setFormNo("");
      router.refresh();
    } catch (err) {
      setSubmitState("failed");
      setStatus({
        kind: "err",
        msg: err instanceof Error ? err.message : "Failed to reach Apps Script — try again.",
      });
    }
  };

  const handleRowAction = async (
    action: "retract" | "setPublished",
    rowNumber: number,
    nextPublished?: boolean,
  ) => {
    setBusyRow(rowNumber);
    setStatus(null);
    try {
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "retract"
            ? { action: "retract", rowNumber }
            : { action: "setPublished", rowNumber, published: nextPublished },
        ),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setStatus({
        kind: "ok",
        msg:
          action === "retract"
            ? `Retracted Row ${rowNumber} from RESULTS.`
            : `Row ${rowNumber} marked ${nextPublished ? "Published (Live)" : "Draft (Hidden)"}.`,
      });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "err",
        msg: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setBusyRow(null);
    }
  };

  return (
    <form className="encode-form" onSubmit={handleSubmit}>
      {/* Ceremony Progress & Quick-Jump Strip */}
      <div className="encode-progress-strip">
        <div className="encode-progress-info">
          <div className="encode-progress-top">
            <span className="encode-progress-label">Ceremony Progress</span>
            <span className="encode-progress-stat">
              <strong>
                {encodedCompsCount} / {totalComps}
              </strong>{" "}
              encoded · {pendingCompsList.length} pending
            </span>
          </div>
          <div className="encode-progress-track" aria-hidden="true">
            <div className="encode-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
        <div className="encode-progress-actions">
          <button
            type="button"
            className={"mini-btn" + (pendingOnly ? " active" : "")}
            aria-pressed={pendingOnly}
            onClick={() => {
              const nextVal = !pendingOnly;
              setPendingOnly(nextVal);
              if (
                nextVal &&
                pendingCompsList.length > 0 &&
                (encodedCountByComp.get(competition.toUpperCase()) ?? 0) > 0
              ) {
                jumpToNextPending();
              }
            }}
          >
            Pending only
          </button>
          <button
            type="button"
            className="mini-btn accent-btn"
            disabled={pendingCompsList.length === 0}
            onClick={jumpToNextPending}
          >
            Next pending →
          </button>
        </div>
      </div>

      <div className="encode-bento">
        <div className="encode-col-main">
          {/* Step 1: Select Category & Competition */}
          <div className="encode-card">
            <div className="encode-head-row">
              <div className="encode-step">1 · Select Category &amp; Event</div>
              {alreadyEncoded.length > 0 && (
                <a href="#already-encoded-card" className="encode-encoded-jump">
                  {alreadyEncoded.length} already encoded ↓
                </a>
              )}
            </div>

            <div className="encode-grid-2">
              <label className="field" htmlFor="encode-cluster">
                <span>Category / cluster</span>
                <select
                  id="encode-cluster"
                  name="cluster"
                  value={cluster}
                  onChange={(e) => onClusterChange(e.target.value)}
                >
                  {clusters.map((c) => {
                    const pendingInCluster = competitions.filter(
                      (comp) =>
                        comp.cluster === c &&
                        (encodedCountByComp.get(comp.name.toUpperCase()) ?? 0) === 0,
                    ).length;
                    return (
                      <option key={c} value={c}>
                        {c} ({pendingInCluster > 0 ? `${pendingInCluster} pending` : "done"})
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="field" htmlFor="encode-competition">
                <span>Competition / event</span>
                <select
                  id="encode-competition"
                  name="competition"
                  value={competition}
                  onChange={(e) => {
                    setCompetition(e.target.value);
                    setStatus(null);
                    setSubmitState("idle");
                  }}
                >
                  {visibleComps.map((c) => {
                    const cnt = encodedCountByComp.get(c.name.toUpperCase()) ?? 0;
                    return (
                      <option key={c.name} value={c.name}>
                        {c.name} {cnt > 0 ? `(${cnt} encoded)` : "(pending)"}
                      </option>
                    );
                  })}
                </select>
              </label>
            </div>

            {selectedMeta && (
              <>
                <div className="encode-meta">
                  <span className="pill">
                    {scale === "talent"
                      ? "Talent scale · 5 / 4 / 3 / 2 / 1"
                      : "Standard scale · 10 / 8 / 6 / 4 / 2 · +1 for 6th–12th"}
                  </span>
                  {selectedMeta.schedule && <span className="muted">{selectedMeta.schedule}</span>}
                </div>

                <div className={"encode-hype-bar" + (hypeActive ? " live" : "")}>
                  <div className="encode-hype-copy">
                    <span className="encode-hype-dot" aria-hidden="true" />
                    <span>
                      {hypeActive
                        ? "Incoming hype call is ON AIR for public screens"
                        : 'Broadcast "Incoming Result" call to public screens before publishing'}
                    </span>
                  </div>
                  <button
                    type="button"
                    className={hypeActive ? "mini-btn confirm-danger" : "primary"}
                    style={{ padding: "6px 12px", fontSize: 12 }}
                    disabled={sendingHype}
                    onClick={() => toggleIncomingHype(!hypeActive)}
                  >
                    {sendingHype
                      ? "Sending…"
                      : hypeActive
                        ? "Stop Incoming Call"
                        : "Announce Incoming"}
                  </button>
                </div>
              </>
            )}

            {step1Msg && (
              <div
                className={"notice " + (step1Msg.kind === "ok" ? "ok-notice" : "err-notice")}
                style={{ marginTop: 10, marginBottom: 0 }}
              >
                <strong>{step1Msg.kind === "ok" ? "Live Hype:" : "Action needed:"}</strong>{" "}
                {step1Msg.msg}
              </div>
            )}
          </div>

          {/* Step 2: Enter Winners */}
          <div className="encode-card">
            <div className="encode-head-row">
              <div className="encode-step">2 · Enter Winners — Points Auto-Calculated</div>
              <div className="encode-step2-tools">
                <label className="inline-check">
                  <input
                    type="checkbox"
                    checked={showOverride}
                    onChange={(e) => setShowOverride(e.target.checked)}
                  />
                  <span>Custom pts</span>
                </label>
                {validation.filled.length > 0 && (
                  <button type="button" className="mini-btn" onClick={clearDraftRows}>
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="encode-rows">
              {rows.map((r) => {
                const hasSchool = r.school.trim() !== "";
                const autoPts = pointsFor(r.rank, scale);
                const shownPts =
                  r.pointsOverride.trim() !== "" && Number.isFinite(Number(r.pointsOverride))
                    ? Number(r.pointsOverride)
                    : autoPts;
                const rankClass =
                  r.rank === 1
                    ? " rank-1"
                    : r.rank === 2
                      ? " rank-2"
                      : r.rank === 3
                        ? " rank-3"
                        : "";
                return (
                  <div className={"encode-row" + rankClass} key={r.id}>
                    <select
                      aria-label="Place"
                      className="rank-select"
                      value={r.rank}
                      onChange={(e) => updateRow(r.id, { rank: Number(e.target.value) })}
                    >
                      {Array.from({ length: 13 }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          #{n}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="University"
                      className="school-select"
                      value={r.school}
                      onChange={(e) => updateRow(r.id, { school: e.target.value })}
                    >
                      <option value="">— Select university —</option>
                      {schools.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.code} — {s.name}
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      className="entry-input"
                      placeholder="Title / performer / group (optional)"
                      value={r.entry}
                      onChange={(e) => updateRow(r.id, { entry: e.target.value })}
                    />

                    {showOverride && (
                      <input
                        type="number"
                        className="override-input"
                        placeholder={String(autoPts)}
                        value={r.pointsOverride}
                        onChange={(e) => updateRow(r.id, { pointsOverride: e.target.value })}
                        title="Optional custom points override"
                      />
                    )}

                    <span className={"pts-pill" + (hasSchool ? "" : " awaiting")}>
                      {hasSchool ? `+${shownPts} pts` : "awaiting"}
                    </span>

                    {rows.length > 1 && (
                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => removeRow(r.id)}
                        aria-label="Remove row"
                        title="Remove row"
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="encode-add-bar">
              <button type="button" className="icon-btn" onClick={addRow}>
                + Add place / tie
              </button>
              <span>
                Two rows on the same rank both score — the next place skips, as the manual requires.
              </span>
            </div>
          </div>

          {/* Mobile-Only Validation Banner above Step 3 */}
          {(validation.errors.length > 0 || validation.warnings.length > 0 || validation.readback) && (
            <div
              className={
                "notice encode-mobile-only " +
                (validation.errors.length > 0
                  ? "err-notice"
                  : validation.warnings.length > 0
                    ? "warn-notice"
                    : "ok-notice")
              }
              style={{ marginBottom: 0 }}
            >
              {validation.errors.map((err, i) => (
                <div key={`m-e-${i}`}>
                  <strong>Blocking issue:</strong> {err}
                </div>
              ))}
              {validation.warnings.map((w, i) => (
                <div key={`m-w-${i}`}>
                  <strong>Note:</strong> {w}
                </div>
              ))}
              {validation.readback && <div style={{ marginTop: 4 }}>{validation.readback}</div>}
            </div>
          )}

          {/* Step 3: Audit & Publish */}
          <div className="encode-card">
            <div className="encode-step">3 · Audit &amp; Publish</div>
            <div className="encode-grid-2">
              <label className="field" htmlFor="encode-entered-by">
                <span>Encoded by (name / initials)</span>
                <input
                  id="encode-entered-by"
                  name="enteredBy"
                  type="text"
                  placeholder="e.g. N. Gadiano"
                  value={enteredBy}
                  onChange={(e) => updateEnteredBy(e.target.value)}
                />
              </label>
              <label className="field" htmlFor="encode-form-no">
                <span>Official form no. (optional)</span>
                <input
                  id="encode-form-no"
                  name="formNo"
                  type="text"
                  placeholder="e.g. TAB-014"
                  value={formNo}
                  onChange={(e) => setFormNo(e.target.value)}
                />
              </label>
            </div>

            <div className="encode-submit-bar">
              <label className="inline-check strong-check">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                />
                <span>
                  Publish immediately to the live tally — on the board within 30s; untick to stage
                </span>
              </label>

              <button
                type="submit"
                className="primary encode-submit-btn"
                disabled={submitState === "sending" || validation.errors.length > 0}
              >
                {submitState === "sending"
                  ? "Sending…"
                  : submitState === "failed"
                    ? "Failed — retry"
                    : "Review & submit"}
                {validation.issueCount > 0 && submitState !== "sending" && (
                  <span className="issue-tag">
                    {validation.issueCount} {validation.issueCount === 1 ? "issue" : "issues"}
                  </span>
                )}
              </button>
            </div>

            {status && (
              <div
                className={"notice " + (status.kind === "ok" ? "ok-notice" : "err-notice")}
                style={{
                  marginTop: 12,
                  marginBottom: 0,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <span>
                  <strong>{status.kind === "ok" ? "Saved:" : "Failed:"}</strong> {status.msg}
                </span>
                {status.kind === "ok" && lastSummary && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(lastSummary);
                        setCopiedSummary(true);
                        setTimeout(() => setCopiedSummary(false), 2400);
                      } catch {
                        // clipboard blocked
                      }
                    }}
                  >
                    {copiedSummary ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copiedSummary ? "Copied for chat" : "Copy result for chat"}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Rail */}
        <aside className="encode-col-rail" aria-label="Validation, participants, and existing rows">
          {/* Desktop-Only Live Validation & Readback Card */}
          <div className="encode-card encode-rail-card encode-desktop-only">
            <div className="encode-rail-head">
              <div className="encode-step" style={{ marginBottom: 0 }}>
                Live Pre-Flight Check
              </div>
              <span
                className={
                  "encode-val-pill " +
                  (validation.errors.length > 0
                    ? "err"
                    : validation.warnings.length > 0
                      ? "warn"
                      : validation.filled.length > 0
                        ? "ok"
                        : "idle")
                }
              >
                {validation.errors.length > 0
                  ? "Blocked"
                  : validation.warnings.length > 0
                    ? "Review Notes"
                    : validation.filled.length > 0
                      ? `Ready · ${validation.totalPts} pts`
                      : "Awaiting entries"}
              </span>
            </div>

            {validation.errors.length === 0 &&
            validation.warnings.length === 0 &&
            !validation.readback ? (
              <p className="encode-empty-state">
                Select at least one winning university in Step 2 to preview points and tie rules.
              </p>
            ) : (
              <div className="encode-val-list">
                {validation.errors.map((err, i) => (
                  <div className="notice err-notice" style={{ marginBottom: 0 }} key={`d-e-${i}`}>
                    <strong>Blocking issue:</strong> {err}
                  </div>
                ))}
                {validation.warnings.map((w, i) => (
                  <div className="notice warn-notice" style={{ marginBottom: 0 }} key={`d-w-${i}`}>
                    <strong>Note:</strong> {w}
                  </div>
                ))}
                {validation.readback && (
                  <div className="notice ok-notice" style={{ marginBottom: 0 }}>
                    {validation.readback}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Participating SUCs Card */}
          {selectedMeta && scale !== "talent" && schools.length > 0 && (
            <div className="encode-card encode-rail-card">
              <div className="encode-rail-head">
                <span className="part-title">
                  Participating SUCs ({partCodes.length}/{schools.length})
                </span>
                <div className="part-actions">
                  {partCodes.length < schools.length && (
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => {
                        setPartCodes(schools.map((s) => s.code));
                        setPartDirty(true);
                      }}
                    >
                      Select all
                    </button>
                  )}
                  {partDirty && (
                    <button
                      type="button"
                      className="primary"
                      style={{ padding: "5px 11px", fontSize: 12 }}
                      disabled={savingParts}
                      onClick={saveParticipants}
                    >
                      {savingParts ? "Saving…" : "Save"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="mini-btn encode-part-toggle"
                    aria-expanded={partsExpandedMobile || partDirty}
                    onClick={() => setPartsExpandedMobile((v) => !v)}
                  >
                    {partsExpandedMobile || partDirty ? "Hide" : "Edit"}
                  </button>
                </div>
              </div>

              <div
                className={
                  "encode-part-body" + (partsExpandedMobile || partDirty ? "" : " collapsed")
                }
              >
                <div className="part-chips">
                  {schools.map((s) => {
                    const on = partCodes.includes(s.code);
                    return (
                      <button
                        key={s.code}
                        type="button"
                        className={"part-chip" + (on ? " on" : "")}
                        aria-pressed={on}
                        onClick={() => togglePart(s.code)}
                      >
                        {s.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Already Encoded Card */}
          <div
            id="already-encoded-card"
            className={
              "encode-card encode-rail-card" +
              (alreadyEncoded.length === 0 ? " encode-desktop-only" : "")
            }
          >
            <div className="encode-rail-head">
              <div className="encode-step" style={{ marginBottom: 0 }}>
                Already Encoded ({alreadyEncoded.length})
              </div>
              {alreadyEncoded.length > 0 && (
                <span className="muted" style={{ fontSize: 11.5 }}>
                  {competition}
                </span>
              )}
            </div>

            {alreadyEncoded.length === 0 ? (
              <p className="encode-empty-state">
                No placements encoded yet for &ldquo;{competition}&rdquo;.
              </p>
            ) : (
              <div className="existing-list">
                {alreadyEncoded.map((r) => {
                  const s = schoolByCode.get(r.school);
                  const pts = r.pointsOverride ?? pointsFor(r.rank, r.scale);
                  const isBusy = busyRow === r.rowNumber;
                  return (
                    <div className="existing-row" key={`${r.rowNumber}-${r.school}-${r.rank}`}>
                      <span className="muted">Row {r.rowNumber}</span>
                      <strong>#{r.rank}</strong>
                      <SchoolBadge code={r.school} name={s?.name} logoUrl={s?.logoUrl} size={28} />
                      <strong>{r.school}</strong>
                      {r.entry && <span className="muted">— {r.entry}</span>}
                      <span className="muted">+{pts} pts</span>
                      <span className={"status-chip " + (r.published ? "live" : "draft")}>
                        {r.published ? "Live" : "Draft"}
                      </span>
                      {r.rowNumber && (
                        <div className="existing-actions">
                          <button
                            type="button"
                            className="mini-btn"
                            disabled={isBusy}
                            onClick={() =>
                              handleRowAction("setPublished", r.rowNumber!, !r.published)
                            }
                          >
                            {r.published ? "Unpublish" : "Publish"}
                          </button>
                          <button
                            type="button"
                            className={
                              "mini-btn " +
                              (confirmRow === r.rowNumber ? "confirm-danger" : "danger")
                            }
                            disabled={isBusy}
                            onClick={() => {
                              if (confirmRow === r.rowNumber) {
                                setConfirmRow(null);
                                void handleRowAction("retract", r.rowNumber!);
                              } else {
                                setConfirmRow(r.rowNumber!);
                              }
                            }}
                          >
                            {confirmRow === r.rowNumber ? "Confirm retract?" : "Retract"}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      </div>
    </form>
  );
}
