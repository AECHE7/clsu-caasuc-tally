"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CompetitionMeta } from "@/lib/sheets";
import SchoolBadge from "./SchoolBadge";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import {
  IconArrowDown,
  IconArrowRight,
  IconDownload,
  IconExternal,
  IconSearch,
  IconX,
  IconZoomIn,
  IconZoomOut,
} from "./Icons";

type ProgramDay = {
  id: string;
  label: string;
  date: string;
  summary: string;
  ceremonies: { time: string; title: string; venue: string; note?: string }[];
};

const PROGRAM_DAYS: ProgramDay[] = [
  {
    id: "Dec 6",
    label: "Day 1",
    date: "Sun, Dec 6",
    summary: "Arrival, Registration & Solidarity",
    ceremonies: [
      { time: "8:00 AM – 5:00 PM", title: "Arrival of Delegations, Registration & Billeting", venue: "NEUST Sumacab Campus" },
      { time: "3:00 PM", title: "Solidarity Meeting & Technical Briefing (Coaches & Officials)", venue: "Mini Convention Hall" },
    ],
  },
  {
    id: "Dec 7",
    label: "Day 2",
    date: "Mon, Dec 7",
    summary: "Opening, Literary Arts & Live Band",
    ceremonies: [
      { time: "7:00 AM", title: "Parade of Delegations & Opening Ceremonies", venue: "NEUST Grandstand" },
    ],
  },
  {
    id: "Dec 8",
    label: "Day 3",
    date: "Tue, Dec 8",
    summary: "Dance, Music, Visual Arts & Talent",
    ceremonies: [],
  },
  {
    id: "Dec 9",
    label: "Day 4",
    date: "Wed, Dec 9",
    summary: "Chorale, Dramatic Arts, Coronation & Awarding",
    ceremonies: [
      { time: "8:00 PM", title: "Closing & Overall Awarding Ceremony", venue: "Closed Gym", note: "Official final tally & overall champion declaration" },
    ],
  },
  {
    id: "Dec 10",
    label: "Day 5",
    date: "Thu, Dec 10",
    summary: "Homeward Bound",
    ceremonies: [
      { time: "Morning", title: "Check-out & Departure of Delegations", venue: "NEUST Sumacab Campus" },
    ],
  },
];

type VenueInfo = {
  code: string;
  id: string;
  name: string;
  match: string;
  area: string;
  clusters: string;
};

const VENUES: VenueInfo[] = [
  { code: "A", id: "mini-conv", name: "Mini Convention", match: "Mini Convention", area: "Nets Hall & Wright Hall", clusters: "Literary Arts · Solidarity" },
  { code: "B", id: "coarch", name: "COARCH Seminar Room", match: "COARCH", area: "College of Architecture", clusters: "All Visual Arts (5 events)" },
  { code: "C", id: "coed-aud", name: "COED Auditorium", match: "COED Auditorium", area: "College of Education", clusters: "Instrumental Music · Plays" },
  { code: "D", id: "coe", name: "COE Seminar Room", match: "COE Seminar", area: "College of Engineering", clusters: "Pagkukuwento · Story Telling" },
  { code: "E", id: "open-gym", name: "Open Gym", match: "Open Gym", area: "Beside COE Building", clusters: "General Assembly / Practice" },
  { code: "F", id: "closed-gym", name: "Closed Gym", match: "Closed Gym", area: "Near University Pool", clusters: "Dance · Coronation · Awarding" },
  { code: "G", id: "blaze", name: "The Blaze Office", match: "Blaze", area: "Near COE Canteen & Oval", clusters: "Radio Drama" },
  { code: "H", id: "grandstand", name: "Grandstand", match: "Grandstand", area: "Oval / Football Field", clusters: "Opening · Live Band" },
  { code: "I", id: "amphitheater", name: "Amphitheater", match: "Amphitheater", area: "North Campus Road", clusters: "Vocal Music · Chorale · Talent" },
];

const BILLETING: { num: string; school: string; bldg: string }[] = [
  { num: "1", school: "ASCOT", bldg: "COED New Bldg" },
  { num: "2", school: "BASC", bldg: "COARCH Bldg" },
  { num: "3", school: "BPSU", bldg: "COC" },
  { num: "4", school: "CLSU", bldg: "COED Old Bldg" },
  { num: "5", school: "PSAU", bldg: "COE Old Bldg" },
  { num: "6", school: "PSU", bldg: "COE Old Bldg" },
  { num: "7", school: "NAAP", bldg: "HTM Bldg" },
  { num: "8", school: "PMMA", bldg: "CPADM Bldg" },
  { num: "9", school: "PRMSU", bldg: "CMBT Bldg" },
  { num: "10", school: "TAU", bldg: "CICT Bldg" },
  { num: "11", school: "TSU", bldg: "CICT Bldg" },
];

const NEUST_MAPS_EMBED =
  "https://www.google.com/maps?q=Nueva+Ecija+University+of+Science+and+Technology+Sumacab+Campus+Cabanatuan+City&output=embed";
const NEUST_MAPS_LINK =
  "https://www.google.com/maps/search/?api=1&query=Nueva+Ecija+University+of+Science+and+Technology+Sumacab+Campus+Cabanatuan+City";

function getManilaTodayDayId(): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "Asia/Manila",
    }).format(new Date());
    return parts; // e.g. "Dec 7"
  } catch {
    return null;
  }
}

export default function ProgramAndMap({
  competitions,
  publishedSet,
  pinnedSchool = null,
  initialStatus = "all",
  onJumpToEvent,
}: {
  competitions: CompetitionMeta[];
  publishedSet: Set<string>;
  pinnedSchool?: string | null;
  initialStatus?: "all" | "pending";
  onJumpToEvent: (name: string) => void;
}) {
  const [mapMode, setMapMode] = useState<"official" | "google">("official");
  const [selectedDay, setSelectedDay] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "published">(initialStatus);
  const [selectedVenue, setSelectedVenue] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");

  useEffect(() => {
    setStatusFilter(initialStatus);
  }, [initialStatus]);
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [zoomed, setZoomed] = useState<boolean>(false);
  const [todayId, setTodayId] = useState<string | null>(null);
  const programRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setTodayId(getManilaTodayDayId());
  }, []);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setZoomed(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxOpen]);

  const activeVenue = VENUES.find((v) => v.id === selectedVenue) ?? null;

  const venueCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of VENUES) {
      map.set(
        v.id,
        competitions.filter((c) => c.schedule.toLowerCase().includes(v.match.toLowerCase())).length,
      );
    }
    return map;
  }, [competitions]);

  const q = searchQuery.trim().toLowerCase();

  const visibleBilleting = useMemo(() => {
    if (!q) return BILLETING;
    return BILLETING.filter(
      (b) => b.school.toLowerCase().includes(q) || b.bldg.toLowerCase().includes(q),
    );
  }, [q]);

  const visibleDays = useMemo(() => {
    if (selectedDay === "ALL") return PROGRAM_DAYS;
    return PROGRAM_DAYS.filter((d) => d.id === selectedDay);
  }, [selectedDay]);

  return (
    <div className="prog-wrap">
      {/* Quick Campus Search (events, venues, or school billeting) */}
      <div className="search-wrap" style={{ marginBottom: 14 }}>
        <IconSearch size={15} className="ui-ico search-icon" />
        <input
          id="program-search"
          name="programSearch"
          type="text"
          className="search-input has-icon"
          placeholder="Search event (e.g. Chorale, Radio Drama), venue, or billeting (e.g. CLSU)…"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          aria-label="Search festival program, venues, and billeting"
        />
        {searchQuery && (
          <button
            type="button"
            className="search-clear"
            onClick={() => setSearchQuery("")}
            aria-label="Clear program search"
          >
            <IconX size={13} />
          </button>
        )}
      </div>

      {/* Official Illustrated Campus Map + Google Maps Toggle */}
      <section className="map-section">
        <div className="section-head" style={{ marginTop: 8 }}>
          <h2>NEUST Campus &amp; Venue Map</h2>
          <div className="header-actions">
            <div className="sort-pills" role="group" aria-label="Map view">
              <button
                type="button"
                className={"sort-pill" + (mapMode === "official" ? " active" : "")}
                onClick={() => setMapMode("official")}
              >
                Official Map
              </button>
              <button
                type="button"
                className={"sort-pill" + (mapMode === "google" ? " active" : "")}
                onClick={() => setMapMode("google")}
              >
                Google Maps
              </button>
            </div>
            <a
              href={mapMode === "official" ? "/neust-venue-map.jpg" : NEUST_MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="icon-btn"
            >
              <span>{mapMode === "official" ? "Full size" : "Directions"}</span>
              <IconExternal size={13} />
            </a>
          </div>
        </div>
        <p className="sub">
          Official CAASUC 3 RCAF 2026 venue &amp; billeting map at{" "}
          <strong>NEUST Sumacab Campus, Cabanatuan City</strong>. Tap any venue (A–I) below to
          filter the program.
        </p>

        <div className="map-frame-card">
          {mapMode === "official" ? (
            <button
              type="button"
              className="map-img-btn"
              onClick={() => setLightboxOpen(true)}
              aria-label="Open zoomable NEUST campus map"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/neust-venue-map.jpg"
                alt="Official CAASUC 3 RCAF 2026 NEUST Venue and Billeting Map"
                className="official-map-img"
              />
              <span className="map-zoom-hint">
                <IconZoomIn size={13} />
                <span>Tap to zoom</span>
              </span>
            </button>
          ) : (
            <iframe
              title="NEUST Sumacab Campus Map"
              src={NEUST_MAPS_EMBED}
              className="map-iframe"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          )}
        </div>

        {/* Venues A–I */}
        <div className="venue-grid">
          {VENUES.map((v) => {
            const active = selectedVenue === v.id;
            const count = venueCounts.get(v.id) ?? 0;
            return (
              <button
                key={v.id}
                type="button"
                className={"venue-card" + (active ? " active" : "")}
                aria-pressed={active}
                onClick={() => setSelectedVenue(active ? null : v.id)}
              >
                <div className="venue-top">
                  <span className="venue-title-wrap">
                    <span className="venue-letter">{v.code}</span>
                    <strong>{v.name}</strong>
                  </span>
                  <span className="venue-count">
                    {count} {count === 1 ? "event" : "events"}
                  </span>
                </div>
                <span className="venue-area">{v.area}</span>
                <span className="venue-clusters">{v.clusters}</span>
              </button>
            );
          })}
        </div>

        {activeVenue && (
          <div className="venue-filter-bar">
            <span>
              Filtering program by{" "}
              <strong>
                Venue {activeVenue.code} · {activeVenue.name}
              </strong>
            </span>
            <div className="header-actions">
              <button
                type="button"
                className="primary"
                style={{ padding: "6px 12px", fontSize: 12 }}
                onClick={() =>
                  programRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
              >
                <span>Jump to schedule</span>
                <IconArrowDown size={13} />
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedVenue(null)}
              >
                <IconX size={13} />
                <span>Clear</span>
              </button>
            </div>
          </div>
        )}

        {/* Delegation Billeting Areas (1–11) */}
        <div className="section-head">
          <h2>Delegation Billeting Areas</h2>
        </div>
        <p className="sub">
          Assigned quarters for visiting SUCs (Backup rooms: <strong>COE New Bldg</strong>).
        </p>
        <div className="billet-grid">
          {visibleBilleting.map((b) => (
            <div
              className={"billet-card" + (pinnedSchool === b.school ? " pinned" : "")}
              key={b.num}
            >
              <span className="billet-num">{b.num}</span>
              <SchoolBadge code={b.school} size={28} />
              <div className="billet-info">
                <strong>
                  {b.school}
                  {pinnedSchool === b.school && (
                    <span className="pin-tag" style={{ marginLeft: 6 }}>
                      Following
                    </span>
                  )}
                </strong>
                <span>
                  {b.bldg}
                  {MASCOT_MONIKER[b.school] ? ` · ${MASCOT_MONIKER[b.school]}` : ""}
                </span>
              </div>
              <MascotSprite code={b.school} size={30} className="billet-mascot" />
            </div>
          ))}
        </div>
      </section>

      {/* Complete 5-Day Festival Program */}
      <section className="prog-section" ref={programRef}>
        <div className="section-head">
          <h2>Complete 5-Day Festival Program</h2>
          {activeVenue && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSelectedVenue(null)}
            >
              Venue {activeVenue.code}: {activeVenue.name} ✕
            </button>
          )}
        </div>
        <p className="sub">
          Official CAASUC 3 RCAF 2026 schedule (6–10 December 2026). Published competitions link
          directly to their winners.
        </p>

        <div className="chips" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className="chip"
            aria-pressed={statusFilter === "all"}
            onClick={() => setStatusFilter("all")}
          >
            All ({competitions.length})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={statusFilter === "pending"}
            onClick={() => setStatusFilter("pending")}
          >
            Pending ({Math.max(0, competitions.length - publishedSet.size)})
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={statusFilter === "published"}
            onClick={() => setStatusFilter("published")}
          >
            Published ({publishedSet.size})
          </button>
        </div>

        <div className="chips" style={{ marginBottom: 16 }}>
          <button
            type="button"
            className="chip"
            aria-pressed={selectedDay === "ALL"}
            onClick={() => setSelectedDay("ALL")}
          >
            All 5 Days
          </button>
          {PROGRAM_DAYS.map((d) => (
            <button
              key={d.id}
              type="button"
              className="chip"
              aria-pressed={selectedDay === d.id}
              onClick={() => setSelectedDay(d.id)}
            >
              {d.label} · {d.id}
              {todayId === d.id && <span className="today-pill">Today</span>}
            </button>
          ))}
        </div>

        {visibleDays.map((day) => {
          const dayComps = competitions.filter((c) => {
            const matchesDay = c.schedule.toLowerCase().includes(day.id.toLowerCase());
            if (!matchesDay) return false;
            const isDone = publishedSet.has(c.name.toUpperCase());
            if (statusFilter === "pending" && isDone) return false;
            if (statusFilter === "published" && !isDone) return false;
            if (activeVenue) {
              if (!c.schedule.toLowerCase().includes(activeVenue.match.toLowerCase())) return false;
            }
            if (q) {
              return (
                c.name.toLowerCase().includes(q) ||
                c.cluster.toLowerCase().includes(q) ||
                c.schedule.toLowerCase().includes(q)
              );
            }
            return true;
          });
          const dayCeremonies =
            statusFilter !== "all"
              ? []
              : day.ceremonies.filter((c) => {
                  if (activeVenue && !c.venue.toLowerCase().includes(activeVenue.match.toLowerCase())) {
                    return false;
                  }
                  if (q) {
                    return (
                      c.title.toLowerCase().includes(q) ||
                      c.venue.toLowerCase().includes(q)
                    );
                  }
                  return true;
                });

          if ((activeVenue || statusFilter !== "all" || q) && dayComps.length === 0 && dayCeremonies.length === 0) {
            return null;
          }

          return (
            <div className="sched-group" key={day.id}>
              <div className="sched-day">
                {day.label} — {day.date} · {day.summary}
              </div>
              <div className="sched-list">
                {dayCeremonies.map((cer) => (
                  <div className="sched-item ceremony-item" key={cer.title}>
                    <div className="sched-info">
                      <span className="sched-cluster">Festival Milestone</span>
                      <strong>{cer.title}</strong>
                      <span className="sched-meta">
                        {cer.time} · {cer.venue}
                        {cer.note ? ` — ${cer.note}` : ""}
                      </span>
                    </div>
                    <span className="status-chip draft">Program</span>
                  </div>
                ))}

                {dayComps.map((ev) => {
                  const isDone = publishedSet.has(ev.name.toUpperCase());
                  return (
                    <div className="sched-item" data-cluster={ev.cluster} key={ev.name}>
                      <div className="sched-info">
                        <span className="sched-cluster">{ev.cluster}</span>
                        <strong>{ev.name}</strong>
                        {ev.schedule && <span className="sched-meta">{ev.schedule}</span>}
                      </div>
                      {isDone ? (
                        <button
                          type="button"
                          className="status-chip live clickable-chip"
                          onClick={() => onJumpToEvent(ev.name)}
                        >
                          <span>Published · View</span>
                          <IconArrowRight size={12} />
                        </button>
                      ) : (
                        <span className="status-chip pending">Scheduled</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {lightboxOpen && (
        <div
          className="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="NEUST Campus & Venue Map"
          onClick={() => {
            setLightboxOpen(false);
            setZoomed(false);
          }}
        >
          <div className="lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span className="lightbox-title">
              CAASUC 3 RCAF 2026 — NEUST Sumacab Campus Map
            </span>
            <div className="header-actions">
              <button
                type="button"
                className="icon-btn"
                onClick={() => setZoomed((z) => !z)}
              >
                {zoomed ? <IconZoomOut size={14} /> : <IconZoomIn size={14} />}
                <span>{zoomed ? "Fit to screen" : "Zoom in"}</span>
              </button>
              <a
                href="/neust-venue-map.jpg"
                download="NEUST-CAASUC3-Venue-Map.jpg"
                className="icon-btn"
              >
                <IconDownload size={14} />
                <span>Download</span>
              </a>
              <button
                type="button"
                className="primary"
                style={{ padding: "6px 12px", fontSize: 12 }}
                onClick={() => {
                  setLightboxOpen(false);
                  setZoomed(false);
                }}
              >
                <IconX size={13} />
                <span>Close</span>
              </button>
            </div>
          </div>
          <div className="lightbox-stage" onClick={(e) => e.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/neust-venue-map.jpg"
              alt="Official CAASUC 3 RCAF 2026 NEUST Venue and Billeting Map"
              className={"lightbox-img" + (zoomed ? " zoomed" : "")}
              onClick={() => setZoomed((z) => !z)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
