import "./encode.css";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { checkAuthCookies } from "@/lib/auth.server";
import { readSheet } from "@/lib/sheets.server";
import BrandLogo from "@/components/BrandLogo";
import EncodeWorkspace from "@/components/EncodeWorkspace";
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
    <>
      <div className="encode-sticky-bar">
        <header className="encode-topbar">
          <div className="encode-brand">
            <BrandLogo size={28} />
            <div className="encode-brand-text">
              <h1>Result Encoder</h1>
              <span className="encode-role-pill">{isAdmin ? "Admin" : "Staff"}</span>
            </div>
          </div>
          <nav className="encode-nav-actions" aria-label="Staff navigation">
            <a className="encode-nav-btn" href="/">
              Board
            </a>
            {isAdmin && (
              <a className="encode-nav-btn" href="/admin">
                QA
              </a>
            )}
            <a className="encode-nav-btn" href="/guide">
              Guide
            </a>
            <form method="post" action="/api/admin-logout" style={{ margin: 0 }}>
              <input type="hidden" name="next" value="/encode" />
              <button type="submit" className="encode-nav-btn">
                Sign out
              </button>
            </form>
          </nav>
        </header>
      </div>

      <div className="wrap encode-page-wrap">
        {failure ? (
          <div className="notice err-notice">
            <strong>Could not load sheet metadata.</strong> {failure}
          </div>
        ) : (
          <EncodeWorkspace
            schools={schools}
            competitions={competitions}
            existingRows={existingRows}
            existingNews={existingNews}
            initialIncoming={initialIncoming}
          />
        )}
      </div>
    </>
  );
}
