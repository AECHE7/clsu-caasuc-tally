import { cookies } from "next/headers";
import { readSheet } from "@/lib/sheets.server";

export const dynamic = "force-dynamic";

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ bad?: string }>;
}) {
  const { bad } = await searchParams;
  const store = await cookies();
  const expected = process.env.ADMIN_KEY ?? "";
  const authed = expected !== "" && store.get("admin")?.value === expected;

  if (!authed) {
    return (
      <div className="wrap" style={{ maxWidth: 420 }}>
        <header className="masthead">
          <div className="eyebrow">Restricted</div>
          <h1>Tabulation checks</h1>
        </header>
        {bad && <div className="notice">That passphrase was not accepted.</div>}
        <form method="post" action="/api/admin-login">
          <p className="sub">Enter the admin passphrase.</p>
          <input type="password" name="key" autoFocus />
          <p>
            <button type="submit" style={{ marginTop: 12 }}>
              Open
            </button>
          </p>
        </form>
      </div>
    );
  }

  let warnings: string[] = [];
  let counts = { published: 0 };
  let failure: string | null = null;
  try {
    const sheet = await readSheet("admin");
    warnings = sheet.warnings;
    counts = sheet.counts;
  } catch (e) {
    failure = e instanceof Error ? e.message : "Unknown error";
  }

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="eyebrow">Restricted</div>
        <h1>Tabulation checks</h1>
        <div className="meta">
          <span>{counts.published} published rows</span>
          <span>{warnings.length} warnings</span>
          <a href="/">Public view</a>
        </div>
      </header>

      {failure && (
        <div className="notice">
          <strong>Could not read the sheet.</strong> {failure}
        </div>
      )}

      {!failure && warnings.length === 0 && (
        <p className="sub">No problems found in the RESULTS tab.</p>
      )}

      {warnings.length > 0 && (
        <>
          <p className="sub">
            Each line names the real spreadsheet row. These rows are not being
            scored until they are fixed.
          </p>
          <div className="comp">
            {warnings.map((w, i) => (
              <div className="place" key={i}>
                <span>{w}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <footer>
        This page reads the sheet directly and is never cached. Keep it off the
        projector.
      </footer>
    </div>
  );
}
