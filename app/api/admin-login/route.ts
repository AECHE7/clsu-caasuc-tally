export const runtime = "nodejs";

/**
 * Minimal gate for /admin. Compares a posted passphrase against ADMIN_KEY and
 * sets an httpOnly cookie. Deliberately not a user system: there is one
 * shared key and a handful of trusted people.
 */
export async function POST(req: Request) {
  const form = await req.formData();
  const key = String(form.get("key") ?? "");
  const expected = process.env.ADMIN_KEY ?? "";

  const url = new URL(req.url);
  if (!expected || key !== expected) {
    return Response.redirect(new URL("/admin?bad=1", url.origin), 303);
  }

  const res = new Response(null, {
    status: 303,
    headers: { Location: new URL("/admin", url.origin).toString() },
  });
  res.headers.append(
    "Set-Cookie",
    `admin=${encodeURIComponent(expected)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200${
      url.protocol === "https:" ? "; Secure" : ""
    }`,
  );
  return res;
}
