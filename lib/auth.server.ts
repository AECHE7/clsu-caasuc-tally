import "server-only";

import { timingSafeEqual } from "node:crypto";
import type { ReadonlyRequestCookies } from "next/dist/server/web/spec-extension/adapters/request-cookies";

/** Timing-safe string comparison for passwords and session tokens. */
export function safeEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/** Verify admin / staff httpOnly cookies in a timing-safe manner. */
export function checkAuthCookies(store: ReadonlyRequestCookies): {
  isAdmin: boolean;
  isStaff: boolean;
} {
  const adminKey = process.env.ADMIN_KEY ?? "";
  const staffKey = process.env.STAFF_KEY ?? "";
  const adminCookie = store.get("admin")?.value ?? "";
  const staffCookie = store.get("staff")?.value ?? "";
  return {
    isAdmin: adminKey !== "" && safeEqual(adminCookie, adminKey),
    isStaff: staffKey !== "" && safeEqual(staffCookie, staffKey),
  };
}

/** Reject cross-site POSTs to /api/encode when Origin header does not match Host. */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser or same-origin form without Origin
  try {
    const reqUrl = new URL(req.url);
    const originUrl = new URL(origin);
    return originUrl.host === reqUrl.host;
  } catch {
    return false;
  }
}

/** Validate optional http(s) URLs to block javascript: / data: injection. */
export function sanitizeHttpUrl(raw: unknown): { ok: true; value: string } | { ok: false } {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return { ok: true, value: "" };
  if (trimmed.length > 1000) return { ok: false };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false };
  }
}

/* ---------- Simple per-IP login throttle (sliding 5-min window) ---------- */
const WINDOW_MS = 5 * 60 * 1000;
const MAX_FAILS = 8;
const failLog = new Map<string, number[]>();

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (failLog.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length === 0) failLog.delete(ip);
  else failLog.set(ip, recent);
  return recent.length >= MAX_FAILS;
}

export function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const recent = (failLog.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  failLog.set(ip, recent);
}

export function clearLoginFailures(ip: string): void {
  failLog.delete(ip);
}

/** Map raw upstream network/timeout errors to safe user-facing messages. */
export function friendlyUpstreamError(err: unknown, context: "read" | "write"): string {
  if (err instanceof Error) {
    if (err.name === "TimeoutError" || err.name === "AbortError") {
      return context === "write"
        ? "Google Sheets took too long to respond. Refresh and check 'Already Encoded' before retrying."
        : "Tally upstream timed out. Retrying automatically.";
    }
    if (err.message.includes("Apps Script:")) {
      return err.message;
    }
  }
  return context === "write"
    ? "Could not reach Google Sheets right now. Check your connection and try again."
    : "Tally temporarily unavailable.";
}
