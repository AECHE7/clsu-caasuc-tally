import {
  clearLoginFailures,
  getClientIp,
  isRateLimited,
  recordLoginFailure,
  safeEqual,
} from "@/lib/auth.server";

export const runtime = "nodejs";

/**
 * Auth gate for /admin and /encode.
 * - /admin requires ADMIN_KEY (sets `admin` cookie).
 * - /encode accepts STAFF_KEY (sets `staff` cookie) or ADMIN_KEY (sets `admin` cookie).
 * Includes timing-safe comparison and per-IP brute-force throttling.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ ok: false, error: "Invalid form submission" }, { status: 400 });
  }

  const rawNext = String(form.get("next") ?? "/admin");
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/admin";

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return Response.redirect(new URL(`${next}?bad=rate`, url.origin), 303);
  }

  const key = String(form.get("key") ?? "").trim();
  const adminKey = process.env.ADMIN_KEY ?? "";
  const staffKey = process.env.STAFF_KEY ?? "";
  const isEncode = next.startsWith("/encode");

  const matchedAdmin = adminKey !== "" && safeEqual(key, adminKey);
  const matchedStaff = isEncode && staffKey !== "" && safeEqual(key, staffKey);

  if (!matchedAdmin && !matchedStaff) {
    recordLoginFailure(ip);
    return Response.redirect(new URL(`${next}?bad=1`, url.origin), 303);
  }

  clearLoginFailures(ip);

  const secure = url.protocol === "https:" ? "; Secure" : "";
  const res = new Response(null, {
    status: 303,
    headers: { Location: new URL(next, url.origin).toString() },
  });

  if (matchedAdmin) {
    res.headers.append(
      "Set-Cookie",
      `admin=${encodeURIComponent(adminKey)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${secure}`,
    );
  } else if (matchedStaff) {
    res.headers.append(
      "Set-Cookie",
      `staff=${encodeURIComponent(staffKey)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${secure}`,
    );
  }
  return res;
}
