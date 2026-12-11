import type { ResultRow, School, Scale } from "./standings";
import { MAX_RANK } from "./standings";

/**
 * The backend is a Google Apps Script web app bound to the tally spreadsheet.
 * It returns the three tabs almost verbatim; everything below validates and
 * shapes them. Nothing here ever runs in the browser — the script URL and its
 * token must stay server-side.
 */

/** Trim and upper-case. This is what stops " clsu " from silently vanishing. */
const norm = (v: unknown) => String(v ?? "").trim().toUpperCase();
const text = (v: unknown) => String(v ?? "").trim();

/** A Sheets checkbox arrives as a real boolean through Apps Script. */
const bool = (v: unknown) => v === true || norm(v) === "TRUE";

type ScriptPayload = {
  ok: boolean;
  error?: string;
  updatedAt?: string;
  schools?: unknown[][];
  competitions?: unknown[][];
  results?: unknown[][];
};

export type CompetitionMeta = {
  name: string;
  cluster: string;
  scale: Scale;
  schedule: string;
  participants?: string[];
};

export type NewsItem = {
  rowNumber?: number;
  at: string | null;
  title: string;
  summary: string;
  url: string | null;
  imageUrl: string | null;
  source: string;
  published: boolean;
};

export type SheetData = {
  schools: School[];
  competitions: CompetitionMeta[];
  rows: ResultRow[];
  news: NewsItem[];
  warnings: string[];
  counts: { published: number };
};

export function parseSheet(
  schoolRows: unknown[][],
  competitionRows: unknown[][],
  resultRows: unknown[][],
  newsRows: unknown[][] = [],
): SheetData {

  const schools: School[] = schoolRows
    .map((r) => ({
      code: norm(r[0]),
      name: text(r[1]) || norm(r[0]),
      logoUrl: text(r[3]) || null,
    }))
    .filter((s) => s.code);
  const valid = new Set(schools.map((s) => s.code));

  // competition name -> { cluster, scale, participants }
  const existingCompNames = new Set(
    competitionRows.map((c) => norm(c[2])).filter(Boolean),
  );
  const SPLIT_PAGEANT_MAP: Record<string, string[]> = {
    "MR. AND MS. CAASUC 3 2026 (TALENT COMPETITION)": [
      "Mr. CAASUC 3 2026 (Talent Competition)",
      "Ms. CAASUC 3 2026 (Talent Competition)",
    ],
    "MR. AND MS. CAASUC 3 CORONATION NIGHT": [
      "Mr. CAASUC 3 2026",
      "Ms. CAASUC 3 2026",
    ],
  };

  const competitions: CompetitionMeta[] = [];
  const compOf = new Map<
    string,
    { name: string; cluster: string; scale: Scale; participants: string[] }
  >();
  for (const c of competitionRows) {
    const id = text(c[0]);
    const name = text(c[2]);
    if (!name) continue;
    const cluster = text(c[1]) || "Uncategorised";
    const schedule = text(c[3]);
    const scale: Scale = norm(c[5]) === "TALENT" ? "talent" : "default";
    const raw = norm(c[6]);
    const participants =
      raw === "ALL"
        ? schools.map((s) => s.code)
        : raw
          ? raw.split(",").map((x) => x.trim()).filter(Boolean)
          : [];

    const splitTargets = SPLIT_PAGEANT_MAP[name.toUpperCase()];
    const shouldSplit =
      Boolean(splitTargets) &&
      splitTargets.every((target) => !existingCompNames.has(target.toUpperCase()));

    const namesToRegister = shouldSplit ? splitTargets : [name];
    for (const regName of namesToRegister) {
      compOf.set(regName.toUpperCase(), {
        name: regName,
        cluster,
        scale,
        participants,
      });
      // Skip footer note rows that have no competition ID in column A
      if (id) {
        competitions.push({ name: regName, cluster, scale, schedule, participants });
      }
    }
  }

  const warnings: string[] = [];
  const seen = new Set<string>();
  const rows: ResultRow[] = [];
  let published = 0;

  for (let i = 0; i < resultRows.length; i++) {
    const r = resultRows[i];
    const line = i + 2; // the real spreadsheet row, so a warning is actionable
    const at = text(r?.[0]) || null;
    let competition = text(r?.[1]);
    const school = norm(r?.[2]);
    let rank = Number(r?.[3]);
    let entry = text(r?.[4]);
    const isPublished = bool(r?.[5]);
    const overrideRaw = r?.[8];
    let pointsOverride =
      overrideRaw === "" || overrideRaw === undefined || overrideRaw === null
        ? null
        : Number(overrideRaw);

    if (!competition && !school) continue; // genuinely blank row

    const compUpper = competition.toUpperCase();
    if (compUpper === "MR. AND MS. CAASUC 3 CORONATION NIGHT") {
      if (/^Mr\.\s*CAASUC\s*3\s*:/i.test(entry)) {
        competition = "Mr. CAASUC 3 2026";
        entry = entry.replace(/^Mr\.\s*CAASUC\s*3\s*:\s*/i, "").trim();
      } else if (/^Ms\.\s*CAASUC\s*3\s*:/i.test(entry)) {
        competition = "Ms. CAASUC 3 2026";
        entry = entry.replace(/^Ms\.\s*CAASUC\s*3\s*:\s*/i, "").trim();
        if (Number.isInteger(rank) && rank >= 8 && rank <= 12) {
          rank = rank - 7;
          pointsOverride = null;
        }
      }
    } else if (compUpper === "MR. AND MS. CAASUC 3 2026 (TALENT COMPETITION)") {
      if (/^Mr\.\s*Talent\s*:/i.test(entry)) {
        competition = "Mr. CAASUC 3 2026 (Talent Competition)";
        entry = entry.replace(/^Mr\.\s*Talent\s*:\s*/i, "").trim();
      } else if (/^Ms\.\s*Talent\s*:/i.test(entry)) {
        competition = "Ms. CAASUC 3 2026 (Talent Competition)";
        entry = entry.replace(/^Ms\.\s*Talent\s*:\s*/i, "").trim();
        if (Number.isInteger(rank) && rank >= 8 && rank <= 12) {
          rank = rank - 7;
          pointsOverride = null;
        } else if (rank === 7) {
          rank = 6;
        }
      }
    }

    if (!competition) {
      warnings.push(`Row ${line}: missing competition`);
      continue;
    }
    if (!valid.has(school)) {
      warnings.push(`Row ${line}: unknown school ${JSON.stringify(text(r?.[2]))}`);
      continue;
    }
    if (!Number.isInteger(rank) || rank < 1 || rank > MAX_RANK) {
      warnings.push(`Row ${line}: rank must be 1-${MAX_RANK}, got ${JSON.stringify(r?.[3])}`);
      continue;
    }
    if (!compOf.has(competition.toUpperCase())) {
      warnings.push(`Row ${line}: "${competition}" is not in the COMPETITIONS tab`);
    }
    if (pointsOverride !== null && !Number.isFinite(pointsOverride)) {
      warnings.push(`Row ${line}: points override is not a number`);
    }

    // A school may legitimately take two places in one competition (two
    // soloists), so the key includes the rank. An exact repeat is a double
    // entry or a retried submit, and must NOT be scored twice.
    const key = `${competition.toUpperCase()}|${school}|${rank}`;
    if (seen.has(key)) {
      warnings.push(
        `Row ${line}: duplicate of an earlier row (${school}, rank ${rank}, "${competition}") - not counted`,
      );
      continue;
    }
    seen.add(key);

    if (isPublished) published++;
    const meta = compOf.get(competition.toUpperCase());
    rows.push({
      rowNumber: line,
      competition,
      cluster: meta?.cluster ?? "Uncategorised",
      scale: meta?.scale ?? "default",
      school,
      rank,
      entry,
      pointsOverride: Number.isFinite(pointsOverride as number)
        ? (pointsOverride as number)
        : null,
      published: isPublished,
      at,
      derived: false,
    });
  }

  // Participation points: the manual gives 1 point to 6th-13th place, which
  // means knowing who COMPETED, not just who placed. Rather than hand-enter a
  // row per school per event (30 x 13 = 390 rows), the COMPETITIONS tab carries
  // a `participants` column - comma-separated codes, or ALL - and the rows are
  // derived here. An explicitly entered rank always wins over a derived one.
  const placedBy = new Map<string, Set<string>>();
  const publishedComps = new Set<string>();
  for (const r of rows) {
    const k = r.competition.toUpperCase();
    if (!placedBy.has(k)) placedBy.set(k, new Set());
    placedBy.get(k)!.add(r.school);
    if (r.published) publishedComps.add(k);
  }

  for (const [k, meta] of compOf) {
    if (!meta.participants.length) continue;
    // The manual grants participation points under the main scale only, not
    // the talent competition. Skip deriving rank-6 rows so Part. counts stay accurate.
    if (meta.scale === "talent") continue;
    // Only award participation once the competition has a published result;
    // otherwise an unscored event would hand every school a point.
    if (!publishedComps.has(k)) continue;
    const placed = placedBy.get(k) ?? new Set<string>();
    for (const code of meta.participants) {
      if (!valid.has(code)) {
        warnings.push(`COMPETITIONS "${meta.name}": unknown participant ${JSON.stringify(code)}`);
        continue;
      }
      if (placed.has(code)) continue; // already has a real placement
      rows.push({
        competition: meta.name,
        cluster: meta.cluster,
        scale: meta.scale,
        school: code,
        rank: 6, // any rank from 6 to 13 scores the same single point
        entry: "",
        pointsOverride: null,
        published: true,
        at: null,
        derived: true,
      });
      published++;
    }
  }

  const news: NewsItem[] = [];
  for (let i = 0; i < newsRows.length; i++) {
    const n = newsRows[i];
    const title = text(n?.[1]);
    if (!title) continue;
    news.push({
      rowNumber: i + 2,
      at: text(n?.[0]) || null,
      title,
      summary: text(n?.[2]),
      url: text(n?.[3]) || null,
      imageUrl: text(n?.[4]) || null,
      source: text(n?.[5]) || "The CLSU Collegian",
      published: bool(n?.[6]),
    });
  }
  news.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));

  return { schools, competitions, rows, news, warnings, counts: { published } };
}
