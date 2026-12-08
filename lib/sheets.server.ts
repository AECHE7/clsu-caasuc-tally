import "server-only"; // importing this from a client component fails the build

import { parseSheet, type SheetData } from "./sheets";

type ScriptPayload = {
  ok: boolean;
  error?: string;
  updatedAt?: string;
  pollMs?: number;
  banner?: string | null;
  incomingEvent?: string | null;
  holdStandings?: boolean;
  schools?: unknown[][];
  competitions?: unknown[][];
  results?: unknown[][];
  news?: unknown[][];
};

async function fetchOnce(url: URL): Promise<ScriptPayload> {
  const res = await fetch(url, {
    // Apps Script answers from script.google.com and redirects the payload to
    // script.googleusercontent.com, so redirects must be followed.
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(10_000), // Apps Script cold starts take a second or two
  });
  if (!res.ok) throw new Error(`Apps Script HTTP ${res.status}`);

  // A web app cannot set a status code, so failure arrives as 200 + ok:false.
  // It also returns an HTML login page if "Who has access" is misconfigured.
  const body = await res.text();
  let json: ScriptPayload;
  try {
    json = JSON.parse(body) as ScriptPayload;
  } catch {
    throw new Error(
      "Apps Script did not return JSON. Check that the web app is deployed with " +
        'Who has access = "Anyone".',
    );
  }
  if (!json.ok) throw new Error(`Apps Script: ${json.error ?? "unknown error"}`);
  return json;
}

async function fetchFromScript(mode: "public" | "admin"): Promise<ScriptPayload> {
  const base = process.env.APPS_SCRIPT_URL;
  const token =
    mode === "admin"
      ? process.env.APPS_SCRIPT_ADMIN_TOKEN || process.env.APPS_SCRIPT_TOKEN
      : process.env.APPS_SCRIPT_TOKEN;
  if (!base) throw new Error("APPS_SCRIPT_URL is not set");
  if (!token) throw new Error("APPS_SCRIPT_TOKEN is not set");

  const url = new URL(base);
  url.searchParams.set("token", token);
  if (mode === "admin") url.searchParams.set("mode", "admin");

  try {
    return await fetchOnce(url);
  } catch (err) {
    // Retry once on transient network/timeout/5xx cold-start blips
    const msg = err instanceof Error ? err.message : "";
    const isAuthOrConfig = msg.includes("Apps Script:") || msg.includes("did not return JSON");
    if (isAuthOrConfig) throw err;
    await new Promise((r) => setTimeout(r, 450));
    return fetchOnce(url);
  }
}



/** Reads the live sheet through Apps Script. Server-side only. */
export async function readSheet(
  mode: "public" | "admin" = "public",
): Promise<
  SheetData & {
    sourceUpdatedAt: string | null;
    pollMs: number | null;
    banner: string | null;
    incomingEvent: string | null;
    holdStandings: boolean;
  }
> {
  if (process.env.DEMO_MODE === "1") {
    const { demoSheet } = await import("./demo");
    return {
      ...demoSheet(),
      sourceUpdatedAt: new Date().toISOString(),
      pollMs: null,
      banner: null,
      incomingEvent: null,
      holdStandings: false,
    };
  }
  const payload = await fetchFromScript(mode);
  return {
    ...parseSheet(
      payload.schools ?? [],
      payload.competitions ?? [],
      payload.results ?? [],
      payload.news ?? [],
    ),
    sourceUpdatedAt: payload.updatedAt ?? null,
    pollMs: typeof payload.pollMs === "number" ? payload.pollMs : null,
    banner: typeof payload.banner === "string" && payload.banner.trim() ? payload.banner.trim() : null,
    incomingEvent:
      typeof payload.incomingEvent === "string" && payload.incomingEvent.trim()
        ? payload.incomingEvent.trim()
        : null,
    holdStandings: payload.holdStandings === true,
  };
}
