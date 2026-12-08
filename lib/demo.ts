import type { SheetData } from "./sheets";

/**
 * Fixture data for DEMO_MODE=1. Lets you show the board to the committee
 * before the real spreadsheet exists. Never used when DEMO_MODE is unset.
 */
export function demoSheet(): SheetData {
  let seq = 60;
  const schools = [
    ["ASCOT", "Aurora State College of Technology"],
    ["BASC", "Bulacan Agricultural State College"],
    ["BPSU", "Bataan Peninsula State University"],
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
    cluster: string,
    school: string,
    rank: number,
    entry = "",
    scale: "default" | "talent" = "default",
  ) => ({
    competition,
    cluster,
    scale,
    school,
    rank,
    entry,
    pointsOverride: null,
    published: true,
    derived: false,
    at: new Date(Date.now() - (seq -= 7) * 60_000).toISOString(),
  });

  const rows = [
    r("Folk Dance", "Dance", "CLSU", 1, "CLSU Rondalla Dancers"),
    r("Folk Dance", "Dance", "NEUST", 2, "NEUST Folkloric"),
    r("Folk Dance", "Dance", "TSU", 3),
    r("Folk Dance", "Dance", "PSU", 4),
    r("Folk Dance", "Dance", "TAU", 5),
    r("Contemporary Dance", "Dance", "NEUST", 1, "NEUST Danza"),
    r("Contemporary Dance", "Dance", "CLSU", 2),
    r("Contemporary Dance", "Dance", "BPSU", 3),
    r("Chorale", "Music", "CLSU", 1, "CLSU Maestro Singers"),
    r("Chorale", "Music", "TSU", 1, "TSU Harana"),
    r("Chorale", "Music", "PRMSU", 3),
    r("Kundiman", "Music", "PSAU", 1),
    r("Kundiman", "Music", "CLSU", 2),
    r("Kundiman", "Music", "NEUST", 3),
    r("Essay Writing", "Literary Arts", "TSU", 1),
    r("Essay Writing", "Literary Arts", "BASC", 2),
    r("Essay Writing", "Literary Arts", "CLSU", 3),
    r("On-the-Spot Poster Making", "Visual Arts", "NEUST", 1),
    r("On-the-Spot Poster Making", "Visual Arts", "PMMA", 2),
    r("On-the-Spot Poster Making", "Visual Arts", "NAAP", 3),
    r("Radio Drama", "Dramatic Arts", "CLSU", 1, "CLSU Teatro"),
    r("Radio Drama", "Dramatic Arts", "NEUST", 2),
    r("Radio Drama", "Dramatic Arts", "PSU", 3),
    r("Radio Drama", "Dramatic Arts", "ASCOT", 9),
    r("Mr. and Ms. CAASUC 3 (Talent Competition)", "Special Category", "NEUST", 1, "", "talent"),
    r("Mr. and Ms. CAASUC 3 (Talent Competition)", "Special Category", "CLSU", 2, "", "talent"),
  ];

  return {
    schools,
    competitions: [
      { name: "Folk Dance", cluster: "Dance", scale: "default", schedule: "Dec 8" },
      { name: "Contemporary Dance", cluster: "Dance", scale: "default", schedule: "Dec 8" },
      { name: "Chorale", cluster: "Music", scale: "default", schedule: "Dec 9" },
      { name: "Kundiman", cluster: "Music", scale: "default", schedule: "Dec 8" },
      { name: "Essay Writing", cluster: "Literary Arts", scale: "default", schedule: "Dec 7" },
      { name: "On-the-Spot Poster Making", cluster: "Visual Arts", scale: "default", schedule: "Dec 8" },
      { name: "Radio Drama", cluster: "Dramatic Arts", scale: "default", schedule: "Dec 9" },
      { name: "Mr. and Ms. CAASUC 3 (Talent Competition)", cluster: "Special Category", scale: "talent", schedule: "Dec 8" },
    ],
    rows,
    news: [],
    warnings: ['Row 14: unknown school "BULSU"'],
    counts: { published: rows.length },
  };
}
