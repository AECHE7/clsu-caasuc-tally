"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useTally, asOf, ago, ageMs, type Tally } from "@/lib/useTally";
import { buildClusterLeaders, type CompetitionResult } from "@/lib/standings";
import {
  clearPwaBadge,
  setPwaBadge,
  startSafeViewTransition,
} from "@/lib/webPlatform";
import BrandLogo from "@/components/BrandLogo";
import FestivalLogo from "@/components/FestivalLogo";
import MascotSprite, { MASCOT_MONIKER } from "@/components/MascotSprite";
import SchoolBadge from "@/components/SchoolBadge";
import StandingsTable from "@/components/StandingsTable";
import CompetitionCard from "@/components/CompetitionCard";
import NewsCard, { COLLEGIAN_FB_URL } from "@/components/NewsCard";
import {
  IconArrowRight,
  IconBell,
  IconCheck,
  IconCopy,
  IconExternal,
  IconGrid,
  IconHome,
  IconInfo,
  IconList,
  IconMapPin,
  IconMoon,
  IconMore,
  IconNews,
  IconPlay,
  IconPrinter,
  IconRefresh,
  IconSearch,
  IconShare,
  IconSun,
  IconTrophy,
  IconTv,
  IconUsers,
  IconX,
} from "@/components/Icons";

const ProgramAndMap = dynamic(() => import("@/components/ProgramAndMap"), {
  loading: () => <div className="skel skel-table" aria-busy="true" aria-label="Loading program and venue map" />,
});

const RaceReplay = dynamic(() => import("@/components/RaceReplay"), {
  loading: () => <div className="skel skel-kpi" aria-busy="true" aria-label="Loading race replay" />,
});

const LiveRevealOverlay = dynamic(() => import("@/components/LiveRevealOverlay"), {
  ssr: false,
});

const PrintableTally = dynamic(() => import("@/components/PrintableTally"), {
  ssr: false,
});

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
      return `Day ${diffDays + 1} of 5`;
    }
    return "Final";
  } catch {
    return null;
  }
}

export default function TallyClient({
  initialData = null,
}: {
  initialData?: Tally | null;
}) {
  const { data: polledData, error, paused, offline, resume, retry } = useTally(
    30_000,
    initialData,
  );
  const [streamData, setStreamData] = useState<Tally | null>(null);
  const data =
    streamData && (!polledData || streamData.updatedAt >= polledData.updatedAt)
      ? streamData
      : polledData;

  // Visibility-gated real-time SSE stream so phones receive Incoming Calls & new results
  // within seconds without ever needing a hard refresh (closes automatically when tab hidden/paused)
  useEffect(() => {
    if (paused || offline || typeof EventSource === "undefined") return;
    let es: EventSource | null = null;
    const connect = () => {
      if (document.visibilityState !== "visible" || es) return;
      try {
        es = new EventSource("/api/stream");
        es.addEventListener("standings", (ev) => {
          try {
            const parsed = JSON.parse((ev as MessageEvent).data) as Tally;
            if (parsed && parsed.ok === true && Array.isArray(parsed.standings)) {
              setStreamData(parsed);
            }
          } catch {
            // ignore malformed SSE chunk
          }
        });
      } catch {
        // fallback cleanly to useTally polling
      }
    };
    const disconnect = () => {
      es?.close();
      es = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") connect();
      else disconnect();
    };
    connect();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      disconnect();
    };
  }, [paused, offline]);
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
  const [schedulePendingOnly, setSchedulePendingOnly] = useState<boolean>(false);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [viewers, setViewers] = useState<number | null>(null);
  const [alertsOn, setAlertsOn] = useState<boolean>(false);
  const [revealResult, setRevealResult] = useState<CompetitionResult | null>(null);
  const [dismissedIncoming, setDismissedIncoming] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const seenCompsRef = useRef<Set<string> | null>(null);

  // Live active viewers presence heartbeat (every 45s while tab visible)
  useEffect(() => {
    let sid = "";
    try {
      sid = window.sessionStorage.getItem("caasuc-sid") ?? "";
      if (!sid) {
        sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
        window.sessionStorage.setItem("caasuc-sid", sid);
      }
    } catch {
      sid = Math.random().toString(36).slice(2);
    }

    const ping = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sid }),
        });
        if (res.ok) {
          const json = (await res.json()) as { ok?: boolean; viewers?: number };
          if (json.ok && typeof json.viewers === "number") setViewers(json.viewers);
        }
      } catch {
        // non-fatal
      }
    };

    void ping();
    const t = setInterval(ping, 45_000);
    const onHide = () => {
      try {
        navigator.sendBeacon?.(
          "/api/presence",
          new Blob([JSON.stringify({ sid, leaving: true })], { type: "application/json" }),
        );
      } catch {
        // ignore
      }
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      clearInterval(t);
      window.removeEventListener("pagehide", onHide);
    };
  }, []);

  // Load saved result alert preference & fire native browser notification when a new event arrives
  useEffect(() => {
    try {
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted" &&
        window.localStorage.getItem("caasuc-alerts") === "1"
      ) {
        setAlertsOn(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const toggleAlerts = async () => {
    if (typeof Notification === "undefined") return;
    if (alertsOn) {
      setAlertsOn(false);
      try {
        window.localStorage.setItem("caasuc-alerts", "0");
      } catch {}
      return;
    }
    const perm =
      Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
    if (perm === "granted") {
      setAlertsOn(true);
      try {
        window.localStorage.setItem("caasuc-alerts", "1");
      } catch {}
      new Notification("CAASUC 3 RCAF 2026 — Alerts Enabled", {
        body: "You'll be notified the moment new competition results are published.",
        icon: "/icon.png",
      });
    }
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  // Clear PWA home-screen badge whenever the user returns to the app
  useEffect(() => {
    const clear = () => {
      if (document.visibilityState === "visible") clearPwaBadge();
    };
    window.addEventListener("focus", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("focus", clear);
      document.removeEventListener("visibilitychange", clear);
    };
  }, []);

  const setTab = (next: ViewTab, scroll = false) => {
    startSafeViewTransition(() => setTabState(next));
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
  const remainingComps = Math.max(0, totalComps - results.length);
  const progressPct =
    totalComps > 0 ? Math.min(100, Math.round((results.length / totalComps) * 100)) : 0;
  const ceremonyBanner = data?.banner ?? null;
  const incomingEvent = data?.incomingEvent ?? null;
  const holdStandings = data?.holdStandings === true;

  // Trigger dramatic 5th->1st reveal + optional browser notification whenever a brand-new competition result lands
  useEffect(() => {
    if (results.length === 0) return;
    if (seenCompsRef.current === null) {
      seenCompsRef.current = new Set(results.map((r) => r.competition.toUpperCase()));
      return;
    }
    for (const r of results) {
      const k = r.competition.toUpperCase();
      if (!seenCompsRef.current.has(k)) {
        seenCompsRef.current.add(k);
        setRevealResult(r);
        if (document.visibilityState !== "visible") {
          setPwaBadge(1);
        }
        if (alertsOn && typeof Notification !== "undefined" && Notification.permission === "granted") {
          const top3 = r.places
            .slice(0, 3)
            .map((p) => `#${p.rank} ${p.school}`)
            .join(" · ");
          new Notification(`New Result: ${r.competition}`, {
            body: top3 || "Tap to view placements.",
            icon: "/icon.png",
          });
        }
      }
    }
  }, [results, alertsOn]);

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

  const spotlightStanding = selectedSchool
    ? standings.find((s) => s.school === selectedSchool) ?? null
    : null;

  // Followed school hero card data (with exact point gaps above & below)
  const followedInfo = useMemo(() => {
    if (!pinnedSchool || standings.length === 0) return null;
    const idx = standings.findIndex((s) => s.school === pinnedSchool);
    if (idx === -1) return null;
    const row = standings[idx];
    const above = idx > 0 ? standings[idx - 1] : null;
    const below = idx < standings.length - 1 ? standings[idx + 1] : null;
    const behindText = above
      ? above.points === row.points
        ? `Tied with ${above.school}`
        : `${above.points - row.points} pts behind ${above.school}`
      : null;
    const aheadText = below
      ? row.points === below.points
        ? `Tied with ${below.school}`
        : `+${row.points - below.points} pts ahead of ${below.school}`
      : null;
    return { row, behindText, aheadText };
  }, [pinnedSchool, standings]);

  return (
    <>
      <div className="screen-only">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

      {/* 56px Sticky Top Bar: Brand, Live Badge (stays visible while scrolling), Overflow Menu */}
      <header className="sticky-topbar">
        <div className="scroll-progress-bar" aria-hidden="true" />
        <div className="sticky-topbar-inner">
          <div className="topbar-brand">
            <FestivalLogo height={34} />
            <div className="topbar-title-wrap">
              <span className="topbar-title">CAASUC 3</span>
              <span className="topbar-sub">RCAF 2026 · NEUST</span>
            </div>
          </div>

          <div className="topbar-right">
            <span className={"badge" + (stale ? " stale" : error ? " err" : "")}>
              <span className="dot" />
              {error && !data ? "Offline" : stale ? "Stale" : "Live"}
            </span>

            <div className="overflow-wrap" ref={menuRef}>
              <button
                type="button"
                className="overflow-trigger"
                aria-label="More options and sections"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((o) => !o)}
              >
                <IconMore size={18} />
              </button>

              {menuOpen && (
                <div className="overflow-panel" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      setTab("categories", true);
                      setMenuOpen(false);
                    }}
                  >
                    <IconGrid size={15} />
                    <span>Categories</span>
                  </button>
                  <Link
                    href="/arcade"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => setMenuOpen(false)}
                  >
                    <IconPlay size={15} />
                    <span>Mascot Arcade (Mini-Games)</span>
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      setShowScoring((v) => !v);
                      setMenuOpen(false);
                    }}
                  >
                    <IconInfo size={15} />
                    <span>{showScoring ? "Hide scoring guide" : "How points work"}</span>
                  </button>
                  <div className="overflow-sep" />
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      void handleShare();
                      setMenuOpen(false);
                    }}
                  >
                    {copied ? <IconCheck size={15} /> : <IconShare size={15} />}
                    <span>{copied ? "Link copied" : "Share tally"}</span>
                  </button>
                  {latest.length > 0 && (
                    <button
                      type="button"
                      role="menuitem"
                      className="overflow-item"
                      onClick={() => {
                        setRevealResult(latest[0]);
                        setMenuOpen(false);
                      }}
                    >
                      <IconTrophy size={15} />
                      <span>Replay latest reveal</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      void toggleAlerts();
                      setMenuOpen(false);
                    }}
                  >
                    <IconBell size={15} />
                    <span>{alertsOn ? "Alerts: On" : "Enable result alerts"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      toggleTheme();
                      setMenuOpen(false);
                    }}
                  >
                    {theme === "dark" ? <IconSun size={15} /> : <IconMoon size={15} />}
                    <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="overflow-item"
                    onClick={() => {
                      retry();
                      setMenuOpen(false);
                    }}
                  >
                    <IconRefresh size={15} />
                    <span>Refresh tally</span>
                  </button>
                  <div className="overflow-sep" />
                  <a
                    role="menuitem"
                    className="overflow-item"
                    href="/display"
                    onClick={() => setMenuOpen(false)}
                  >
                    <IconTv size={15} />
                    <span>Projector view</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="wrap" id="main-content">
        {/* Desktop-only Sticky Segmented Nav (Hidden on <= 720px where mobile-nav is the single nav) */}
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

        {/* Clean Two-Row Mobile-First Progress & Freshness Strip */}
        {data && (
          <div className="status-strip">
            <div className="status-strip-row-primary">
              <div className="status-strip-left">
                <strong>
                  {results.length} / {totalComps} events
                </strong>
                {remainingComps > 0 && (
                  <button
                    type="button"
                    className="pill pill-btn"
                    onClick={() => {
                      setSchedulePendingOnly(true);
                      setTab("schedule", true);
                    }}
                  >
                    {remainingComps} left
                  </button>
                )}
                {festivalStatus && <span className="pill">{festivalStatus}</span>}
              </div>
            </div>
            <div className="status-strip-row-meta">
              {viewers !== null ? (
                <span className="viewers-pill" title="Active viewers on the live tally right now">
                  <IconUsers size={12} />
                  <span>{viewers} watching</span>
                </span>
              ) : (
                <span />
              )}
              <span title={asOf(data.updatedAt)}>Updated {ago(data.updatedAt)}</span>
            </div>
            <div className="status-strip-bar" aria-label={`${progressPct}% completed`}>
              <div className="festival-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {/* Sheet-Driven Ceremony Announcement Banner (zero-redeploy via BANNER_TEXT) */}
        {ceremonyBanner && (
          <div className="ceremony-banner rise-card" role="status" aria-live="polite">
            <IconInfo size={16} />
            <span>{ceremonyBanner}</span>
          </div>
        )}

        {showScoring && (
          <div className="scoring-panel rise-card" style={{ marginBottom: 14, marginTop: 0 }}>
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

        {/* Emergency Kill-Switch Hold Card (zero-redeploy via HOLD_STANDINGS=true) */}
        {data && holdStandings && (tab === "overview" || tab === "standings") && (
          <div className="standby" style={{ marginBottom: 18 }}>
            <h3>Standings Temporarily Paused for Verification</h3>
            <p>
              {ceremonyBanner ??
                "The CAASUC 3 Tabulation Committee is verifying results. Live standings will resume automatically once confirmed."}
            </p>
          </div>
        )}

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
            {/* OVERVIEW TAB — Mobile-First Executive Pulse, Desktop 2-Column Editorial Bento */}
            {tab === "overview" && (
              <>
                {!holdStandings && (followedInfo || leader || latest.length > 0) && (
                  <div className="bento-top">
                    {(followedInfo || leader) && (
                      <section
                        className={"my-school-card rise-card" + (!followedInfo ? " is-leader-fallback" : "")}
                        aria-label={followedInfo ? `Followed school: ${followedInfo.row.school}` : "Overall leader"}
                      >
                        <div className="my-school-head">
                          <span className="kpi-label" style={{ marginBottom: 0 }}>
                            {followedInfo ? "Following" : "Overall Leader"}
                          </span>
                          <label className="pin-control" htmlFor="follow-school">
                            <span>School:</span>
                            <select
                              id="follow-school"
                              name="followSchool"
                              className="pin-select"
                              value={pinnedSchool}
                              onChange={(e) => handlePinSchool(e.target.value)}
                              aria-label="Follow and highlight a university"
                            >
                              <option value="">Leader (None)</option>
                              {standings.map((s) => (
                                <option key={s.school} value={s.school}>
                                  {s.school}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>

                        {(() => {
                          const cardRow = followedInfo ? followedInfo.row : leader!;
                          const rankText =
                            cardRow.points > 0
                              ? `#${cardRow.position} of ${standings.length}`
                              : "Awaiting first points";
                          return (
                            <>
                              <div className="my-school-main">
                                <div className="my-school-id">
                                  <SchoolBadge
                                    code={cardRow.school}
                                    name={cardRow.name}
                                    logoUrl={cardRow.logoUrl}
                                    size={38}
                                    variant={theme === "dark" ? "3d" : "flat"}
                                  />
                                  <div>
                                    <div className="my-school-code">
                                      {cardRow.school}
                                      {MASCOT_MONIKER[cardRow.school] && (
                                        <span className="my-school-moniker">
                                          {" "}· {MASCOT_MONIKER[cardRow.school]}
                                        </span>
                                      )}
                                    </div>
                                    <div className="my-school-rank-line">
                                      {rankText} · <span className="g">{cardRow.medals[0]}G</span> ·{" "}
                                      <span className="s">{cardRow.medals[1]}S</span> ·{" "}
                                      <span className="b">{cardRow.medals[2]}B</span>
                                    </div>
                                  </div>
                                </div>
                                <div className="my-school-right-cluster">
                                  <MascotSprite code={cardRow.school} size={48} mode="idle" />
                                  <div className="my-school-score">
                                    <div className="my-school-pts">
                                      {cardRow.points}
                                      <span>pts</span>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="my-school-gaps">
                                <span>
                                  {followedInfo ? (
                                    <>
                                      {followedInfo.behindText && <strong>{followedInfo.behindText}</strong>}
                                      {followedInfo.behindText && followedInfo.aheadText && " · "}
                                      {followedInfo.aheadText && <span>{followedInfo.aheadText}</span>}
                                      {!followedInfo.behindText && !followedInfo.aheadText && cardRow.name}
                                    </>
                                  ) : (
                                    <strong>{leadMargin}</strong>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  className="link-btn"
                                  onClick={() => selectSchoolInFeed(cardRow.school)}
                                >
                                  View awards →
                                </button>
                              </div>
                            </>
                          );
                        })()}
                      </section>
                    )}

                    {latest.length > 0 && (
                      <div className="bento-latest-col">
                        <div className="section-head" style={{ marginTop: 0 }}>
                          <h2>Just announced</h2>
                          <button type="button" className="link-btn" onClick={() => setTab("results", true)}>
                            See all {results.length} →
                          </button>
                        </div>
                        <CompetitionCard
                          key={latest[0].competition}
                          result={latest[0]}
                          showCluster
                          highlightSchool={selectedSchool ?? (pinnedSchool || null)}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="bento-main">
                  <div className="bento-primary">
                    {!holdStandings && (
                      <>
                        <div className="section-head" style={{ marginTop: 4 }}>
                          <h2>Top 5 Standings</h2>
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
                          Leading Region III SUCs. Tap any university row to inspect its awards.
                        </p>
                        <StandingsTable
                          rows={standings}
                          results={results}
                          selectedSchool={selectedSchool}
                          pinnedSchool={pinnedSchool || null}
                          onSelectSchool={selectSchoolInFeed}
                          maxRows={5}
                          onShowAll={() => setTab("standings", true)}
                        />
                      </>
                    )}

                    {results.length === 0 && (
                      <div className="standby" style={{ marginTop: 14 }}>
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
                    )}

                    <section aria-label="Festival news and press coverage">
                      <div className="section-head">
                        <h2>Festival News &amp; Press</h2>
                        {news.length > 2 && (
                          <button type="button" className="link-btn" onClick={() => setTab("news", true)}>
                            View all {news.length} updates →
                          </button>
                        )}
                      </div>
                      <p className="sub">
                        Official delegation coverage curated from <strong>The CLSU Collegian</strong>.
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
                      {news.length > 0 && (
                        <div className="news-list">
                          {news.slice(0, 2).map((item, idx) => (
                            <NewsCard key={`${item.rowNumber ?? idx}-${item.title}`} item={item} />
                          ))}
                        </div>
                      )}
                    </section>
                  </div>

                  <aside className="bento-rail" aria-label="Podium, Fan Arcade, and Category Leaders">
                    {!holdStandings && steppedPodium.length > 0 && (
                      <div>
                        <div className="section-head" style={{ marginTop: 4 }}>
                          <h2>Top 3 Podium</h2>
                        </div>
                        <div className={"podium stepped compact-podium" + (steppedPodium.length === 3 ? " three" : "")}>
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
                                    : `${s.position}${s.position === 2 ? "nd" : "rd"}`}
                              </div>
                              <div className="pod-logo">
                                <SchoolBadge
                                  code={s.school}
                                  name={s.name}
                                  logoUrl={s.logoUrl}
                                  size={slot === 1 ? 38 : 30}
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
                      </div>
                    )}

                    <Link href="/arcade" className="arcade-promo-card rise-card">
                      <MascotSprite
                        code={pinnedSchool || leader?.school || "CLSU"}
                        size={46}
                        mode="idle"
                        showFx={false}
                      />
                      <div className="arcade-promo-copy">
                        <span className="arcade-promo-badge">Fan Arcade · 4 Mini-Games</span>
                        <strong>Waiting for the next result?</strong>
                        <span>
                          Play Medal Dash, Trophy Catch, Mascot Match &amp; Stage Beat as your SUC mascot.
                        </span>
                      </div>
                      <span className="arcade-promo-cta">
                        <span>Play Now</span>
                        <IconArrowRight size={13} />
                      </span>
                    </Link>

                    <div>
                      <div className="section-head" style={{ marginTop: 4 }}>
                        <h2>Category Leaders</h2>
                        <button type="button" className="link-btn" onClick={() => setTab("categories", true)}>
                          Full view →
                        </button>
                      </div>
                      {clusterLeaders.length === 0 ? (
                        <div className="standby">
                          <h3>No category leaders yet</h3>
                          <p>Cluster standings populate as soon as the first events are published.</p>
                        </div>
                      ) : (
                        <div className="cluster-grid compact-clusters">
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
                                    size={28}
                                  />
                                  <div className="cluster-leader-info">
                                    <strong>{cl.leader.school}</strong>
                                    <span>{cl.leader.points} pts</span>
                                  </div>
                                  <span className="cluster-arrow">→</span>
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </aside>
                </div>

                {/* Festival Info & Action CTAs (Overview only so sub-tabs end cleanly) */}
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

            {/* TABLE TAB — Pure Full 12-SUC Medal Table + Championship Race Replay */}
            {!holdStandings && tab === "standings" && (
              <>
                <div className="section-head" style={{ marginTop: 4 }}>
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

                {results.length >= 2 && (
                  <RaceReplay
                    results={results}
                    competitions={competitions}
                    standings={standings}
                    pinnedSchool={pinnedSchool || null}
                  />
                )}
              </>
            )}

            {/* SCHEDULE & NEUST MAP TAB */}
            {tab === "schedule" && (
              <ProgramAndMap
                competitions={competitions}
                publishedSet={publishedSet}
                pinnedSchool={pinnedSchool || null}
                initialStatus={schedulePendingOnly ? "pending" : "all"}
                onJumpToEvent={jumpToEvent}
              />
            )}

            {/* CATEGORIES TAB */}
            {tab === "categories" && (
              <>
                <div className="section-head" style={{ marginTop: 4 }}>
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

            {/* RESULTS TAB */}
            {tab === "results" && (
              <>
                <div className="section-head" style={{ marginTop: 4 }}>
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

            {/* NEWS TAB */}
            {tab === "news" && (
              <section aria-label="Festival news and press coverage">
                <div className="section-head" style={{ marginTop: 4 }}>
                  <h2>Festival News &amp; Press</h2>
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
                    {news.map((item, idx) => (
                      <NewsCard key={`${item.rowNumber ?? idx}-${item.title}`} item={item} />
                    ))}
                  </div>
                ) : (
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
                )}
              </section>
            )}
          </>
        )}

        {/* Two-line Unofficial Notice at Foot (visible on every tab) */}
        <p className="unofficial-foot">
          <strong>Unofficial — for information only.</strong> Official rankings are governed by
          the signed tabulation sheets of the CAASUC 3 Board of Judges.
        </p>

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

      <LiveRevealOverlay
        incomingEvent={
          incomingEvent && dismissedIncoming !== incomingEvent ? incomingEvent : null
        }
        revealResult={revealResult}
        topSchools={standings.slice(0, 3).map((s) => s.school)}
        onDismissReveal={() => setRevealResult(null)}
        onDismissIncoming={() => setDismissedIncoming(incomingEvent)}
      />
    </>
  );
}
