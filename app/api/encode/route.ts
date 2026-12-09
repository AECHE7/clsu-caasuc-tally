import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  checkAuthCookies,
  friendlyUpstreamError,
  isSameOrigin,
  sanitizeHttpUrl,
} from "@/lib/auth.server";
import { bumpLiveRevision } from "@/lib/liveSignal.server";
import { invalidateStandingsCache } from "@/lib/standingsPayload.server";

export const runtime = "nodejs";

type EncodeRowInput = {
  competition: string;
  school: string;
  rank: number;
  entry?: string;
  published?: boolean;
  enteredBy?: string;
  formNo?: string;
  pointsOverride?: number | null;
};

type EncodePayload =
  | { action: "retract"; rowNumber: number }
  | { action: "setPublished"; rowNumber: number; published: boolean }
  | {
      action: "addNews";
      title: string;
      summary?: string;
      url?: string;
      imageUrl?: string;
      source?: string;
      published?: boolean;
      postedBy?: string;
    }
  | { action: "retractNews"; rowNumber: number }
  | { action: "setNewsPublished"; rowNumber: number; published: boolean }
  | { action: "setParticipants"; competition: string; participants: string }
  | { action: "setCeremonyControls"; banner?: string; holdStandings?: boolean }
  | { action: "setIncoming"; competition?: string }
  | { action?: "append"; rows: EncodeRowInput[] };

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return Response.json({ ok: false, error: "Forbidden origin" }, { status: 403 });
  }

  const store = await cookies();
  const { isAdmin, isStaff } = checkAuthCookies(store);
  if (!isAdmin && !isStaff) {
    return Response.json({ ok: false, error: "Unauthorized — please sign in again." }, { status: 401 });
  }

  const base = process.env.APPS_SCRIPT_URL;
  const adminToken = process.env.APPS_SCRIPT_ADMIN_TOKEN;
  if (!base || !adminToken) {
    return Response.json(
      { ok: false, error: "Encoder backend is not fully configured on the server." },
      { status: 500 },
    );
  }

  let body: EncodePayload;
  try {
    body = (await req.json()) as EncodePayload;
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, error: "Malformed request payload." }, { status: 400 });
  }

  let forward: Record<string, unknown>;
  if (body.action === "retract") {
    if (!Number.isInteger(body.rowNumber) || body.rowNumber < 2 || body.rowNumber > 5000) {
      return Response.json({ ok: false, error: "Invalid rowNumber." }, { status: 400 });
    }
    forward = { token: adminToken, action: "retract", rowNumber: body.rowNumber };
  } else if (body.action === "setPublished") {
    if (!Number.isInteger(body.rowNumber) || body.rowNumber < 2 || body.rowNumber > 5000) {
      return Response.json({ ok: false, error: "Invalid rowNumber." }, { status: 400 });
    }
    forward = {
      token: adminToken,
      action: "setPublished",
      rowNumber: body.rowNumber,
      published: Boolean(body.published),
    };
  } else if (body.action === "addNews") {
    const title = String(body.title ?? "").trim().slice(0, 220);
    if (!title) {
      return Response.json({ ok: false, error: "Article headline is required." }, { status: 400 });
    }
    const safeUrl = sanitizeHttpUrl(body.url);
    if (!safeUrl.ok) {
      return Response.json(
        { ok: false, error: "Article URL must start with https:// or http://." },
        { status: 400 },
      );
    }
    const safeImg = sanitizeHttpUrl(body.imageUrl);
    if (!safeImg.ok) {
      return Response.json(
        { ok: false, error: "Photo URL must start with https:// or http://." },
        { status: 400 },
      );
    }
    forward = {
      token: adminToken,
      action: "addNews",
      title,
      summary: String(body.summary ?? "").trim().slice(0, 600),
      url: safeUrl.value,
      imageUrl: safeImg.value,
      source: String(body.source ?? "The CLSU Collegian").trim().slice(0, 100) || "The CLSU Collegian",
      published: Boolean(body.published),
      postedBy: String(body.postedBy ?? "").trim().slice(0, 80),
    };
  } else if (body.action === "retractNews") {
    if (!Number.isInteger(body.rowNumber) || body.rowNumber < 2 || body.rowNumber > 5000) {
      return Response.json({ ok: false, error: "Invalid news rowNumber." }, { status: 400 });
    }
    forward = { token: adminToken, action: "retractNews", rowNumber: body.rowNumber };
  } else if (body.action === "setNewsPublished") {
    if (!Number.isInteger(body.rowNumber) || body.rowNumber < 2 || body.rowNumber > 5000) {
      return Response.json({ ok: false, error: "Invalid news rowNumber." }, { status: 400 });
    }
    forward = {
      token: adminToken,
      action: "setNewsPublished",
      rowNumber: body.rowNumber,
      published: Boolean(body.published),
    };
  } else if (body.action === "setParticipants") {
    const comp = String(body.competition ?? "").trim().slice(0, 140);
    const parts = String(body.participants ?? "").trim().toUpperCase().slice(0, 200);
    if (!comp) {
      return Response.json({ ok: false, error: "Competition name is required." }, { status: 400 });
    }
    forward = {
      token: adminToken,
      action: "setParticipants",
      competition: comp,
      participants: parts || "ALL",
    };
  } else if (body.action === "setCeremonyControls") {
    if (!isAdmin) {
      return Response.json(
        { ok: false, error: "Admin passphrase required for ceremony controls." },
        { status: 403 },
      );
    }
    forward = {
      token: adminToken,
      action: "setCeremonyControls",
      banner: String(body.banner ?? "").trim().slice(0, 260),
      holdStandings: Boolean(body.holdStandings),
    };
  } else if (body.action === "setIncoming") {
    forward = {
      token: adminToken,
      action: "setIncoming",
      competition: String(body.competition ?? "").trim().slice(0, 140),
    };
  } else {
    const rawRows = Array.isArray(body.rows) ? body.rows : [];
    if (rawRows.length === 0) {
      return Response.json({ ok: false, error: "Add at least one winner row." }, { status: 400 });
    }
    if (rawRows.length > 30) {
      return Response.json(
        { ok: false, error: "Too many rows in a single submission (max 30)." },
        { status: 400 },
      );
    }
    const sanitizedRows: EncodeRowInput[] = [];
    for (const r of rawRows) {
      const comp = String(r?.competition ?? "").trim().slice(0, 140);
      const school = String(r?.school ?? "").trim().toUpperCase().slice(0, 20);
      const rank = Number(r?.rank);
      if (!comp || !school) {
        return Response.json(
          { ok: false, error: "Each row must include both competition and university." },
          { status: 400 },
        );
      }
      if (!Number.isInteger(rank) || rank < 1 || rank > 13) {
        return Response.json(
          { ok: false, error: `Invalid rank (${r?.rank}) for ${school}. Rank must be 1–13.` },
          { status: 400 },
        );
      }
      const override =
        r.pointsOverride === null || r.pointsOverride === undefined
          ? null
          : Number(r.pointsOverride);
      if (override !== null && (!Number.isFinite(override) || override < 0 || override > 100)) {
        return Response.json(
          { ok: false, error: `Invalid points override for ${school}.` },
          { status: 400 },
        );
      }
      sanitizedRows.push({
        competition: comp,
        school,
        rank,
        entry: String(r?.entry ?? "").trim().slice(0, 200),
        published: Boolean(r?.published),
        enteredBy: String(r?.enteredBy ?? "").trim().slice(0, 80),
        formNo: String(r?.formNo ?? "").trim().slice(0, 60),
        pointsOverride: override,
      });
    }
    forward = { token: adminToken, rows: sanitizedRows };
  }

  try {
    const res = await fetch(base, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(forward),
      signal: AbortSignal.timeout(15_000),
    });

    const text = await res.text();
    let json: { ok?: boolean; error?: string; startRow?: number; count?: number };
    try {
      json = JSON.parse(text);
    } catch {
      return Response.json(
        {
          ok: false,
          error:
            "Apps Script did not return JSON. Redeploy the updated Code.gs (Manage deployments -> New version).",
        },
        { status: 502 },
      );
    }

    if (!json.ok) {
      return Response.json(
        { ok: false, error: json.error ?? "Apps Script rejected the request." },
        { status: 400 },
      );
    }

    bumpLiveRevision();
    await invalidateStandingsCache();
    try {
      revalidatePath("/");
      revalidatePath("/display");
    } catch {
      // ignore revalidation errors in non-request contexts
    }
    return Response.json({ ok: true, ...json }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("encode route upstream failure:", err);
    return Response.json(
      { ok: false, error: friendlyUpstreamError(err, "write") },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
