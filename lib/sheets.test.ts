import assert from "node:assert/strict";
import { parseSheet } from "./sheets";
import { buildStandings, buildResults } from "./standings";

const SCHOOLS = [
  ["CLSU", "Central Luzon State University"],
  ["NEUST", "Nueva Ecija University of Science and Technology"],
  ["TSU", "Tarlac State University"],
];
const COMPS = [
  ["C1", "Dance", "Folk Dance", "Dec 8", "done", ""],
  ["C2", "Music", "Kundiman", "Dec 8", "pending", ""],
  ["C3", "Special Category", "Mr. and Ms. CAASUC 3 (Talent)", "Dec 8", "pending", "talent"],
];

let passed = 0;
const check = (label: string, fn: () => void) => { fn(); passed++; console.log("  ok  " + label); };

console.log("sheet parsing");

check("clean rows parse and carry their cluster", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "Sinagtala", true, "ana", "F-001"],
    ["", "Folk Dance", "NEUST", 2, "", true, "ana", "F-001"],
  ]);
  assert.equal(out.warnings.length, 0);
  assert.equal(out.rows.length, 2);
  assert.equal(out.rows[0].cluster, "Dance");
  assert.equal(out.counts.published, 2);
});

check("a stray-space / lower-case code is normalised, not dropped", () => {
  const out = parseSheet(SCHOOLS, COMPS, [["", "Folk Dance", "  clsu ", 1, "", true, "", ""]]);
  assert.equal(out.warnings.length, 0);
  assert.equal(out.rows[0].school, "CLSU");
});

check("an unknown school warns with the real row number and scores nothing", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
    ["", "Folk Dance", "BULSU", 2, "", true, "", ""],
  ]);
  assert.equal(out.rows.length, 1);
  assert.match(out.warnings[0], /^Row 3: unknown school/);
});

check("rank 9 is a valid participation placement", () => {
  const out = parseSheet(SCHOOLS, COMPS, [["", "Folk Dance", "CLSU", 9, "", true, "", ""]]);
  assert.equal(out.warnings.length, 0);
  assert.equal(out.rows[0].rank, 9);
});

check("a rank past 13 warns rather than silently scoring", () => {
  const out = parseSheet(SCHOOLS, COMPS, [["", "Folk Dance", "CLSU", 14, "", true, "", ""]]);
  assert.equal(out.rows.length, 0);
  assert.match(out.warnings[0], /rank must be 1-13/);
});

check("the talent competition carries its own scale through", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Mr. and Ms. CAASUC 3 (Talent)", "CLSU", 1, "", true, "", ""],
  ]);
  assert.equal(out.rows[0].scale, "talent");
  assert.equal(buildStandings(out.rows, out.schools).find((x) => x.school === "CLSU")!.points, 5);
});

check("a points override in column I is read", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", "", 3],
  ]);
  assert.equal(out.rows[0].pointsOverride, 3);
});

check("a competition missing from COMPETITIONS warns but still scores", () => {
  const out = parseSheet(SCHOOLS, COMPS, [["", "Street Dance", "CLSU", 1, "", true, "", ""]]);
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].cluster, "Uncategorised");
  assert.match(out.warnings[0], /not in the COMPETITIONS tab/);
});

check("one school may legitimately take two places in one competition", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "Soloist A", true, "", ""],
    ["", "Folk Dance", "CLSU", 3, "Soloist B", true, "", ""],
  ]);
  assert.equal(out.warnings.length, 0);
  assert.equal(out.rows.length, 2);
  assert.equal(buildStandings(out.rows, out.schools).find((x) => x.school === "CLSU")!.points, 16);
});

check("an exact repeat is dropped, not double-scored", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
  ]);
  assert.equal(out.rows.length, 1, "the repeat must not be kept");
  assert.match(out.warnings.join(" "), /duplicate of an earlier row/);
  const s = buildStandings(out.rows, out.schools);
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 10, "must not be 20");
  assert.deepEqual(s.find((x) => x.school === "CLSU")!.medals, [1, 0, 0, 0, 0]);
});

console.log("participation points derived from COMPETITIONS");

const COMPS_P = [
  ["C1", "Dance", "Folk Dance", "Dec 8", "done", "", "ALL"],
  ["C2", "Music", "Kundiman", "Dec 8", "pending", "", "CLSU, TSU"],
  ["C3", "Special Category", "Mr. and Ms. CAASUC 3 (Talent)", "Dec 8", "pending", "talent", "ALL"],
];

check("every listed participant without a placement earns one point", () => {
  const out = parseSheet(SCHOOLS, COMPS_P, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
    ["", "Folk Dance", "NEUST", 2, "", true, "", ""],
  ]);
  const s = buildStandings(out.rows, out.schools);
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 10);
  assert.equal(s.find((x) => x.school === "TSU")!.points, 1, "TSU competed but did not place");
  assert.equal(s.find((x) => x.school === "TSU")!.participations, 1);
});

check("a named participant list only awards the schools named", () => {
  const out = parseSheet(SCHOOLS, COMPS_P, [["", "Kundiman", "CLSU", 1, "", true, "", ""]]);
  const s = buildStandings(out.rows, out.schools);
  assert.equal(s.find((x) => x.school === "TSU")!.points, 1);
  assert.equal(s.find((x) => x.school === "NEUST")!.points, 0, "not in the participant list");
});

check("no participation points before the competition has a published result", () => {
  const out = parseSheet(SCHOOLS, COMPS_P, [["", "Folk Dance", "CLSU", 1, "", false, "", ""]]);
  assert.equal(buildStandings(out.rows, out.schools).every((x) => x.points === 0), true);
});

check("talent competition never derives participation rows", () => {
  const out = parseSheet(SCHOOLS, COMPS_P, [
    ["", "Mr. and Ms. CAASUC 3 (Talent)", "CLSU", 1, "", true, "", ""],
  ]);
  const s = buildStandings(out.rows, out.schools);
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 5);
  assert.equal(s.find((x) => x.school === "NEUST")!.points, 0);
  assert.equal(s.find((x) => x.school === "NEUST")!.participations, 0);
});

check("an explicit low rank is kept instead of being derived twice", () => {
  const out = parseSheet(SCHOOLS, COMPS_P, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
    ["", "Folk Dance", "TSU", 9, "", true, "", ""],
  ]);
  const tsu = out.rows.filter((r) => r.school === "TSU" && r.competition === "Folk Dance");
  assert.equal(tsu.length, 1);
  assert.equal(tsu[0].rank, 9);
  assert.equal(tsu[0].derived, false);
});

check("blank rows are skipped silently", () => {
  const out = parseSheet(SCHOOLS, COMPS, [[], ["", "", "", "", "", ""], ["", "Folk Dance", "CLSU", 1, "", true, "", ""]]);
  assert.equal(out.warnings.length, 0);
  assert.equal(out.rows.length, 1);
});

check("unchecked publish box keeps a result out of the public payload", () => {
  const out = parseSheet(SCHOOLS, COMPS, [["", "Folk Dance", "CLSU", 1, "", false, "", ""]]);
  assert.equal(out.counts.published, 0);
  assert.equal(buildResults(out.rows, out.schools).length, 0);
  assert.equal(buildStandings(out.rows, out.schools).every((s) => s.points === 0), true);
});

check("end to end: published rows reach the standings", () => {
  const out = parseSheet(SCHOOLS, COMPS, [
    ["", "Folk Dance", "CLSU", 1, "", true, "", ""],
    ["", "Folk Dance", "NEUST", 1, "", true, "", ""],
    ["", "Vocal Solo (Kundiman)", "TSU", 3, "", true, "", ""],
  ]);
  const s = buildStandings(out.rows, out.schools);
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 10);
  assert.equal(s.find((x) => x.school === "NEUST")!.points, 10);
  assert.equal(s.find((x) => x.school === "TSU")!.position, 3, "tied firsts must skip position 2");
  assert.equal(buildResults(out.rows, out.schools).length, 2);
});

check("combined pageant and talent events split into 4 individual events", () => {
  const splitComps = [
    ["C25", "Special Category", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "Dec 8", "pending", "talent", ""],
    ["C30", "Special Category", "Mr. and Ms. CAASUC 3 Coronation Night", "Dec 9", "pending", "", "ALL"],
  ];
  const out = parseSheet(SCHOOLS, splitComps, [
    ["", "Mr. CAASUC 3 2026", "CLSU", 1, "Candidate A", true, "", ""],
    ["", "Ms. CAASUC 3 2026", "NEUST", 1, "Candidate B", true, "", ""],
    ["", "Mr. CAASUC 3 2026 (Talent Competition)", "TSU", 1, "Candidate C", true, "", ""],
    ["", "Ms. CAASUC 3 2026 (Talent Competition)", "CLSU", 2, "Candidate D", true, "", ""],
  ]);
  assert.equal(out.warnings.length, 0);
  assert.deepEqual(
    out.competitions.map((c) => c.name),
    [
      "Mr. CAASUC 3 2026 (Talent Competition)",
      "Ms. CAASUC 3 2026 (Talent Competition)",
      "Mr. CAASUC 3 2026",
      "Ms. CAASUC 3 2026",
    ],
  );
  const s = buildStandings(out.rows, out.schools);
  // CLSU: 10 (Mr 1st) + 1 (Ms derived part) + 4 (Ms Talent 2nd) = 15
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 15);
  // NEUST: 1 (Mr derived part) + 10 (Ms 1st) = 11
  assert.equal(s.find((x) => x.school === "NEUST")!.points, 11);
  // TSU: 1 (Mr derived part) + 1 (Ms derived part) + 5 (Mr Talent 1st) = 7
  assert.equal(s.find((x) => x.school === "TSU")!.points, 7);
});

check("combined sheet rows with Mr./Ms. prefixes normalize into 4 individual events", () => {
  const splitComps = [
    ["C25", "Special Category", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "Dec 8", "pending", "talent", ""],
    ["C30", "Special Category", "Mr. and Ms. CAASUC 3 Coronation Night", "Dec 9", "pending", "", "ALL"],
  ];
  const out = parseSheet(SCHOOLS, splitComps, [
    ["", "Mr. and Ms. CAASUC 3 Coronation Night", "CLSU", 1, "Mr. CAASUC 3: Candidate A", true, "", ""],
    ["", "Mr. and Ms. CAASUC 3 Coronation Night", "NEUST", 2, "Mr. CAASUC 3: Candidate B", true, "", ""],
    ["", "Mr. and Ms. CAASUC 3 Coronation Night", "NEUST", 9, "Ms. CAASUC 3: Candidate C", true, "", "", 8],
    ["", "Mr. and Ms. CAASUC 3 Coronation Night", "TSU", 8, "Ms. CAASUC 3: Candidate D", true, "", "", 10],
    ["", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "CLSU", 1, "Mr. Talent: Candidate A", true, "", ""],
    ["", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "TSU", 6, "Mr. Talent: Participant (6th–11th)", true, "", "", 1],
    ["", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "NEUST", 8, "Ms. Talent: Candidate C", true, "", "", 5],
    ["", "Mr. and Ms. CAASUC 3 2026 (Talent Competition)", "TSU", 7, "Ms. Talent: Participant (6th–11th)", true, "", "", 1],
  ]);
  assert.equal(out.warnings.length, 0);
  const res = buildResults(out.rows, out.schools);
  assert.equal(res.length, 4);
  const msCor = res.find((r) => r.competition === "Ms. CAASUC 3 2026")!;
  assert.equal(msCor.places[0].rank, 1);
  assert.equal(msCor.places[0].school, "TSU");
  assert.equal(msCor.places[0].entry, "Candidate D");
  assert.equal(msCor.places[0].points, 10);
  assert.equal(msCor.places[1].rank, 2);
  assert.equal(msCor.places[1].school, "NEUST");
  assert.equal(msCor.places[1].entry, "Candidate C");
  assert.equal(msCor.places[1].points, 8);
  const s = buildStandings(out.rows, out.schools);
  // CLSU: 10 (Mr 1st) + 1 (Ms derived) + 5 (Mr Talent 1st) = 16
  assert.equal(s.find((x) => x.school === "CLSU")!.points, 16);
  // NEUST: 8 (Mr 2nd) + 8 (Ms 2nd) + 5 (Ms Talent 1st) = 21
  assert.equal(s.find((x) => x.school === "NEUST")!.points, 21);
  // TSU: 1 (Mr derived) + 10 (Ms 1st) + 1 (Mr Talent part) + 1 (Ms Talent part) = 13
  assert.equal(s.find((x) => x.school === "TSU")!.points, 13);
});

console.log(`\n${passed} checks passed`);
