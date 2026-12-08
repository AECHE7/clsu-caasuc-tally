import type { Metadata } from "next";
import { cookies } from "next/headers";
import { checkAuthCookies } from "@/lib/auth.server";
import { readSheet } from "@/lib/sheets.server";
import BrandLogo from "@/components/BrandLogo";
import EncodeForm from "@/components/EncodeForm";
import NewsPostForm from "@/components/NewsPostForm";
import StaffLoginCard from "@/components/StaffLoginCard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Restricted Portal · CAASUC 3 RCAF 2026",
  robots: { index: false, follow: false },
};

export default async function EncodePage({
  searchParams,
}: {
  searchParams: Promise<{ bad?: string }>;
}) {
  const { bad } = await searchParams;
  const store = await cookies();
  const { isAdmin, isStaff } = checkAuthCookies(store);
  const authed = isAdmin || isStaff;

  if (!authed) {
    return (
      <StaffLoginCard
        nextPath="/encode"
        eyebrow="CAASUC 3 RCAF 2026 · Staff Portal"
        title="Result Encoder Sign-In"
        subtitle="Enter the designated tabulation staff password to encode and publish competition results."
        buttonLabel="Sign in to Encoder →"
        bad={bad ?? false}
      />
    );
  }

  let schools = [] as Awaited<ReturnType<typeof readSheet>>["schools"];
  let competitions = [] as Awaited<ReturnType<typeof readSheet>>["competitions"];
  let existingRows = [] as Awaited<ReturnType<typeof readSheet>>["rows"];
  let existingNews = [] as Awaited<ReturnType<typeof readSheet>>["news"];
  let initialIncoming: string | null = null;
  let failure: string | null = null;
  try {
    const sheet = await readSheet("admin");
    schools = sheet.schools;
    competitions = sheet.competitions;
    existingRows = sheet.rows;
    existingNews = sheet.news;
    initialIncoming = sheet.incomingEvent;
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
              <div className="eyebrow">
                CAASUC 3 · {isAdmin ? "Admin" : "Staff"} Portal
              </div>
              <h1>Encode Competition Results</h1>
            </div>
          </div>
          <div className="header-actions">
            <a className="icon-btn" href="/guide">
              Staff guide &amp; PDF
            </a>
            {isAdmin && (
              <a className="icon-btn" href="/admin">
                QA checks
              </a>
            )}
            <a className="icon-btn" href="/">
              Public board →
            </a>
            <form method="post" action="/api/admin-logout" style={{ margin: 0 }}>
              <input type="hidden" name="next" value="/encode" />
              <button type="submit" className="icon-btn">
                Sign out
              </button>
            </form>
          </div>
        </div>
        <p className="dates">
          Pick a category and event, enter the top placements, and submit straight to the
          live sheet. Points are calculated for you.
        </p>
      </header>

      {failure ? (
        <div className="notice err-notice">
          <strong>Could not load sheet metadata.</strong> {failure}
        </div>
      ) : (
        <>
          <EncodeForm
            schools={schools}
            competitions={competitions}
            existingRows={existingRows}
            initialIncoming={initialIncoming}
          />
          <NewsPostForm existingNews={existingNews} />
        </>
      )}
    </div>
  );
}
