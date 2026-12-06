import assert from "node:assert/strict";
import {
  buildStandings,
  buildResults,
  pointsFor,
  type ResultRow,
  type School,
} from "./standings";

const SCHOOLS: School[] = [
  ["ASCOT", "Aurora State College of Technology"],
  ["BASC", "Bulacan Agricultural State College"],
  ["BPSU", "Bataan Peninsula State University"],
  ["BULSU", "Bulacan State University"],
  ["CLSU", "Central Luzon State University"],
  ["NAAP", "National Aviation Academy of the Philippines"],
  ["NEUST", "Nueva Ecija University of Science and Technology"],
  ["PMMA", "Philippine Merchant Marine Academy"],
  ["PRMSU", "President Ramon Magsaysay State University"],
  ["PSAU", "Pampanga State Agricultural University"],
  ["PSU", "Pampanga State University"],
  ["TAU", "Tarlac Agricultural University"],
  ["TSU", "Tarlac State University"],
].map(([code, name]) => ({ code, name }));

const r = (
  competition: string,
  school: string,
  rank: number,
  opts: Partial<ResultRow> = {},
): ResultRow => ({
  competition,
  cluster: "Dance",
  scale: "default",
  school,
  rank,
  entry: "",
  pointsOverride: null,
  published: true,
  at: null,
  derived: false,
  ...opts,
});

const at = (s: ReturnType<typeof buildStandings>, code: string) =>
  s.find((x) => x.school === code)!;

let passed = 0;
const check = (label: string, fn: () => void) => {
  fn();
  passed++;
  console.log("  ok  " + label);
};

console.log("points (manual, general guidelines item 15)");

check("10/8/6/4/2 for places 1 to 5", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => pointsFor(n)), [10, 8, 6, 4, 2]);
});

check("1 point for 6th through 13th", () => {
  for (let n = 6; n <= 13; n++) assert.equal(pointsFor(n), 1, `rank ${n}`);
});

check("nothing beyond 13th or below 1st", () => {
  assert.equal(pointsFor(14), 0);
  assert.equal(pointsFor(0), 0);
  assert.equal(pointsFor(NaN), 0);
});

check("talent competition uses 5/4/3/2/1 and no participation point", () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => pointsFor(n, "talent")), [5, 4, 3, 2, 1]);
  assert.equal(pointsFor(6, "talent"), 0);
});

console.log("standings");

check("all 13 member institutions appear, unscored at zero", () => {
  const s = buildStandings([r("A", "CLSU", 1)], SCHOOLS);
  assert.equal(s.length, 13);
  assert.equal(at(s, "ASCOT").points, 0);
});

check("participation placements score but stay off the podium counts", () => {
  const s = buildStandings([r("A", "TAU", 9), r("A", "PMMA", 13)], SCHOOLS);
  assert.equal(at(s, "TAU").points, 1);
  assert.equal(at(s, "TAU").participations, 1);
  assert.deepEqual(at(s, "TAU").medals, [0, 0, 0, 0, 0]);
  assert.equal(at(s, "PMMA").points, 1);
});

check("tied first: both take 10, next awarded place is third", () => {
  const s = buildStandings([r("A", "CLSU", 1), r("A", "NEUST", 1), r("A", "TSU", 3)], SCHOOLS);
  assert.equal(at(s, "CLSU").points, 10);
  assert.equal(at(s, "NEUST").points, 10);
  assert.equal(at(s, "TSU").points, 6);
});

check("equal points broken by more first places", () => {
  // CLSU 10 + 2 = 12 with one 1st; NEUST 8 + 2 + 2 = 12 with none
  const s = buildStandings(
    [r("A", "CLSU", 1), r("B", "CLSU", 5), r("C", "NEUST", 2), r("D", "NEUST", 5), r("E", "NEUST", 5)],
    SCHOOLS,
  );
  assert.equal(at(s, "CLSU").points, 12);
  assert.equal(at(s, "NEUST").points, 12);
  assert.ok(at(s, "CLSU").position < at(s, "NEUST").position);
});

check("identical points and podium profile share a position, next is skipped", () => {
  const s = buildStandings(
    [r("A", "NEUST", 2), r("B", "NEUST", 2), r("C", "TSU", 2), r("D", "TSU", 2), r("E", "CLSU", 1), r("F", "CLSU", 4)],
    SCHOOLS,
  );
  assert.equal(at(s, "NEUST").position, 1);
  assert.equal(at(s, "TSU").position, 1);
  assert.equal(at(s, "CLSU").position, 3, "position 2 must be skipped");
});

check("talent competition points land in the overall tally at the lower scale", () => {
  const s = buildStandings(
    [r("Mr. and Ms. CAASUC 3 (Talent)", "CLSU", 1, { scale: "talent" })],
    SCHOOLS,
  );
  assert.equal(at(s, "CLSU").points, 5);
  assert.deepEqual(at(s, "CLSU").medals, [1, 0, 0, 0, 0]);
});

check("a points override wins over both scales", () => {
  const s = buildStandings([r("Special award", "BASC", 1, { pointsOverride: 3 })], SCHOOLS);
  assert.equal(at(s, "BASC").points, 3);
});

check("unpublished rows are excluded", () => {
  const s = buildStandings([r("A", "CLSU", 1, { published: false }), r("A", "NEUST", 2)], SCHOOLS);
  assert.equal(at(s, "CLSU").points, 0);
  assert.equal(at(s, "NEUST").points, 8);
});

check("invalid ranks and unknown schools score nothing", () => {
  const s = buildStandings(
    [r("A", "CLSU", 0), r("A", "CLSU", 14), r("A", "CLSU", NaN), r("A", "WRONG", 1)],
    SCHOOLS,
  );
  assert.equal(s.reduce((a, b) => a + b.points, 0), 0);
});

console.log("results by competition");

check("only the announced top five are listed, sorted by rank", () => {
  const res = buildResults(
    [r("Folk Dance", "TSU", 3), r("Folk Dance", "CLSU", 1), r("Folk Dance", "NEUST", 1), r("Folk Dance", "TAU", 8)],
    SCHOOLS,
  );
  assert.equal(res.length, 1);
  assert.deepEqual(res[0].places.map((p) => p.rank), [1, 1, 3], "8th place must not be listed");
  assert.equal(res[0].places[0].points, 10);
});

check("unpublished results never reach the payload", () => {
  assert.equal(buildResults([r("Folk Dance", "CLSU", 1, { published: false })], SCHOOLS).length, 0);
});

console.log(`\n${passed} checks passed`);
