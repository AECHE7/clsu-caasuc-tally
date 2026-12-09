"use client";

import "./guide.css";
import { useEffect, useState } from "react";
import BrandLogo from "@/components/BrandLogo";
import {
  IconArrowLeft,
  IconArrowRight,
  IconChevronDown,
  IconDownload,
  IconPause,
  IconPlay,
} from "@/components/Icons";

const DEMO_STEPS = [
  {
    num: 1,
    title: "Sign in to /encode",
    caption: "Open /encode on your phone or laptop and enter the designated staff password.",
    screenTitle: "Staff Portal Sign-In",
    lines: [
      { k: "URL", v: "clsu-caasuc-tally.vercel.app/encode", tone: "muted" },
      { k: "Password", v: "•••••••• (assigned by CAO)", tone: "gold" },
      { k: "Action", v: "Tap 'Sign in to Encoder →'", tone: "live" },
    ],
  },
  {
    num: 2,
    title: "Pick Category & Event",
    caption: "Choose the Category first — the Competition dropdown filters automatically and shows the scoring scale.",
    screenTitle: "1 · Select Category & Competition",
    lines: [
      { k: "Category", v: "Dance ▾", tone: "ink" },
      { k: "Competition", v: "Folk Dance ▾", tone: "ink" },
      { k: "Scale", v: "Standard · 10 / 8 / 6 / 4 / 2 · +1 (6th–12th)", tone: "gold" },
    ],
  },
  {
    num: 3,
    title: "Enter Winners & Ties",
    caption: "Pick each university and optional title won. For ties, set both to #1 and skip #2 → next is #3.",
    screenTitle: "2 · Enter Winners (Auto-Calculated)",
    lines: [
      { k: "#1", v: "CLSU — Maglalatik   (+10 pts)", tone: "gold" },
      { k: "#1", v: "TSU — Sayaw sa Bangko   (+10 pts)", tone: "gold" },
      { k: "#3", v: "NEUST — Binasuan   (+6 pts)", tone: "ink" },
    ],
  },
  {
    num: 4,
    title: "Check Readback & Submit",
    caption: "Confirm the Readback total, type your initials & form number, then tap 'Review & submit' once.",
    screenTitle: "3 · Audit & Publish",
    lines: [
      { k: "Readback", v: "3 placements · tie at #1 · 26 pts", tone: "live" },
      { k: "Audit", v: "Encoded by: N. Gadiano · Form: TAB-014", tone: "muted" },
      { k: "Publish", v: "☑ Publish immediately → Written!", tone: "live" },
    ],
  },
  {
    num: 5,
    title: "Fix Typos via Retract",
    caption: "Never re-submit on top of a typo! Use 'Already Encoded' to Retract the wrong row or Publish a Draft.",
    screenTitle: "Already Encoded for Folk Dance",
    lines: [
      { k: "Row 2", v: "#1 CLSU · LIVE   [Unpublish] [Retract]", tone: "live" },
      { k: "Row 3", v: "#1 TSU · DRAFT   [Publish] [Retract]", tone: "gold" },
      { k: "Rule", v: "Retract wrong row first → then re-encode", tone: "muted" },
    ],
  },
  {
    num: 6,
    title: "Verify on Board & QA",
    caption: "Published results go live within 30–60 seconds. Check /admin after each block for 0 warnings.",
    screenTitle: "Live Verification",
    lines: [
      { k: "Public Board", v: "Updates automatically in 30–60s", tone: "live" },
      { k: "Projector", v: "/display refreshes every 60s (F11)", tone: "ink" },
      { k: "QA Check", v: "/admin → 0 warnings · All clear", tone: "live" },
    ],
  },
];

const QA_CHECKS = [
  "Holding the official Board of Judges signed tabulation sheet before ticking Publish",
  "Confirmed the competition name, cluster, and scoring scale (Standard vs Talent)",
  "Verified tie-skip numbering (two #1s → next winner is #3, not #2)",
  "Readback banner shows 0 blocking errors (no duplicate school + rank)",
  "Entered encoder initials and official Form No. for audit trail",
  "Confirmed /admin QA page reports 0 warnings after the competition block",
];

const FAQS = [
  {
    q: "I just submitted — why isn't it on the public board yet?",
    a: "Normal! The Vercel edge cache refreshes every 30–60 seconds to protect Google Sheets from crowd traffic. Also confirm 'Publish immediately' was ticked (Draft rows stay hidden until published).",
  },
  {
    q: "Do I need to enter rows for 6th to 12th place participation points?",
    a: "No. Every competing SUC listed in the COMPETITIONS tab automatically receives 1 participation point as soon as the event has at least one published result.",
  },
  {
    q: "Can one university win two places in the same competition?",
    a: "Yes, for solo events with multiple entries (e.g., #1 and #3). The encoder shows a confirmation note and allows different ranks, while blocking exact duplicate (school + rank) entries.",
  },
  {
    q: "I made a typo after submitting — how do I fix it?",
    a: "Open /encode, select that competition, find the row under 'Already Encoded', tap Retract to clear it cleanly, and then submit the corrected placement.",
  },
  {
    q: "What if the venue Wi-Fi drops while submitting?",
    a: "Wait while the button says 'Sending…'. If it changes to 'Failed — retry', check 'Already Encoded' after refreshing to be sure it didn't land before retrying. Duplicate (school, rank) rows are blocked server-side.",
  },
  {
    q: "How do we display the tally on the hall projector?",
    a: "Open /display on the projector laptop and press F11 for fullscreen. It displays all 12 SUCs, a live QR code for the audience, and auto-reloads every 30 minutes to prevent freezes.",
  },
];

export default function GuidePage() {
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [checked, setChecked] = useState<boolean[]>(() => QA_CHECKS.map(() => false));
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setStepIdx((prev) => (prev + 1) % DEMO_STEPS.length);
    }, 4500);
    return () => clearInterval(t);
  }, [playing]);

  const step = DEMO_STEPS[stepIdx];
  const doneCount = checked.filter(Boolean).length;

  const toggleCheck = (i: number) => {
    setChecked((prev) => prev.map((v, idx) => (idx === i ? !v : v)));
  };

  return (
    <div className="wrap">
      <header className="masthead">
        <div className="masthead-top">
          <div className="brand-lockup">
            <BrandLogo size={48} />
            <div>
              <div className="eyebrow">CLSU Cultural Affairs Office · Staff Manual</div>
              <h1>Encoding Walkthrough &amp; QA Guide</h1>
            </div>
          </div>
          <div className="header-actions">
            <a className="icon-btn" href="/encode">
              Open Encoder →
            </a>
            <a className="icon-btn" href="/">
              Public board
            </a>
          </div>
        </div>
        <p className="dates">
          Mobile-first pocket manual, interactive step-by-step demo, and pre-publish QA checklist
          for the CAASUC 3 RCAF 2026 Tabulation Committee.
        </p>

        <div className="guide-cta-row">
          <a
            href="/CAASUC-3-Staff-Guide.pdf"
            download="CAASUC-3-Staff-Guide.pdf"
            className="primary-link"
          >
            <IconDownload size={14} />
            <span>Download Mobile PDF Manual (A5)</span>
          </a>
          <a href="/encode" className="icon-btn">
            Go to Staff Encoder (/encode)
          </a>
          <a href="/admin" className="icon-btn">
            Tabulation QA (/admin)
          </a>
        </div>
      </header>

      {/* Interactive Animated Video-Style Walkthrough Player */}
      <section className="guide-section">
        <div className="section-head" style={{ marginTop: 8 }}>
          <h2>Interactive Demo Walkthrough</h2>
          <div className="demo-controls">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPlaying((p) => !p)}
            >
              {playing ? <IconPause size={13} /> : <IconPlay size={13} />}
              <span>{playing ? "Pause" : "Play"}</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setPlaying(false);
                setStepIdx((prev) => (prev - 1 + DEMO_STEPS.length) % DEMO_STEPS.length);
              }}
            >
              <IconArrowLeft size={13} />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setPlaying(false);
                setStepIdx((prev) => (prev + 1) % DEMO_STEPS.length);
              }}
            >
              <span>Next</span>
              <IconArrowRight size={13} />
            </button>
          </div>
        </div>
        <p className="sub">
          Tap any step below or press Play to watch the full encoding workflow from sign-in to live verification.
        </p>

        <div className="demo-player">
          <div className="demo-steps-bar">
            {DEMO_STEPS.map((s, idx) => (
              <button
                key={s.num}
                type="button"
                className={"demo-pill" + (idx === stepIdx ? " active" : "")}
                onClick={() => {
                  setPlaying(false);
                  setStepIdx(idx);
                }}
              >
                <span className="demo-pill-num">{s.num}</span>
                <span>{s.title}</span>
              </button>
            ))}
          </div>

          <div className="demo-stage" key={step.num}>
            <div className="demo-stage-head">
              <span className="pill">
                Step {step.num} of {DEMO_STEPS.length}
              </span>
              <h3>{step.title}</h3>
              <p>{step.caption}</p>
            </div>

            <div className="demo-phone">
              <div className="demo-phone-bar">
                <span className="demo-dot" />
                <span>{step.screenTitle}</span>
              </div>
              <div className="demo-phone-body">
                {step.lines.map((l, i) => (
                  <div className="demo-line" key={i}>
                    <span className="demo-k">{l.k}</span>
                    <span className={"demo-v tone-" + l.tone}>{l.v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="festival-progress" style={{ marginTop: 12 }}>
            <div
              className="festival-progress-fill"
              style={{ width: `${Math.round(((stepIdx + 1) / DEMO_STEPS.length) * 100)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Interactive Pre-Publish QA Checklist */}
      <section className="guide-section">
        <div className="section-head">
          <h2>Pre-Publish QA Checklist</h2>
          <span className="badge">
            <span className="dot" />
            {doneCount} / {QA_CHECKS.length} verified
          </span>
        </div>
        <p className="sub">
          Tap each item before publishing a competition block to prevent double-counts or wrong rankings.
        </p>

        <div className="qa-checklist">
          {QA_CHECKS.map((item, idx) => (
            <label
              key={idx}
              className={"qa-check-row" + (checked[idx] ? " done" : "")}
            >
              <input
                type="checkbox"
                checked={checked[idx]}
                onChange={() => toggleCheck(idx)}
              />
              <span>{item}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Staff Q&A & Troubleshooting */}
      <section className="guide-section">
        <div className="section-head">
          <h2>Staff Q&amp;A &amp; Troubleshooting</h2>
        </div>
        <p className="sub">Quick answers for common situations during live events.</p>

        <div className="faq-list">
          {FAQS.map((f, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div className="faq-card" key={idx}>
                <button
                  type="button"
                  className="faq-q"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                >
                  <span>{f.q}</span>
                  <span className={"chev" + (isOpen ? " open" : "")}>
                    <IconChevronDown size={14} />
                  </span>
                </button>
                {isOpen && <div className="faq-a">{f.a}</div>}
              </div>
            );
          })}
        </div>
      </section>

      <footer>
        <div>
          CAASUC 3 RCAF 2026 · CLSU Cultural Affairs Office · Staff Operations Guide
        </div>
        <div className="footer-links">
          <a href="/CAASUC-3-Staff-Guide.pdf" download>
            Download PDF Manual
          </a>
          <span>·</span>
          <a href="/encode">Staff Encoder</a>
          <span>·</span>
          <a href="/admin">Tabulation QA</a>
          <span>·</span>
          <a href="/">Public Tally</a>
        </div>
      </footer>
    </div>
  );
}
