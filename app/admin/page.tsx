import type { Metadata } from "next";
import { cookies } from "next/headers";
import { checkAuthCookies } from "@/lib/auth.server";
import { readSheet } from "@/lib/sheets.server";
import BrandLogo from "@/components/BrandLogo";
import CeremonyControls from "@/components/CeremonyControls";
import StaffLoginCard from "@/components/StaffLoginCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Restricted QA · CAASUC 3 RCAF 2026",
  robots: { index: false, follow: false },
};

export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<{ bad?: string }>;
}) {
  const { bad } = await searchParams;
  const store = await cookies();
  const { isAdmin: authed } = checkAuthCookies(store);

  if (!authed) {
    return (
      <StaffLoginCard
        nextPath="/admin"
        eyebrow="CAASUC 3 RCAF 2026 · Restricted"
        title="Tabulation QA Sign-In"
        subtitle="Enter the admin passphrase to inspect unpublished rows and spreadsheet QA warnings."
        buttonLabel="Open Tabulation QA →"
        bad={bad ?? false}
      />
    );
  }

  let warnings: string[] = [];
  let counts = { published: 0 };
  let initialBanner: string | null = null;
  let initialHold = false;
  let latencyMs: number | null = null;
  let failure: string | null = null;
  try {
    const started = Date.now();
    const sheet = await readSheet("admin");
    latencyMs = Date.now() - started;
    warnings = sheet.warnings;
    counts = sheet.counts;
    initialBanner = sheet.banner;
    initialHold = sheet.holdStandings;
  } catch (e) {
    failure = e instanceof Error ? e.message : "Unknown error";
  }

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="masthead-top">
          <div className="brand-lockup">
            <BrandLogo size={46} />
            <div>
              <div className="eyebrow">CAASUC 3 · Restricted</div>
              <h1>Tabulation checks</h1>
            </div>
          </div>
          <div className="header-actions">
            <a className="icon-btn" href="/api/admin-export" download>
              Export CSV ↓
            </a>
            <a className="icon-btn" href="/api/health" target="_blank" rel="noopener noreferrer">
              Health check ↗
            </a>
            <a className="icon-btn" href="/guide">
              Staff guide &amp; PDF
            </a>
            <a className="icon-btn" href="/encode">
              Encode results
            </a>
            <a className="icon-btn" href="/">
              Public board →
            </a>
            <form method="post" action="/api/admin-logout" style={{ margin: 0 }}>
              <input type="hidden" name="next" value="/admin" />
              <button type="submit" className="icon-btn">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <div className="meta" style={{ marginTop: 10 }}>
          <span className={"badge" + (failure ? " err" : "")}>
            <span className="dot" />
            {failure ? "Upstream error" : `${counts.published} published rows`}
          </span>
          <span>{warnings.length} warnings</span>
          {latencyMs !== null && <span>Sheet read: {latencyMs} ms</span>}
        </div>
      </header>

      {failure && (
        <div className="notice err-notice">
          <strong>Could not read the sheet.</strong> {failure}
        </div>
      )}

      {!failure && (
        <CeremonyControls initialBanner={initialBanner} initialHold={initialHold} />
      )}

      {!failure && warnings.length === 0 && (
        <div className="standby">
          <h3>No problems found</h3>
          <p>No data issues found in the RESULTS tab.</p>
        </div>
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
