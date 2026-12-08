"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTally, asOf, ago, ageMs } from "@/lib/useTally";
import { buildClusterLeaders } from "@/lib/standings";
import BrandLogo from "@/components/BrandLogo";
import FestivalLogo from "@/components/FestivalLogo";
import SchoolBadge from "@/components/SchoolBadge";
import StandingsTable from "@/components/StandingsTable";
import CompetitionCard from "@/components/CompetitionCard";
import NewsCard, { COLLEGIAN_FB_URL } from "@/components/NewsCard";
import PrintableTally from "@/components/PrintableTally";
import {
  IconArrowRight,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconExternal,
  IconHome,
  IconList,
  IconMapPin,
  IconMoon,
  IconNews,
  IconPrinter,
  IconRefresh,
  IconSearch,
  IconShare,
  IconSun,
  IconTrophy,
  IconTv,
  IconX,
} from "@/components/Icons";

const ProgramAndMap = dynamic(() => import("@/components/ProgramAndMap"), {
  loading: () => <div className="skel skel-table" aria-busy="true" aria-label="Loading program and venue map" />,
});

const EVENT_DATES = "6–10 December 2026 · NEUST, Cabanatuan City";
const FESTIVAL_THEME =
  "Sining at Kultura ng Gitnang Luzon — Pamana at Pagkakakilanlan Tungo sa Pandaigdigang Inspirasyon";
type ViewTab = "overview" | "standings" | "results" | "schedule" | "news" | "categories";

const VALID_TABS: ViewTab[] = ["overview", "standings", "results", "schedule", "news", "categories"];

function getFestivalStatusLabel(): string | null {
  try {
    const manilaNow = new Date(
      new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }),
    );
    const start = new Date(2026, 11, 6); // Dec 6, 2026
    const end = new Date(2026, 11, 10); // Dec 10, 2026
    const today = new Date(manilaNow.getFullYear(), manilaNow.getMonth(), manilaNow.getDate());
    const diffDays = Math.round((today.getTime() - start.getTime()) / 86_400_000);
    if (diffDays < 0) {
      const away = Math.abs(diffDays);
      return away === 1 ? "Starts tomorrow" : `Starts in ${away} days`;
    }
    if (today.getTime() <= end.getTime()) {
      return `Day ${diffDays + 1} of 5 · Live at NEUST`;
    }
    return "Festival Complete · Unofficial Final";
  } catch {
    return null;
  }
}

export default function Home() {
  const { data, error, paused, offline, resume, retry } = useTally(30_000);
  const navRef = useRef<HTMLElement | null>(null);
  const [tab, setTabState] = useState<ViewTab>("overview");
  const [cluster, setCluster] = useState<string>("All");
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);
  const [pinnedSchool, setPinnedSchool] = useState<string>("CLSU");
  const [query, setQuery] = useState<string>("");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [festivalStatus, setFestivalStatus] = useState<string | null>(null);
  const [showScoring, setShowScoring] = useState<boolean>(false);
  const [tickerIdx, setTickerIdx] = useState<number>(0);
  const [tickerPaused, setTickerPaused] = useState<boolean>(false);

  const setTab = (next: ViewTab, scroll = false) => {
    setTabState(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (next === "overview") url.searchParams.delete("tab");
      else url.searchParams.set("tab", next);
      window.history.replaceState({}, "", url.toString());
      if (scroll && navRef.current) {
        navRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  useEffect(() => {
    const saved = window.localStorage.getItem("caasuc-theme");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
      document.documentElement.setAttribute("data-theme", saved);
    }
    const savedPin = window.localStorage.getItem("caasuc-pinned-school");
    if (savedPin !== null) setPinnedSchool(savedPin);
    const paramTab = new URLSearchParams(window.location.search).get("tab") as ViewTab | null;
    if (paramTab && VALID_TABS.includes(paramTab)) {
      setTabState(paramTab);
    }
    setFestivalStatus(getFestivalStatusLabel());
  }, []);

  const handleCopySummary = async () => {
    const shareUrl = window.location.origin;
    const pinnedRow = pinnedSchool
      ? standings.find((s) => s.school === pinnedSchool) ?? null
      : null;
    const top3 = standings
      .filter((s) => s.points > 0)
      .slice(0, 3)
      .map((s) => `#${s.position} ${s.school} (${s.points} pts · ${s.medals[0]}G/${s.medals[1]}S/${s.medals[2]}B)`)
      .join("\n");
    const lines = [
      `CAASUC 3 RCAF 2026 — Live Medal Tally (${results.length}/${totalComps} events)`,
      pinnedRow
        ? `${pinnedRow.school}: ${pinnedRow.points > 0 ? `#${pinnedRow.position}` : "—"} · ${pinnedRow.points} pts (${pinnedRow.medals[0]}G · ${pinnedRow.medals[1]}S · ${pinnedRow.medals[2]}B)`
        : null,
      top3 ? `Top 3:\n${top3}` : "Awaiting first published results.",
      `Live board: ${shareUrl}`,
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join("\n\n"));
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      // Clipboard blocked
    }
  };

  const handlePinSchool = (code: string) => {
    setPinnedSchool(code);
    window.localStorage.setItem("caasuc-pinned-school", code);
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    window.localStorage.setItem("caasuc-theme", next);
  };

  const handleShare = async () => {
    const shareUrl = window.location.origin;
    const shareTitle = `${data?.eventName ?? "CAASUC 3 RCAF 2026"} — Live Medal Tally`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: "Follow the live medal tally for CAASUC 3 RCAF 2026 at NEUST Cabanatuan City.",
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unavailable — fall through to clipboard copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Clipboard blocked
    }
  };

  const selectSchoolInFeed = (code: string) => {
    setSelectedSchool((prev) => (prev === code ? null : code));
    setTab("results", true);
  };

  const openClusterInResults = (name: string) => {
    setCluster(name);
    setTab("results", true);
  };

  const jumpToEvent = (eventName: string) => {
    setCluster("All");
    setSelectedSchool(null);
    setQuery(eventName);
    setTab("results", true);
  };

  const age = ageMs(data?.updatedAt);
  const stale = data !== null && (error !== null || (age !== null && age > 150_000));
  const results = data?.results ?? [];
  const standings = data?.standings ?? [];
  const competitions = data?.competitions ?? [];
  const news = data?.news ?? [];
  const totalComps = data?.totalCompetitions ?? (competitions.length || 30);
  const progressPct =
    totalComps > 0 ? Math.min(100, Math.round((results.length / totalComps) * 100)) : 0;

  const publishedSet = useMemo(
    () => new Set(results.map((r) => r.competition.toUpperCase())),
    [results],
  );

  const clusters = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of results) counts.set(r.cluster, (counts.get(r.cluster) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [results]);

  const clusterLeaders = useMemo(() => buildClusterLeaders(results), [results]);

  const latest = useMemo(
    () =>
      [...results]
        .filter((r) => r.announcedAt)
        .sort((a, b) => (b.announcedAt ?? "").localeCompare(a.announcedAt ?? ""))
        .slice(0, 3),
    [results],
  );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return results.filter((c) => {
      if (cluster !== "All" && c.cluster !== cluster) return false;
      if (selectedSchool && !c.places.some((p) => p.school === selectedSchool)) return false;
      if (!q) return true;
      return (
        c.competition.toLowerCase().includes(q) ||
        c.cluster.toLowerCase().includes(q) ||
        c.places.some(
          (p) =>
            p.school.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.entry.toLowerCase().includes(q),
        )
      );
    });
  }, [results, cluster, selectedSchool, query]);

  const podium = standings.filter((s) => s.points > 0).slice(0, 3);
  const steppedPodium =
    podium.length === 3
      ? [
        { s: podium[1], slot: 2 },
        { s: podium[0], slot: 1 },
        { s: podium[2], slot: 3 },
      ]
      : podium.map((s, i) => ({ s, slot: i + 1 }));

  const leader = podium[0] ?? null;
  const runnerUp = podium[1] ?? null;
  const leadMargin =
    leader && runnerUp
      ? leader.points === runnerUp.points
        ? "Tied at 1st"
        : `+${leader.points - runnerUp.points} pts ahead`
      : leader
        ? `${leader.points} pts`
        : "Awaiting first event";

  const totalMedals = useMemo(() => {
    let g = 0,
      s = 0,
      b = 0;
    for (const row of standings) {
      g += row.medals[0];
      s += row.medals[1];
      b += row.medals[2];
    }
    return { g, s, b, total: g + s + b };
  }, [standings]);

  const spotlightStanding = selectedSchool
    ? standings.find((s) => s.school === selectedSchool) ?? null
    : null;

  const tickerItems = useMemo(() => {
    const items: {
      id: string;
      badge: string;
      tone: "news" | "live" | "info";
      lead: string;
      text: string;
      actionLabel: string;
      onAction: () => void;
    }[] = [];

    for (const n of news.slice(0, 4)) {
      items.push({
        id: `news-${n.rowNumber ?? n.title}`,
        badge: "News",
        tone: "news",
        lead: `${n.source}:`,
        text: n.title,
        actionLabel: "Read",
        onAction: () => setTab("news", true),
      });
    }

    for (const c of latest.slice(0, 3)) {
      items.push({
        id: `res-${c.competition}`,
        badge: "Latest Result",
        tone: "live",
        lead: `${c.competition}:`,
        text: c.places
          .slice(0, 3)
          .map((p) => `${p.rank}. ${p.school}`)
          .join(" · "),
        actionLabel: "Results",
        onAction: () => jumpToEvent(c.competition),
      });
    }

    if (leader) {
      items.push({
        id: "leader",
        badge: "Standings",
        tone: "live",
        lead: `${leader.school} leads`,
        text: `${leader.points} pts (${leader.medals[0]}G · ${leader.medals[1]}S · ${leader.medals[2]}B) · ${leadMargin}`,
        actionLabel: "Medal Table",
        onAction: () => setTab("standings", true),
      });
    }

    items.push({
      id: "program",
      badge: "Program",
      tone: "info",
      lead: "CAASUC 3 RCAF 2026",
      text: "Dec 6–10 at NEUST Cabanatuan City · Awarding: Dec 9, 8:00 PM (Closed Gym)",
      actionLabel: "Program & Map",
      onAction: () => setTab("schedule", true),
    });

    items.push({
      id: "press",
      badge: "Press",
      tone: "news",
      lead: "The CLSU Collegian:",
      text: "Follow live delegation coverage, photos & stories on Facebook",
      actionLabel: "News",
      onAction: () => setTab("news", true),
    });

    items.push({
      id: "map",
      badge: "Venue Map",
      tone: "info",
      lead: "NEUST Sumacab Campus:",
      text: "View official Venues (A–I) & Delegation Billeting Areas (1–11)",
      actionLabel: "Open Map",
      onAction: () => setTab("schedule", true),
    });

    return items;
  }, [news, latest, leader, leadMargin]);

  useEffect(() => {
    if (tickerPaused || tickerItems.length <= 1) return;
    const t = setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % tickerItems.length);
    }, 5000);
    return () => clearInterval(t);
  }, [tickerPaused, tickerItems.length]);

  const activeTicker = tickerItems[tickerIdx % tickerItems.length] ?? tickerItems[0];

  return (
    <>
      <div className="screen-only">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

      {/* Rotating Top Live Update & News Bar */}
      {activeTicker && (
        <div
          className="top-ticker"
          role="region"
          aria-label="Live festival updates"
          aria-live="polite"
          onMouseEnter={() => setTickerPaused(true)}
          onMouseLeave={() => setTickerPaused(false)}
        >
          <div className="top-ticker-inner" key={activeTicker.id}>
            <span className={"ticker-pill " + activeTicker.tone}>{activeTicker.badge}</span>
            <span className="ticker-text ticker-anim">
              <strong>{activeTicker.lead}</strong> {activeTicker.text}
            </span>
            <button type="button" className="ticker-action" onClick={activeTicker.onAction}>
              <span>{activeTicker.actionLabel}</span>
              <IconArrowRight size={13} />
            </button>
            {tickerItems.length > 1 && (
              <>
                <span className="ticker-count" aria-hidden="true">
                  {(tickerIdx % tickerItems.length) + 1}/{tickerItems.length}
                </span>
                <button
                  type="button"
                  className="ticker-next"
                  onClick={() => setTickerIdx((prev) => (prev + 1) % tickerItems.length)}
                  aria-label="Next update"
                  title="Next update"
                >
                  <IconChevronRight size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="wrap">
        <header className="masthead">
          <div className="masthead-top">
            <div className="brand-lockup">
              <div className="dual-brand-marks">
                <FestivalLogo height={58} />
                <span className="brand-divider" aria-hidden="true" />
                <BrandLogo size={42} />
              </div>
              <div>
                <div className="eyebrow">Regional Culture and the Arts Festival</div>
                <h1>{data?.eventName ?? "CAASUC 3 RCAF 2026"}</h1>
              </div>
            </div>
            <div className="header-actions">
              <button type="button" className="icon-btn" onClick={handleShare}>
                {copied ? <IconCheck size={14} /> : <IconShare size={14} />}
                <span>{copied ? "Link copied" : "Share tally"}</span>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={toggleTheme}
                aria-label="Toggle light or dark theme"
              >
                {theme === "dark" ? <IconSun size={14} /> : <IconMoon size={14} />}
                <span>{theme === "dark" ? "Light" : "Dark"}</span>
              </button>
              <a className="icon-btn" href="/display">
                <IconTv size={14} />
                <span>Projector</span>
              </a>
            </div>
          </div>

          <p className="dates">
            {EVENT_DATES}
            {festivalStatus && <span className="pill" style={{ marginLeft: 10 }}>{festivalStatus}</span>}
          </p>

          <div className="meta">
            <span className={"badge" + (stale ? " stale" : error ? " err" : "")}>
              <span className="dot" />
              {error && !data ? "Offline" : stale ? "Stale" : "Live"}
            </span>
            <span title={asOf(data?.updatedAt)}>Updated {ago(data?.updatedAt)}</span>
            <button
              type="button"
              className="refresh-btn"
              onClick={retry}
              aria-label="Refresh live tally"
              title="Refresh live tally"
            >
              <IconRefresh size={13} />
              <span>Refresh</span>
            </button>
            {data && <span>{standings.length} SUCs competing</span>}
            {standings.length > 0 && (
              <label className="pin-control" htmlFor="follow-school">
                <span>Follow:</span>
                <select
                  id="follow-school"
                  name="followSchool"
                  className="pin-select"
                  value={pinnedSchool}
                  onChange={(e) => handlePinSchool(e.target.value)}
                  aria-label="Follow and highlight a university"
                >
                  <option value="">All SUCs</option>
                  {standings.map((s) => (
                    <option key={s.school} value={s.school}>
                      {s.school}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowScoring((v) => !v)}
            >
              {showScoring ? "Hide scoring guide" : "How points work"}
            </button>
          </div>

          {showScoring && (
            <div className="scoring-panel rise-card">
              <div className="scoring-grid">
                <div>
                  <div className="kpi-label">Standard Events (Manual Item 15)</div>
                  <div className="scoring-chips">
                    <span><strong className="g">1st</strong> 10 pts</span>
                    <span><strong className="s">2nd</strong> 8 pts</span>
                    <span><strong className="b">3rd</strong> 6 pts</span>
                    <span><strong>4th</strong> 4 pts</span>
                    <span><strong>5th</strong> 2 pts</span>
                    <span><strong>6th–12th</strong> 1 pt each</span>
                  </div>
                </div>
                <div>
                  <div className="kpi-label">Talent Competition Exception</div>
                  <div className="scoring-chips">
                    <span><strong className="g">1st</strong> 5 pts</span>
                    <span><strong className="s">2nd</strong> 4 pts</span>
                    <span><strong className="b">3rd</strong> 3 pts</span>
                    <span><strong>4th</strong> 2 pts</span>
                    <span><strong>5th</strong> 1 pt</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </header>

        {/* Broadcast KPI Strip */}
        {data && (
          <div id="main-content" className="kpi-strip rise-card">
            <div className="kpi-card">
              <span className="kpi-label">Events Published</span>
              <div className="kpi-val">
                {results.length}
                <span className="kpi-dim"> / {totalComps}</span>
              </div>
              <div className="festival-progress" aria-label={`${progressPct}% completed`}>
                <div className="festival-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            <div className="kpi-card kpi-card-wide">
              <span className="kpi-label">Overall Leader</span>
              {leader ? (
                <div className="kpi-leader">
                  <SchoolBadge
                    code={leader.school}
                    name={leader.name}
                    logoUrl={leader.logoUrl}
                    size={30}
                  />
                  <div>
                    <div className="kpi-val-sm">{leader.school}</div>
                    <div className="kpi-sub">{leadMargin}</div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="kpi-val-sm">—</div>
                  <div className="kpi-sub">Awaiting first results</div>
                </>
              )}
            </div>

            <div className="kpi-card">
              <span className="kpi-label">Top-3 Medals Awarded</span>
              <div className="kpi-val">{totalMedals.total}</div>
              <div className="kpi-sub">
                <span className="g">{totalMedals.g}G</span> ·{" "}
                <span className="s">{totalMedals.s}S</span> ·{" "}
                <span className="b">{totalMedals.b}B</span>
              </div>
            </div>
          </div>
        )}

        {/* Sticky Segmented Navigation */}
        {data && (
          <nav className="seg-nav" ref={navRef} aria-label="Scoreboard sections">
            {(
              [
                ["overview", "Overview"],
                ["standings", "Medal Table"],
                ["results", `Results (${results.length})`],
                ["schedule", "Program & Map"],
                ["news", news.length > 0 ? `News (${news.length})` : "News"],
                ["categories", "Categories"],
              ] as [ViewTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={"seg-btn" + (tab === id ? " active" : "")}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}

        <div className="notice">
          <strong>Unofficial — for information only.</strong> Official rankings are
          governed by the signed tabulation sheets of the CAASUC 3 Board of Judges.
        </div>

        {!data && !error && (
          <div aria-busy="true" aria-label="Loading live medal tally">
            <div className="skel-kpi-grid">
              <div className="skel skel-kpi" />
              <div className="skel skel-kpi" />
              <div className="skel skel-kpi" />
            </div>
            <div className="skel skel-nav" />
            <div className="skel skel-table" />
          </div>
        )}
        {(offline || (error && data)) && (
          <div
            className="notice warn-notice"
            role="status"
            aria-live="polite"
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}
          >
            <span>
              <strong>{offline ? "You are offline." : "Reconnecting to live tally."}</strong>{" "}
              Showing the last saved standings ({ago(data?.updatedAt)}).
            </span>
            <button type="button" className="icon-btn" onClick={retry}>
              <IconRefresh size={13} />
              <span>Retry now</span>
            </button>
          </div>
        )}

        {!data && error && (
          <div className="standby" style={{ marginBottom: 20 }}>
            <h3>{offline ? "No internet connection" : "Could not reach the live tally"}</h3>
            <p>
              {offline
                ? "Reconnect to venue Wi-Fi or mobile data and tap retry to load the latest standings."
                : "The tally server is temporarily busy. Retrying automatically, or tap below."}
            </p>
            <div className="standby-actions">
              <button type="button" className="primary" onClick={retry}>
                <IconRefresh size={14} />
                <span>Retry now</span>
              </button>
            </div>
          </div>
        )}

        {data && (
          <>
            {/* Stepped Championship Podium */}
            {(tab === "overview" || tab === "standings") && steppedPodium.length > 0 && (
              <div className={"podium stepped" + (steppedPodium.length === 3 ? " three" : "")}>
                {steppedPodium.map(({ s, slot }) => (
                  <div
                    className={`pod p${slot} rise-card`}
                    style={{ animationDelay: `${slot * 70}ms` }}
                    key={s.school}
                    onClick={() => selectSchoolInFeed(s.school)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectSchoolInFeed(s.school);
                      }
                    }}
                  >
                    <div className="rank">
                      {podium.filter((x) => x.position === s.position).length > 1
                        ? `Tied ${s.position}${s.position === 1 ? "st" : s.position === 2 ? "nd" : "rd"}`
                        : s.position === 1
                          ? "Leading"
                          : `${s.position}${s.position === 2 ? "nd" : "rd"} Place`}
                    </div>
                    <div className="pod-logo">
                      <SchoolBadge
                        code={s.school}
                        name={s.name}
                        logoUrl={s.logoUrl}
                        size={slot === 1 ? 52 : 42}
                        variant={theme === "dark" ? "3d" : "flat"}
                      />
                    </div>
                    <div className="school">{s.school}</div>
                    <div className="score">
                      {s.points}
                      <span>pts</span>
                    </div>
                    <div className="mini">
                      <span className="g">{s.medals[0]}G</span> ·{" "}
                      <span className="s">{s.medals[1]}S</span> ·{" "}
                      <span className="b">{s.medals[2]}B</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Overview: Just Announced */}
            {tab === "overview" && latest.length > 0 && (
              <>
                <div className="section-head">
                  <h2>Just announced</h2>
                  <button type="button" className="link-btn" onClick={() => setTab("results")}>
                    View all {results.length} events →
                  </button>
                </div>
                <p className="sub">Most recently published competition winners.</p>
                {latest.map((c) => (
                  <CompetitionCard
                    key={c.competition}
                    result={c}
                    showCluster
                    highlightSchool={selectedSchool ?? (pinnedSchool || null)}
                  />
                ))}
              </>
            )}

            {/* Medal Table */}
            {(tab === "overview" || tab === "standings") && (
              <>
                <div className="section-head">
                  <h2>Overall standings</h2>
                  <div className="header-actions">
                    <button type="button" className="icon-btn" onClick={handleCopySummary}>
                      {copiedSummary ? <IconCheck size={14} /> : <IconCopy size={14} />}
                      <span>
                        {copiedSummary
                          ? "Summary copied"
                          : pinnedSchool
                            ? `Copy ${pinnedSchool} update`
                            : "Copy summary"}
                      </span>
                    </button>
                    <button type="button" className="icon-btn" onClick={() => window.print()}>
                      <IconPrinter size={14} />
                      <span>Print / PDF</span>
                    </button>
                  </div>
                </div>
                <p className="sub">
                  All {standings.length} competing Region III SUCs. Tap any university row to
                  expand its awards and titles won.
                </p>
                <StandingsTable
                  rows={standings}
                  results={results}
                  selectedSchool={selectedSchool}
                  pinnedSchool={pinnedSchool || null}
                  onSelectSchool={selectSchoolInFeed}
                />
              </>
            )}

            {/* Complete 5-Day Program & NEUST Venue Map Tab */}
            {tab === "schedule" && (
              <ProgramAndMap
                competitions={competitions}
                publishedSet={publishedSet}
                pinnedSchool={pinnedSchool || null}
                onJumpToEvent={jumpToEvent}
              />
            )}

            {/* Category Leaders */}
            {(tab === "overview" || tab === "categories") && (
              <>
                <div className="section-head">
                  <h2>Category Leaders</h2>
                </div>
                <p className="sub">
                  Leading university per art cluster based on published top-5 results.
                </p>
                {clusterLeaders.length === 0 ? (
                  <div className="standby">
                    <h3>No category leaders yet</h3>
                    <p>
                      Cluster standings (Dance, Music, Literary, Visual, Dramatic, Special)
                      will populate as soon as the first events are published.
                    </p>
                  </div>
                ) : (
                  <div className="cluster-grid">
                    {clusterLeaders.map((cl) => (
                      <button
                        type="button"
                        key={cl.cluster}
                        className="cluster-card rise-card"
                        data-cluster={cl.cluster}
                        onClick={() => openClusterInResults(cl.cluster)}
                      >
                        <div className="cluster-top">
                          <span className="cluster-name">{cl.cluster}</span>
                          <span className="cluster-count">
                            {cl.eventsPublished} {cl.eventsPublished === 1 ? "event" : "events"}
                          </span>
                        </div>
                        {cl.leader && (
                          <div className="cluster-leader">
                            <SchoolBadge
                              code={cl.leader.school}
                              name={cl.leader.name}
                              logoUrl={cl.leader.logoUrl}
                              size={30}
                            />
                            <div className="cluster-leader-info">
                              <strong>{cl.leader.school}</strong>
                              <span>{cl.leader.points} pts in cluster</span>
                            </div>
                            <span className="cluster-arrow">→</span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Results Feed (full searchable list on Results tab; standby card on Overview if 0 events) */}
            {(tab === "results" || (tab === "overview" && results.length === 0)) && (
              <>
                <div className="section-head">
                  <h2>Results by competition</h2>
                </div>
                <p className="sub">
                  Announced top five placements, titles won, and points per event.
                </p>

                {spotlightStanding && (
                  <div className="spotlight">
                    <span>
                      Showing placements for <strong>{spotlightStanding.school}</strong> (
                      {spotlightStanding.name}) — <strong>{spotlightStanding.points} pts</strong>{" "}
                      · {spotlightStanding.medals[0]}G · {spotlightStanding.medals[1]}S ·{" "}
                      {spotlightStanding.medals[2]}B
                    </span>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setSelectedSchool(null)}
                    >
                      Clear filter ✕
                    </button>
                  </div>
                )}

                {results.length > 0 && (
                  <div className="toolbar">
                    <div className="search-wrap">
                      <IconSearch size={15} className="ui-ico search-icon" />
                      <input
                        id="results-search"
                        name="resultsSearch"
                        type="text"
                        className="search-input has-icon"
                        placeholder="Search competition, university (e.g. CLSU), or title won…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        aria-label="Search competition results"
                      />
                      {query && (
                        <button
                          type="button"
                          className="search-clear"
                          onClick={() => setQuery("")}
                          aria-label="Clear search"
                        >
                          <IconX size={13} />
                        </button>
                      )}
                    </div>
                    <div className="chips">
                      <button
                        type="button"
                        className="chip"
                        aria-pressed={cluster === "All"}
                        onClick={() => setCluster("All")}
                      >
                        All<span className="n">{results.length}</span>
                      </button>
                      {clusters.map(([name, n]) => (
                        <button
                          type="button"
                          key={name}
                          className="chip"
                          aria-pressed={cluster === name}
                          onClick={() => setCluster(name)}
                        >
                          {name}
                          <span className="n">{n}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {results.length === 0 ? (
                  <div className="standby">
                    <h3>Awaiting First Published Results</h3>
                    <p>
                      Competitions are underway across NEUST Cabanatuan City. As soon as the
                      tabulation committee publishes an event, its winners, titles, and
                      points will appear here automatically.
                    </p>
                    <div className="standby-actions">
                      <button
                        type="button"
                        className="primary"
                        onClick={() => setTab("schedule", true)}
                      >
                        View 30-event schedule →
                      </button>
                      <button type="button" className="icon-btn" onClick={handleShare}>
                        {copied ? "Link copied ✓" : "Share live board"}
                      </button>
                    </div>
                  </div>
                ) : shown.length === 0 ? (
                  <div className="standby">
                    <h3>No matching results</h3>
                    <p>
                      Try clearing your search or university filter to view all published
                      competitions.
                    </p>
                  </div>
                ) : (
                  shown.map((c) => (
                    <CompetitionCard
                      key={c.competition}
                      result={c}
                      showCluster={cluster === "All"}
                      highlightSchool={selectedSchool ?? (pinnedSchool || null)}
                    />
                  ))
                )}
              </>
            )}

            {/* News & CLSU Collegian Press Coverage */}
            {(tab === "overview" || tab === "news") && (
              <section aria-label="Festival news and press coverage">
                <div className="section-head">
                  <h2>Festival News &amp; Press</h2>
                  {tab === "overview" && news.length > 2 && (
                    <button type="button" className="link-btn" onClick={() => setTab("news")}>
                      View all {news.length} updates →
                    </button>
                  )}
                </div>
                <p className="sub">
                  Official delegation coverage and competition stories curated from{" "}
                  <strong>The CLSU Collegian</strong>.
                </p>

                <div className="press-banner rise-card">
                  <div className="press-banner-info">
                    <span className="pill">Official Delegation Press</span>
                    <h3>The CLSU Collegian</h3>
                    <p>
                      Follow live photos, feature articles, and on-ground reports from the CLSU
                      delegation at NEUST Cabanatuan City.
                    </p>
                  </div>
                  <a
                    href={COLLEGIAN_FB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="primary-link"
                  >
                    <span>Follow on Facebook</span>
                    <IconExternal size={14} />
                  </a>
                </div>

                {news.length > 0 ? (
                  <div className="news-list">
                    {(tab === "overview" ? news.slice(0, 3) : news).map((item, idx) => (
                      <NewsCard key={`${item.rowNumber ?? idx}-${item.title}`} item={item} />
                    ))}
                  </div>
                ) : (
                  tab === "news" && (
                    <div className="standby" style={{ marginTop: 10 }}>
                      <h3>Monitoring The CLSU Collegian</h3>
                      <p>
                        No featured articles posted on the board yet. Visit{" "}
                        <a href={COLLEGIAN_FB_URL} target="_blank" rel="noopener noreferrer">
                          @CLSUCollegianOfficial on Facebook
                        </a>{" "}
                        for live press dispatches, photos, and delegation stories.
                      </p>
                    </div>
                  )
                )}
              </section>
            )}

            {/* Festival Info & Action CTAs */}
            <section className="cta-grid" aria-label="Festival actions and portals">
              <div className="cta-card">
                <div className="kpi-label">Delegations &amp; Spectators</div>
                <h3>Share &amp; Follow Live</h3>
                <p>
                  Awarding Ceremony is on <strong>9 December, 8:00 PM at NEUST Closed Gym</strong>.
                  Share this board with your delegation or open the hall projector view.
                </p>
                <div className="cta-actions">
                  <button type="button" className="primary" onClick={handleShare}>
                    {copied ? <IconCheck size={14} /> : <IconShare size={14} />}
                    <span>{copied ? "Link copied" : "Share live tally"}</span>
                  </button>
                  <a className="icon-btn" href="/display">
                    <IconTv size={14} />
                    <span>Projector display</span>
                  </a>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setTab("schedule", true)}
                  >
                    <span>Program &amp; Venue Map</span>
                  </button>
                </div>
              </div>

              <div className="cta-card">
                <div className="kpi-label">Campus &amp; Press Coverage</div>
                <h3>Venue Map &amp; Live Stories</h3>
                <p>
                  Find your university&apos;s billeting building and competition venues (A–I) at
                  NEUST Sumacab Campus, or follow on-ground stories from The CLSU Collegian.
                </p>
                <div className="cta-actions">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setTab("schedule", true)}
                  >
                    <span>NEUST Venue Map</span>
                    <IconArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setTab("news", true)}
                  >
                    <span>Festival News</span>
                  </button>
                  <a
                    className="icon-btn"
                    href={COLLEGIAN_FB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>CLSU Collegian</span>
                    <IconExternal size={13} />
                  </a>
                </div>
              </div>
            </section>
          </>
        )}

        <footer>
          <div className="footer-brand-band">
            <div className="footer-org">
              <div className="footer-seals">
                <SchoolBadge code="CLSU" name="Central Luzon State University" size={38} />
                <BrandLogo size={38} />
              </div>
              <div>
                <div className="footer-org-title">
                  Central Luzon State University · Cultural Affairs Office
                </div>
                <div className="footer-org-sub">
                  Science City of Muñoz, Nueva Ecija · Official CLSU Delegation Live Tally
                </div>
              </div>
            </div>

            <div className="footer-cta-links">
              <a
                href="https://cao.clsu.edu.ph"
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn"
              >
                <span>CLSU CAO Portal</span>
                <IconExternal size={13} />
              </a>
              <a
                href="https://clsu.edu.ph"
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn"
              >
                <span>CLSU Website</span>
                <IconExternal size={13} />
              </a>
              <a
                href="https://www.facebook.com/CLSUofficial"
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn"
              >
                <span>CLSU Facebook</span>
                <IconExternal size={13} />
              </a>
              <a
                href={COLLEGIAN_FB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="icon-btn"
              >
                <span>CLSU Collegian</span>
                <IconExternal size={13} />
              </a>
            </div>
          </div>

          <div className="theme-quote">&ldquo;{FESTIVAL_THEME}&rdquo;</div>
          <div>
            Points per the CAASUC 3 Manual of Operation: 1st = 10, 2nd = 8, 3rd = 6,
            4th = 4, 5th = 2, and 1 point for 6th–12th place. Talent Competition uses
            5, 4, 3, 2, 1. Inquiries: <a href="mailto:clsu.cao@clsu.edu.ph">clsu.cao@clsu.edu.ph</a>.
          </div>
          <div className="footer-links">
            <a href="/display">Projector view</a>
            <span>·</span>
            <button type="button" className="link-btn" onClick={() => setTab("schedule")}>
              Program &amp; Venue Map
            </button>
            <span>·</span>
            <button type="button" className="link-btn" onClick={() => setTab("news")}>
              News &amp; Press
            </button>
          </div>
        </footer>

        {paused && (
          <div className="paused">
            <span>Updates paused to save data.</span>
            <button type="button" className="primary" onClick={resume}>
              Resume
            </button>
          </div>
        )}
      </div>

      {/* Mobile-First Fixed Bottom Navigation Bar (< 720px) */}
      {data && (
        <nav className="mobile-nav" aria-label="Mobile quick navigation">
          <button
            type="button"
            className={"mobile-nav-btn" + (tab === "overview" ? " active" : "")}
            onClick={() => setTab("overview", true)}
          >
            <IconHome size={18} />
            <span>Overview</span>
          </button>
          <button
            type="button"
            className={"mobile-nav-btn" + (tab === "standings" ? " active" : "")}
            onClick={() => setTab("standings", true)}
          >
            <IconTrophy size={18} />
            <span>Table</span>
          </button>
          <button
            type="button"
            className={"mobile-nav-btn" + (tab === "results" ? " active" : "")}
            onClick={() => setTab("results", true)}
          >
            <IconList size={18} />
            <span>Results</span>
            {results.length > 0 && <span className="mobile-nav-dot">{results.length}</span>}
          </button>
          <button
            type="button"
            className={"mobile-nav-btn" + (tab === "schedule" ? " active" : "")}
            onClick={() => setTab("schedule", true)}
          >
            <IconMapPin size={18} />
            <span>Map</span>
          </button>
          <button
            type="button"
            className={"mobile-nav-btn" + (tab === "news" ? " active" : "")}
            onClick={() => setTab("news", true)}
          >
            <IconNews size={18} />
            <span>News</span>
            {news.length > 0 && <span className="mobile-nav-dot">{news.length}</span>}
          </button>
        </nav>
      )}
      </div>

      {data && (
        <PrintableTally
          eventName={data.eventName ?? "CAASUC 3 RCAF 2026"}
          standings={standings}
          eventsPublished={results.length}
          totalCompetitions={totalComps}
          updatedAt={data.updatedAt}
        />
      )}
    </>
  );
}
