export const runtime = "nodejs";

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const rawNext = String(form?.get("next") ?? "/encode");
  const next = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/encode";
  const url = new URL(req.url);
  const secure = url.protocol === "https:" ? "; Secure" : "";

  const res = new Response(null, {
    status: 303,
    headers: { Location: new URL(next, url.origin).toString() },
  });
  res.headers.append("Set-Cookie", `admin=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
  res.headers.append("Set-Cookie", `staff=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`);
  return res;
}
