"use client";

import { useMemo, useState } from "react";
import type { ResultRow, School } from "@/lib/standings";
import type { CompetitionMeta, NewsItem } from "@/lib/sheets";
import EncodeForm from "./EncodeForm";
import NewsPostForm from "./NewsPostForm";

export default function EncodeWorkspace({
  schools,
  competitions,
  existingRows,
  existingNews,
  initialIncoming,
}: {
  schools: School[];
  competitions: CompetitionMeta[];
  existingRows: ResultRow[];
  existingNews: NewsItem[];
  initialIncoming: string | null;
}) {
  const [mode, setMode] = useState<"results" | "news">("results");

  const encodedCompCount = useMemo(() => {
    const encodedSet = new Set(
      existingRows.filter((r) => !r.derived).map((r) => r.competition.toUpperCase()),
    );
    return competitions.filter((c) => encodedSet.has(c.name.toUpperCase())).length;
  }, [competitions, existingRows]);

  return (
    <div className="encode-workspace">
      <div className="encode-mode-bar" role="tablist" aria-label="Encoder workspace mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "results"}
          className={"encode-mode-btn" + (mode === "results" ? " active" : "")}
          onClick={() => setMode("results")}
        >
          <span>Results Encoder</span>
          <span className="encode-mode-badge">
            {encodedCompCount}/{competitions.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === "news"}
          className={"encode-mode-btn" + (mode === "news" ? " active" : "")}
          onClick={() => setMode("news")}
        >
          <span>Press &amp; News</span>
          <span className="encode-mode-badge">{existingNews.length}</span>
        </button>
      </div>

      <div style={{ display: mode === "results" ? "block" : "none" }}>
        <EncodeForm
          schools={schools}
          competitions={competitions}
          existingRows={existingRows}
          initialIncoming={initialIncoming}
        />
      </div>

      <div style={{ display: mode === "news" ? "block" : "none" }}>
        <NewsPostForm existingNews={existingNews} />
      </div>
    </div>
  );
}
