"use client";

import { Fragment, useMemo, useState } from "react";
import type { CompetitionResult, Standing } from "@/lib/standings";
import { startSafeViewTransition } from "@/lib/webPlatform";
import SchoolBadge from "./SchoolBadge";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import { IconArrowRight, IconCheck, IconChevronDown } from "./Icons";

type SortKey = "points" | "gold" | "podiums";
const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];

const num = (n: number, cls = "") =>
  n === 0 ? <span className="zero">—</span> : <span className={cls}>{n}</span>;

function lowerPlaces(r: Standing) {
  const bits: string[] = [];
  if (r.medals[3]) bits.push(`${r.medals[3]}× 4th`);
  if (r.medals[4]) bits.push(`${r.medals[4]}× 5th`);
  if (r.participations) bits.push(`${r.participations} part.`);
  return bits.join(" · ");
}

export default function StandingsTable({
  rows,
  results = [],
  selectedSchool = null,
  pinnedSchool = null,
  onSelectSchool,
  compact = false,
  maxRows,
  onShowAll,
}: {
  rows: Standing[];
  results?: CompetitionResult[];
  selectedSchool?: string | null;
  pinnedSchool?: string | null;
  onSelectSchool?: (code: string) => void;
  compact?: boolean;
  maxRows?: number;
  onShowAll?: () => void;
}) {
  const [sortBy, setSortBy] = useState<SortKey>("points");
  const [expanded, setExpanded] = useState<string | null>(null);

  const awardsBySchool = useMemo(() => {
    const map = new Map<
      string,
      { competition: string; cluster: string; rank: number; entry: string; points: number }[]
    >();
    for (const c of results) {
      for (const p of c.places) {
        const list = map.get(p.school) ?? [];
        list.push({
          competition: c.competition,
          cluster: c.cluster,
          rank: p.rank,
          entry: p.entry,
          points: p.points,
        });
        map.set(p.school, list);
      }
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.rank - b.rank || a.competition.localeCompare(b.competition));
    }
    return map;
  }, [results]);

  const sortedRows = useMemo(() => {
    if (sortBy === "points" || compact) return rows;
    return [...rows].sort((a, b) => {
      if (sortBy === "gold") {
        for (let i = 0; i < 5; i++) {
          if (b.medals[i] !== a.medals[i]) return b.medals[i] - a.medals[i];
        }
        return b.points - a.points || a.school.localeCompare(b.school);
      }
      const pa = a.medals.reduce((s, v) => s + v, 0);
      const pb = b.medals.reduce((s, v) => s + v, 0);
      return pb - pa || b.points - a.points || a.school.localeCompare(b.school);
    });
  }, [rows, sortBy, compact]);

  const tiedAt = new Set(
    rows
      .filter((r) => r.points > 0)
      .map((r) => r.position)
      .filter((p, i, a) => a.indexOf(p) !== i),
  );
  const maxPoints = Math.max(1, ...rows.map((r) => r.points));

  const handleRowClick = (code: string) => {
    if (compact) return;
    setExpanded((prev) => (prev === code ? null : code));
  };

  const visibleRows =
    maxRows && sortedRows.length > maxRows
      ? sortedRows.slice(0, maxRows)
      : sortedRows;

  return (
    <div className="table-card">
      {!compact && (
        <div className="table-toolbar">
          <span className="table-hint">
            {sortBy === "points"
              ? "Official order · Total Points"
              : sortBy === "gold"
                ? "Sorted by 1st Places (Gold)"
                : "Sorted by Total Top-5 Podiums"}
          </span>
          <div className="sort-pills" role="group" aria-label="Sort medal table">
            <button
              type="button"
              className={"sort-pill" + (sortBy === "points" ? " active" : "")}
              onClick={() => startSafeViewTransition(() => setSortBy("points"))}
            >
              Points
            </button>
            <button
              type="button"
              className={"sort-pill" + (sortBy === "gold" ? " active" : "")}
              onClick={() => startSafeViewTransition(() => setSortBy("gold"))}
            >
              Gold
            </button>
            <button
              type="button"
              className={"sort-pill" + (sortBy === "podiums" ? " active" : "")}
              onClick={() => startSafeViewTransition(() => setSortBy("podiums"))}
            >
              Podiums
            </button>
          </div>
        </div>
      )}

      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">University</th>
            <th className="g">1st</th>
            <th className="s">2nd</th>
            <th className="b">3rd</th>
            <th className="hide-sm">4th</th>
            <th className="hide-sm">5th</th>
            <th className="hide-sm" title="6th to 13th place, 1 point each">
              Part.
            </th>
            <th>Pts</th>
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((r, idx) => {
            const isExpanded = !compact && expanded === r.school;
            const isSelected = selectedSchool === r.school;
            const isPinned = !compact && pinnedSchool === r.school;
            const schoolAwards = awardsBySchool.get(r.school) ?? [];
            const pct = r.points > 0 ? Math.max(4, Math.round((r.points / maxPoints) * 100)) : 0;

            return (
              <Fragment key={r.school}>
                <tr
                  style={
                    {
                      animationDelay: `${Math.min(idx * 28, 340)}ms`,
                      ...(!compact
                        ? { viewTransitionName: `suc-row-${r.school.toLowerCase()}` }
                        : {}),
                    } as React.CSSProperties
                  }
                  className={
                    "rise-row" +
                    (!compact ? " clickable" : "") +
                    (isSelected || isExpanded ? " selected" : isPinned ? " pinned-row" : "")
                  }
                  onClick={() => handleRowClick(r.school)}
                  title={!compact ? `Tap to inspect ${r.school} awards` : undefined}
                >
                  <td className={"pos" + (r.position <= 3 && r.points > 0 ? " top" : "")}>
                    {r.points > 0
                      ? `${tiedAt.has(r.position) ? "T" : ""}${r.position}`
                      : "—"}
                  </td>
                  <td>
                    <div className="school-cell">
                      <SchoolBadge
                        code={r.school}
                        name={r.name}
                        logoUrl={r.logoUrl}
                        size={compact ? 30 : 32}
                        variant={compact ? "3d" : "flat"}
                      />
                      <div className="school-info">
                        <span className="code-row">
                          <span className="code">{r.school}</span>
                          {isPinned && <span className="pin-tag">Following</span>}
                          {!compact && (
                            <span className={"chev" + (isExpanded ? " open" : "")}>
                              <IconChevronDown size={13} />
                            </span>
                          )}
                        </span>
                        <span className="full">{r.name}</span>
                        {lowerPlaces(r) && <span className="lower">{lowerPlaces(r)}</span>}
                        {pct > 0 && !compact && (
                          <div className="race-bar" aria-hidden="true">
                            <div
                              className={"race-bar-fill" + (r.position === 1 ? " lead" : "")}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        )}
                      </div>
                      <span className="row-mascot-wrap">
                        <MascotSprite
                          code={r.school}
                          size={compact ? 28 : 32}
                          mode="idle"
                          showFx={false}
                        />
                      </span>
                    </div>
                  </td>
                  <td>{num(r.medals[0], "g")}</td>
                  <td>{num(r.medals[1], "s")}</td>
                  <td>{num(r.medals[2], "b")}</td>
                  <td className="hide-sm">{num(r.medals[3])}</td>
                  <td className="hide-sm">{num(r.medals[4])}</td>
                  <td className="hide-sm">{num(r.participations)}</td>
                  <td className="pts">{r.points}</td>
                </tr>

                {isExpanded && (() => {
                  const drawerBox = (
                    <div className="drawer-box">
                      <div className="drawer-head">
                        <div className="drawer-mascot-cluster">
                          <MascotSprite
                            code={r.school}
                            size={46}
                            mode="idle"
                          />
                          <div>
                            <strong>
                              {r.name}
                              {MASCOT_MONIKER[r.school] ? ` · ${MASCOT_MONIKER[r.school]}` : ""}
                            </strong>
                            <span className="drawer-sub">
                              {schoolAwards.length} top-5{" "}
                              {schoolAwards.length === 1 ? "award" : "awards"}
                              {r.participations > 0
                                ? ` · ${r.participations} participation pt${r.participations === 1 ? "" : "s"}`
                                : ""}
                            </span>
                          </div>
                        </div>
                        {onSelectSchool && schoolAwards.length > 0 && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectSchool(r.school);
                            }}
                          >
                            {isSelected ? (
                              <>
                                <IconCheck size={13} />
                                <span>Showing in feed</span>
                              </>
                            ) : (
                              <>
                                <span>Filter results feed</span>
                                <IconArrowRight size={13} />
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {schoolAwards.length === 0 ? (
                        <div className="drawer-empty">
                          No published top-5 awards recorded for {r.school} yet.
                        </div>
                      ) : (
                        <div className="drawer-list">
                          {schoolAwards.map((a, ai) => (
                            <div className="drawer-item" key={`${a.competition}-${a.rank}-${ai}`}>
                              <span className={"r m" + a.rank}>
                                {ORDINAL[a.rank] ?? a.rank}
                              </span>
                              <span className="drawer-event">
                                <strong>{a.competition}</strong>
                                {a.entry && <span className="e"> · {a.entry}</span>}
                              </span>
                              <span className="drawer-cluster">{a.cluster}</span>
                              <span className="p">+{a.points} pts</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                  return (
                    <tr className="drawer-row">
                      <td colSpan={9} className="drawer-cell-lg">
                        {drawerBox}
                      </td>
                      <td colSpan={6} className="drawer-cell-sm">
                        {drawerBox}
                      </td>
                    </tr>
                  );
                })()}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {maxRows && sortedRows.length > maxRows && onShowAll && (
        <button type="button" className="table-show-all-btn" onClick={onShowAll}>
          <span>View all {rows.length} universities &amp; Race Replay</span>
          <IconArrowRight size={14} />
        </button>
      )}
    </div>
  );
}
