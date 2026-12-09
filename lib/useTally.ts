"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Standing, CompetitionResult } from "./standings";
import type { CompetitionMeta, NewsItem } from "./sheets";

export type Tally = {
  ok: true;
  updatedAt: string;
  eventName: string;
  standings: Standing[];
  results: CompetitionResult[];
  competitions?: CompetitionMeta[];
  news?: NewsItem[];
  totalCompetitions?: number;
  counts: { published: number };
  warningCount: number;
  pollMs: number | null;
  banner?: string | null;
  incomingEvent?: string | null;
  holdStandings?: boolean;
};

type State = {
  data: Tally | null;
  error: string | null;
  paused: boolean;
  offline: boolean;
  fetchedAt: number | null;
};

/** Idle cut-off: stop polling after this long with no interaction. */
const IDLE_MS = 15 * 60 * 1000;
const CACHE_KEY = "caasuc-tally-cache-v1";

/**
 * Polls /api/standings while the tab is visible and the viewer is not idle.
 *
 * Every poll is a metered Vercel CDN request even when it is a cache HIT, so
 * three things keep the request count survivable: the tab-visibility gate,
 * the idle cut-off, and +/-20% jitter that stops hundreds of phones from
 * aligning on the same TTL boundary.
 */
export function useTally(baseIntervalMs = 30_000, initialData: Tally | null = null) {
  const [state, setState] = useState<State>({
    data: initialData,
    error: null,
    paused: false,
    offline: false,
    fetchedAt: initialData ? Date.now() : null,
  });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActive = useRef<number>(Date.now());
  const etagRef = useRef<string | null>(null);

  // The sheet can raise the interval for everyone mid-event (POLL_MS in the
  // Apps Script properties) without a redeploy — the lever to pull if CDN
  // request usage climbs during the awarding ceremony.
  const serverInterval = state.data?.pollMs ?? null;
  const effective = serverInterval && serverInterval > 0 ? serverInterval : baseIntervalMs;

  const jitter = useCallback(
    () => effective * (0.8 + Math.random() * 0.4),
    [effective],
  );

  const poll = useCallback(async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState((s) => ({ ...s, offline: true, error: "Device is offline" }));
      return;
    }
    try {
      // No `cache: "no-store"` on purpose. The response carries
      // `Cache-Control: public, max-age=90`, so a poll inside that window is
      // served from the device and costs no CDN request at all. Disabling the
      // browser cache here would quietly throw that saving away.
      const headers: Record<string, string> = {};
      if (etagRef.current) headers["If-None-Match"] = etagRef.current;
      const res = await fetch("/api/standings", { headers });
      if (res.status === 304) {
        setState((s) => ({ ...s, error: null, offline: false, fetchedAt: Date.now() }));
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const nextEtag = res.headers.get("etag");
      if (nextEtag) etagRef.current = nextEtag;
      const json = (await res.json()) as Tally | { ok: false; error: string };
      if (!("ok" in json) || json.ok !== true) {
        throw new Error("error" in json ? json.error : "Bad payload");
      }
      try {
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(json));
      } catch {
        // Ignore storage quota or private mode errors
      }
      // Keep the last good data on screen; only replace it on success.
      setState((s) => ({ ...s, data: json, error: null, offline: false, fetchedAt: Date.now() }));
    } catch (e) {
      const isOff = typeof navigator !== "undefined" && navigator.onLine === false;
      setState((s) => ({
        ...s,
        offline: isOff,
        error: e instanceof Error ? e.message : "Network error",
      }));
    }
  }, []);

  const schedule = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async function tick() {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        schedule();
        return;
      }
      if (Date.now() - lastActive.current > IDLE_MS) {
        setState((s) => ({ ...s, paused: true }));
        return; // stop entirely until the viewer resumes
      }
      await poll();
      schedule();
    }, jitter());
  }, [jitter, poll]);

  const resume = useCallback(() => {
    lastActive.current = Date.now();
    setState((s) => ({ ...s, paused: false }));
    void poll();
    schedule();
  }, [poll, schedule]);

  const retry = useCallback(() => {
    lastActive.current = Date.now();
    setState((s) => ({ ...s, paused: false }));
    void poll();
    schedule();
  }, [poll, schedule]);

  useEffect(() => {
    // Hydrate last good snapshot immediately for spotty venue Wi-Fi
    try {
      const raw = window.localStorage.getItem(CACHE_KEY);
      if (raw) {
        const cached = JSON.parse(raw) as Tally;
        if (cached && cached.ok === true && Array.isArray(cached.standings)) {
          setState((s) => (s.data ? s : { ...s, data: cached }));
        }
      }
    } catch {
      // ignore invalid cache
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setState((s) => ({ ...s, offline: true }));
    }

    void poll();
    schedule();

    const touch = () => {
      lastActive.current = Date.now();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        touch();
        void poll(); // refresh immediately when the viewer comes back
      }
    };
    const onOffline = () => {
      setState((s) => ({ ...s, offline: true, error: "Device is offline" }));
    };
    const onOnline = () => {
      touch();
      setState((s) => ({ ...s, offline: false, error: null }));
      void poll();
      schedule();
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "scroll", "focus"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (timer.current) clearTimeout(timer.current);
      events.forEach((e) => window.removeEventListener(e, touch));
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll, schedule]);

  return { ...state, resume, retry };
}

/**
 * "9:42 PM PHT" whatever timezone the server ran in. Vercel functions run in
 * UTC, so without the explicit zone the hall gets a board eight hours behind.
 */
/** "2 min ago" / "1 h 20 min ago" — readable at a glance in a dark hall. */
export function ago(iso: string | undefined) {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min ago`;
}

/** How old the payload is, in ms. Null when there is no payload. */
export function ageMs(iso: string | undefined) {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Date.now() - t;
}

export function asOf(iso: string | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return (
    d.toLocaleTimeString("en-PH", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Manila",
    }) + " PHT"
  );
}
