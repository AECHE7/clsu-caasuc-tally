// Pure scoring logic. No I/O, no framework. Unit-tested in standings.test.ts.
//
// Rules transcribed from the FINAL CAASUC 3 OPERATIONAL MANUAL 2026,
// "General Guidelines" item 15:
//
//   10 points - 1st place      4 points - 4th place
//    8 points - 2nd place      2 points - 5th place
//    6 points - 3rd place      1 point  - 6th to 13th place
//
// The manual applies this "in all contest categories" with ONE documented
// exception: the Mr. and Ms. CAASUC 3 Talent Competition, where
// "a corresponding point of 5, 4, 3, 2, 1 to the 1st, 2nd, 3rd, 4th and 5th
// placers shall be added to the overall points of SUC winners in the overall
// tally". Mark that competition with scale "talent" in the COMPETITIONS tab.
//
// The manual declares the top five per event and gives every other competing
// SUC a participation point, so with 13 member institutions a rank may run
// from 1 to 13.
//
// NOT IN THE MANUAL: any tie-break for the overall tally. The ordering below
// (points, then most 1sts, then 2nds, ...) is an ASSUMPTION carried over from
// the sibling NCR festival system. Confirm it with the Board of Management
// before the awarding on 9 December.

export const POINTS_DEFAULT = [10, 8, 6, 4, 2] as const; // ranks 1-5
export const POINTS_TALENT = [5, 4, 3, 2, 1] as const; // ranks 1-5, talent only
export const POINTS_PARTICIPATION = 1; // ranks 6-13, default scale only
export const MAX_RANK = 13;
export const PODIUM = 5; // places that are announced and tracked individually

export type Scale = "default" | "talent";

export function pointsFor(rank: number, scale: Scale = "default"): number {
  if (!Number.isInteger(rank) || rank < 1 || rank > MAX_RANK) return 0;
  const table = scale === "talent" ? POINTS_TALENT : POINTS_DEFAULT;
  if (rank <= table.length) return table[rank - 1];
  // The manual grants participation points under the main scale only; it says
  // nothing about 6th place and below in the talent competition.
  return scale === "talent" ? 0 : POINTS_PARTICIPATION;
}

export type ResultRow = {
  rowNumber?: number; // exact spreadsheet row in RESULTS (2..600)
  competition: string;
  cluster: string;
  scale: Scale;
  school: string; // canonical code, e.g. "CLSU"
  rank: number; // 1..13
  entry: string; // performer or group name, optional
  pointsOverride: number | null; // escape hatch for a one-off special award
  published: boolean;
  at: string | null; // ISO timestamp from column A, drives the "latest" feed
  derived: boolean; // true for participation points inferred from COMPETITIONS
};

export type Standing = {
  position: number; // 1, 2, 2, 4 ... gaps on ties
  school: string;
  name: string;
  logoUrl?: string | null;
  points: number;
  medals: number[]; // [firsts, seconds, thirds, fourths, fifths]
  participations: number; // finishes from 6th to 13th
  entries: number; // placements counted in total
};

export type School = { code: string; name: string; logoUrl?: string | null };

/** Points and place counts, then standings order and rank-with-gaps. */
export function buildStandings(rows: ResultRow[], schools: School[]): Standing[] {
  const acc = new Map(
    schools.map((s) => [
      s.code,
      {
        name: s.name,
        logoUrl: s.logoUrl ?? null,
        points: 0,
        medals: [0, 0, 0, 0, 0],
        participations: 0,
        entries: 0,
      },
    ]),
  );

  for (const r of rows) {
    if (!r.published) continue; // publish gate
    if (!Number.isInteger(r.rank) || r.rank < 1 || r.rank > MAX_RANK) continue;
    const a = acc.get(r.school);
    if (!a) continue; // unknown code: warned about upstream, never scored
    a.points += r.pointsOverride ?? pointsFor(r.rank, r.scale);
    if (r.rank <= PODIUM) a.medals[r.rank - 1] += 1;
    else a.participations += 1;
    a.entries += 1;
  }

  const rows2 = [...acc].map(([school, a]) => ({ school, ...a }));

  // Tie-break key: points, then firsts, seconds, thirds, fourths, fifths.
  // See the header note - this chain is an assumption, not manual text.
  const key = (x: (typeof rows2)[number]) => [x.points, ...x.medals];
  const tied = (x: (typeof rows2)[number], y: (typeof rows2)[number]) =>
    key(x).every((v, i) => v === key(y)[i]);

  rows2.sort((x, y) => {
    const kx = key(x);
    const ky = key(y);
    for (let i = 0; i < kx.length; i++) if (ky[i] !== kx[i]) return ky[i] - kx[i];
    return x.school.localeCompare(y.school); // display stability only
  });

  let position = 0;
  return rows2.map((row, i) => {
    if (i === 0 || !tied(rows2[i - 1], row)) position = i + 1;
    return { position, ...row };
  });
}

export type CompetitionResult = {
  competition: string;
  cluster: string;
  announcedAt: string | null; // newest timestamp among its published rows
  places: {
    rank: number;
    school: string;
    name: string;
    logoUrl?: string | null;
    entry: string;
    points: number;
  }[];
};

/**
 * Published results grouped by competition. Only the announced top five are
 * shown - participation placements carry points but are not read out, and
 * listing every school in every event would bury the result.
 */
export function buildResults(rows: ResultRow[], schools: School[]): CompetitionResult[] {
  const byCode = new Map(schools.map((s) => [s.code, s]));
  const byComp = new Map<string, CompetitionResult>();

  for (const r of rows) {
    if (!r.published) continue;
    if (!Number.isInteger(r.rank) || r.rank < 1 || r.rank > PODIUM) continue;
    const schoolMeta = byCode.get(r.school);
    if (!schoolMeta) continue;
    let c = byComp.get(r.competition);
    if (!c) {
      c = { competition: r.competition, cluster: r.cluster, announcedAt: null, places: [] };
      byComp.set(r.competition, c);
    }
    if (r.at && (!c.announcedAt || r.at > c.announcedAt)) c.announcedAt = r.at;
    c.places.push({
      rank: r.rank,
      school: r.school,
      name: schoolMeta.name,
      logoUrl: schoolMeta.logoUrl ?? null,
      entry: r.entry,
      points: r.pointsOverride ?? pointsFor(r.rank, r.scale),
    });
  }

  for (const c of byComp.values()) {
    c.places.sort((a, b) => a.rank - b.rank || a.school.localeCompare(b.school));
  }

  return [...byComp.values()].sort(
    (a, b) =>
      a.cluster.localeCompare(b.cluster) || a.competition.localeCompare(b.competition),
  );
}

export type ClusterLeader = {
  cluster: string;
  eventsPublished: number;
  leader: { school: string; name: string; logoUrl?: string | null; points: number } | null;
};

/** Computes the leading university in each published art cluster (Dance, Music, etc.). */
export function buildClusterLeaders(results: CompetitionResult[]): ClusterLeader[] {
  const map = new Map<
    string,
    {
      eventsPublished: number;
      scores: Map<string, { school: string; name: string; logoUrl?: string | null; points: number }>;
    }
  >();

  for (const c of results) {
    let entry = map.get(c.cluster);
    if (!entry) {
      entry = { eventsPublished: 0, scores: new Map() };
      map.set(c.cluster, entry);
    }
    entry.eventsPublished += 1;
    for (const p of c.places) {
      const prev = entry.scores.get(p.school) ?? {
        school: p.school,
        name: p.name,
        logoUrl: p.logoUrl ?? null,
        points: 0,
      };
      prev.points += p.points;
      entry.scores.set(p.school, prev);
    }
  }

  return [...map.entries()]
    .map(([cluster, data]) => {
      const sorted = [...data.scores.values()].sort(
        (a, b) => b.points - a.points || a.school.localeCompare(b.school),
      );
      return {
        cluster,
        eventsPublished: data.eventsPublished,
        leader: sorted[0] ?? null,
      };
    })
    .sort((a, b) => a.cluster.localeCompare(b.cluster));
}
