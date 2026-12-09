"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { NewsItem } from "@/lib/sheets";
import { COLLEGIAN_FB_URL } from "./NewsCard";

export default function NewsPostForm({ existingNews }: { existingNews: NewsItem[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [url, setUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [source, setSource] = useState("The CLSU Collegian");
  const [postedBy, setPostedBy] = useState("");
  const [published, setPublished] = useState(true);
  const [sending, setSending] = useState(false);
  const [busyRow, setBusyRow] = useState<number | null>(null);
  const [confirmRow, setConfirmRow] = useState<number | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("caasuc-encoder-name");
      if (saved) setPostedBy(saved);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (confirmRow === null) return;
    const t = setTimeout(() => setConfirmRow(null), 4000);
    return () => clearTimeout(t);
  }, [confirmRow]);

  const updatePostedBy = (val: string) => {
    setPostedBy(val);
    try {
      window.localStorage.setItem("caasuc-encoder-name", val);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setStatus({ kind: "err", msg: "Enter an article headline first." });
      return;
    }
    setSending(true);
    setStatus(null);
    try {
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "addNews",
          title: title.trim(),
          summary: summary.trim(),
          url: url.trim(),
          imageUrl: imageUrl.trim(),
          source: source.trim() || "The CLSU Collegian",
          published,
          postedBy: postedBy.trim(),
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      setStatus({
        kind: "ok",
        msg: `Posted "${title.trim()}". ${published ? "Live in the News section within ~30–60s." : "Saved as Draft."}`,
      });
      setTitle("");
      setSummary("");
      setUrl("");
      setImageUrl("");
      router.refresh();
    } catch (err) {
      setStatus({ kind: "err", msg: err instanceof Error ? err.message : "Could not post update." });
    } finally {
      setSending(false);
    }
  };

  const handleAction = async (
    action: "retractNews" | "setNewsPublished",
    rowNumber: number,
    nextPub?: boolean,
  ) => {
    setBusyRow(rowNumber);
    setStatus(null);
    try {
      const res = await fetch("/api/encode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "retractNews"
            ? { action, rowNumber }
            : { action, rowNumber, published: nextPub },
        ),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error ?? `HTTP ${res.status}`);
      router.refresh();
    } catch (err) {
      setStatus({ kind: "err", msg: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setBusyRow(null);
    }
  };

  return (
    <section id="news-publisher" className="encode-bento">
      <div className="encode-col-main">
        <form className="encode-card" onSubmit={handleSubmit}>
          <div className="encode-head-row">
            <div className="encode-step">Press &amp; Collegian Desk</div>
            <a
              href={COLLEGIAN_FB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mini-btn"
            >
              Open CLSU Collegian FB ↗
            </a>
          </div>
          <p className="encode-news-sub">
            Paste a coverage headline and Facebook link from <strong>The CLSU Collegian</strong> to
            feature it in the scoreboard&apos;s News section.
          </p>

          <div className="encode-grid-2" style={{ marginBottom: 12 }}>
            <label className="field" htmlFor="news-title">
              <span>Article / Update Headline</span>
              <input
                id="news-title"
                name="newsTitle"
                type="text"
                placeholder="e.g. CLSU Rondalla Dancers clinch 1st Place in Folk Dance"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="field" htmlFor="news-source">
              <span>Press Source</span>
              <input
                id="news-source"
                name="newsSource"
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              />
            </label>
          </div>

          <label className="field" htmlFor="news-summary" style={{ marginBottom: 12 }}>
            <span>Short Summary / Excerpt (optional)</span>
            <input
              id="news-summary"
              name="newsSummary"
              type="text"
              placeholder="1–2 sentence recap for spectators..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
            />
          </label>

          <div className="encode-grid-2" style={{ marginBottom: 12 }}>
            <label className="field" htmlFor="news-url">
              <span>Facebook Post / Article URL (optional)</span>
              <input
                id="news-url"
                name="newsUrl"
                type="text"
                placeholder="https://www.facebook.com/CLSUCollegianOfficial/posts/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
            </label>
            <label className="field" htmlFor="news-image-url">
              <span>Direct Photo URL (optional)</span>
              <input
                id="news-image-url"
                name="newsImageUrl"
                type="text"
                placeholder="https://...jpg (optional thumbnail)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
            </label>
          </div>

          <div className="encode-submit-bar">
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
              <label className="inline-check strong-check" htmlFor="news-published">
                <input
                  id="news-published"
                  name="newsPublished"
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                />
                <span>Publish immediately</span>
              </label>
              <input
                id="news-posted-by"
                name="newsPostedBy"
                type="text"
                placeholder="Posted by (initials)"
                value={postedBy}
                onChange={(e) => updatePostedBy(e.target.value)}
                style={{ width: 160 }}
              />
            </div>
            <button type="submit" className="primary encode-submit-btn" disabled={sending}>
              {sending ? "Posting…" : "Post News Update"}
            </button>
          </div>

          {status && (
            <div
              className={"notice " + (status.kind === "ok" ? "ok-notice" : "err-notice")}
              style={{ marginTop: 12, marginBottom: 0 }}
            >
              <strong>{status.kind === "ok" ? "Posted:" : "Failed:"}</strong> {status.msg}
            </div>
          )}
        </form>
      </div>

      <aside className="encode-col-rail" aria-label="Posted news updates">
        <div className="encode-card encode-rail-card">
          <div className="encode-rail-head">
            <div className="encode-step" style={{ marginBottom: 0 }}>
              Posted News Updates ({existingNews.length})
            </div>
          </div>

          {existingNews.length === 0 ? (
            <p className="encode-empty-state">
              No press updates posted yet. Add the first CLSU Collegian highlight on the left.
            </p>
          ) : (
            <div className="existing-list">
              {existingNews.map((n) => (
                <div className="existing-row" key={`${n.rowNumber}-${n.title}`}>
                  <strong>{n.title}</strong>
                  <span className="muted">({n.source})</span>
                  <span className={"status-chip " + (n.published ? "live" : "draft")}>
                    {n.published ? "Live" : "Draft"}
                  </span>
                  {n.rowNumber && (
                    <div className="existing-actions">
                      <button
                        type="button"
                        className="mini-btn"
                        disabled={busyRow === n.rowNumber}
                        onClick={() => handleAction("setNewsPublished", n.rowNumber!, !n.published)}
                      >
                        {n.published ? "Unpublish" : "Publish"}
                      </button>
                      <button
                        type="button"
                        className={
                          "mini-btn " +
                          (confirmRow === n.rowNumber ? "confirm-danger" : "danger")
                        }
                        disabled={busyRow === n.rowNumber}
                        onClick={() => {
                          if (confirmRow === n.rowNumber) {
                            setConfirmRow(null);
                            void handleAction("retractNews", n.rowNumber!);
                          } else {
                            setConfirmRow(n.rowNumber!);
                          }
                        }}
                      >
                        {confirmRow === n.rowNumber ? "Confirm retract?" : "Retract"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </section>
  );
}
