import { MASCOT_MONIKER } from "@/components/MascotSprite";

export type ArcadeGameId = "dash" | "catch" | "match";

export type BadgeDef = {
  id: string;
  name: string;
  desc: string;
  tier: "bronze" | "silver" | "gold" | "legend";
  shortIcon: string;
};

export const ARCADE_BADGES: BadgeDef[] = [
  {
    id: "first_run",
    name: "Rookie Delegate",
    desc: "Finish your first arcade run",
    tier: "bronze",
    shortIcon: "1ST",
  },
  {
    id: "gold_rush",
    name: "Gold Rush",
    desc: "Collect 10+ Gold medals in one run",
    tier: "gold",
    shortIcon: "10G",
  },
  {
    id: "combo_king",
    name: "Unstoppable Streak",
    desc: "Hit a 10x medal combo",
    tier: "silver",
    shortIcon: "10X",
  },
  {
    id: "stage_acrobat",
    name: "Stage Acrobat",
    desc: "Score 150+ in Medal Dash",
    tier: "silver",
    shortIcon: "HOP",
  },
  {
    id: "quick_hands",
    name: "Quick Hands",
    desc: "Score 200+ in Trophy Catch",
    tier: "silver",
    shortIcon: "CAT",
  },
  {
    id: "memory_ace",
    name: "Memory Ace",
    desc: "Score 300+ in Mascot Match",
    tier: "silver",
    shortIcon: "MEM",
  },
  {
    id: "suc_pride",
    name: "SUC Pride",
    desc: "Score 250+ repping your SUC",
    tier: "gold",
    shortIcon: "SUC",
  },
  {
    id: "festival_legend",
    name: "Festival Legend",
    desc: "Break 500+ points in a single run",
    tier: "legend",
    shortIcon: "500",
  },
  {
    id: "all_star",
    name: "All-Star Roster",
    desc: "Play with 3+ different SUC mascots",
    tier: "gold",
    shortIcon: "3★",
  },
];

export const SUC_CODES = Object.keys(MASCOT_MONIKER);

export const SUC_COLORS: Record<string, string> = {
  CLSU: "#22c55e",
  NEUST: "#f59e0b",
  PSAU: "#84cc16",
  BASC: "#f43f5e",
  TSU: "#f97316",
  BPSU: "#ef4444",
  PRMSU: "#3b82f6",
  PSU: "#eab308",
  ASCOT: "#14b8a6",
  TAU: "#38bdf8",
  NAAP: "#22d3ee",
  PMMA: "#60a5fa",
};

export type ArcadeProfile = {
  playerName: string;
  school: string;
  bestScores: Record<ArcadeGameId, number>;
  badges: string[];
  schoolsPlayed: string[];
  totalRuns: number;
};

export type RunSummary = {
  game: ArcadeGameId;
  school: string;
  score: number;
  golds: number;
  silvers: number;
  bronzes: number;
  maxCombo: number;
  isNewBest: boolean;
  newBadges: BadgeDef[];
};

const STORAGE_KEY = "caasuc3_arcade_profile_v1";

export const DEFAULT_PROFILE: ArcadeProfile = {
  playerName: "",
  school: "CLSU",
  bestScores: { dash: 0, catch: 0, match: 0 },
  badges: [],
  schoolsPlayed: [],
  totalRuns: 0,
};

export function loadArcadeProfile(): ArcadeProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const pinned = localStorage.getItem("caasuc3_pinned_school");
      return {
        ...DEFAULT_PROFILE,
        school: pinned && MASCOT_MONIKER[pinned] ? pinned : "CLSU",
      };
    }
    const parsed = JSON.parse(raw) as Partial<ArcadeProfile>;
    return {
      playerName: typeof parsed.playerName === "string" ? parsed.playerName : "",
      school:
        parsed.school && MASCOT_MONIKER[parsed.school] ? parsed.school : "CLSU",
      bestScores: {
        dash: Number(parsed.bestScores?.dash) || 0,
        catch: Number(parsed.bestScores?.catch) || 0,
        match: Number(parsed.bestScores?.match) || 0,
      },
      badges: Array.isArray(parsed.badges) ? parsed.badges : [],
      schoolsPlayed: Array.isArray(parsed.schoolsPlayed) ? parsed.schoolsPlayed : [],
      totalRuns: Number(parsed.totalRuns) || 0,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveArcadeProfile(profile: ArcadeProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* ignore storage quota */
  }
}

export function getRankTier(score: number): { label: string; color: string } {
  if (score >= 500) return { label: "GRAND CHAMPION", color: "#facc15" };
  if (score >= 300) return { label: "GOLD MEDALIST", color: "#fbbf24" };
  if (score >= 150) return { label: "SILVER CONTENDER", color: "#cbd5e1" };
  if (score >= 60) return { label: "BRONZE FINALIST", color: "#f59e0b" };
  return { label: "FESTIVAL DELEGATE", color: "#60a5fa" };
}

export function evaluateRun(
  profile: ArcadeProfile,
  run: Omit<RunSummary, "isNewBest" | "newBadges">,
): { updated: ArcadeProfile; summary: RunSummary } {
  const prevBest = profile.bestScores[run.game] || 0;
  const isNewBest = run.score > prevBest;
  const schoolsPlayed = profile.schoolsPlayed.includes(run.school)
    ? profile.schoolsPlayed
    : [...profile.schoolsPlayed, run.school];

  const unlocked = new Set(profile.badges);
  const newlyUnlocked: BadgeDef[] = [];

  const grant = (id: string) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      const def = ARCADE_BADGES.find((b) => b.id === id);
      if (def) newlyUnlocked.push(def);
    }
  };

  grant("first_run");
  if (run.golds >= 10) grant("gold_rush");
  if (run.maxCombo >= 10) grant("combo_king");
  if (run.game === "dash" && run.score >= 150) grant("stage_acrobat");
  if (run.game === "catch" && run.score >= 200) grant("quick_hands");
  if (run.game === "match" && run.score >= 300) grant("memory_ace");
  if (run.score >= 250) grant("suc_pride");
  if (run.score >= 500) grant("festival_legend");
  if (schoolsPlayed.length >= 3) grant("all_star");

  const updated: ArcadeProfile = {
    ...profile,
    school: run.school,
    bestScores: {
      ...profile.bestScores,
      [run.game]: Math.max(prevBest, run.score),
    },
    badges: Array.from(unlocked),
    schoolsPlayed,
    totalRuns: profile.totalRuns + 1,
  };

  saveArcadeProfile(updated);

  return {
    updated,
    summary: {
      ...run,
      isNewBest,
      newBadges: newlyUnlocked,
    },
  };
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export type ShareStanding = {
  position: number;
  points: number;
  golds: number;
  silvers: number;
  bronzes: number;
};

/**
 * Generates a crisp 1080x1350 social-media-ready score card PNG (IG / FB Story / Post)
 * with player name, 32-bit SUC mascot, school moniker, official CAASUC 3 standing,
 * score, rank tier, and earned badges.
 */
export async function generateShareCardBlob(opts: {
  playerName: string;
  school: string;
  game: ArcadeGameId;
  score: number;
  bestScore: number;
  golds: number;
  maxCombo: number;
  badges: string[];
  standing?: ShareStanding | null;
}): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const accent = SUC_COLORS[opts.school] ?? "#f59e0b";
  const moniker = MASCOT_MONIKER[opts.school] ?? opts.school;
  const tier = getRankTier(opts.score);
  const gameTitle =
    opts.game === "dash"
      ? "MEDAL DASH"
      : opts.game === "catch"
        ? "TROPHY CATCH"
        : "MASCOT MATCH";
  const displayName = opts.playerName.trim() || "CAASUC 3 Delegate";

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#0b1220");
  bg.addColorStop(0.55, "#111b2e");
  bg.addColorStop(1, "#090f1a");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle ambient glow behind mascot
  const glow = ctx.createRadialGradient(W / 2, 430, 30, W / 2, 430, 360);
  glow.addColorStop(0, accent + "55");
  glow.addColorStop(0.6, accent + "18");
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 80, W, 720);

  // Outer card frame
  drawRoundedRect(ctx, 42, 42, W - 84, H - 84, 36);
  ctx.strokeStyle = accent + "70";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Top Header pill
  drawRoundedRect(ctx, 290, 84, 500, 56, 28);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.fillStyle = "#facc15";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CAASUC 3 RCAF 2026 · FAN ARCADE", W / 2, 121);

  // Game title
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 28px system-ui, -apple-system, sans-serif";
  ctx.fillText(gameTitle, W / 2, 192);

  // Mascot sprite
  const mascotImg = await loadImg(`/mascots/${opts.school}.png`);
  if (mascotImg) {
    // Pedestal ring
    ctx.beginPath();
    ctx.ellipse(W / 2, 575, 165, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = accent + "33";
    ctx.fill();
    ctx.strokeStyle = accent + "88";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.drawImage(mascotImg, W / 2 - 175, 235, 350, 350);
  }

  // Player Name
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 54px system-ui, -apple-system, sans-serif";
  ctx.fillText(displayName.slice(0, 22), W / 2, 668);

  // SUC + Moniker
  ctx.fillStyle = accent;
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(`${opts.school} · ${moniker.toUpperCase()}`, W / 2, 718);

  // Rank Tier badge
  drawRoundedRect(ctx, W / 2 - 210, 744, 420, 50, 25);
  ctx.fillStyle = tier.color + "26";
  ctx.fill();
  ctx.strokeStyle = tier.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = tier.color;
  ctx.font = "800 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(tier.label, W / 2, 777);

  // Official CAASUC 3 Standing strip (live from standings!)
  if (opts.standing && opts.standing.points > 0) {
    drawRoundedRect(ctx, 96, 810, W - 192, 54, 16);
    ctx.fillStyle = accent + "22";
    ctx.fill();
    ctx.strokeStyle = accent + "80";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      `OFFICIAL CAASUC 3 STANDING: #${opts.standing.position} · ${opts.standing.points} PTS (${opts.standing.golds}G ${opts.standing.silvers}S ${opts.standing.bronzes}B)`,
      W / 2,
      845,
    );
  }

  // Score Box
  const scoreTop = opts.standing && opts.standing.points > 0 ? 880 : 836;
  const scoreH = opts.standing && opts.standing.points > 0 ? 168 : 196;
  drawRoundedRect(ctx, 96, scoreTop, W - 192, scoreH, 26);
  ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Score Columns
  const cols = [
    { label: "FINAL SCORE", val: String(opts.score), color: "#facc15" },
    { label: "PERSONAL BEST", val: String(Math.max(opts.score, opts.bestScore)), color: "#ffffff" },
    {
      label: opts.game === "match" ? "PAIRS / COMBO" : "GOLD / COMBO",
      val: `${opts.golds}${opts.game === "match" ? "P" : "G"} · ${opts.maxCombo}x`,
      color: "#4ade80",
    },
  ];
  cols.forEach((c, idx) => {
    const cx = 96 + ((W - 192) / 3) * (idx + 0.5);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 20px system-ui, -apple-system, sans-serif";
    ctx.fillText(c.label, cx, scoreTop + 50);
    ctx.fillStyle = c.color;
    ctx.font = "800 52px system-ui, -apple-system, sans-serif";
    ctx.fillText(c.val, cx, scoreTop + 126);
  });

  // Earned Badges Section
  const earnedDefs = ARCADE_BADGES.filter((b) => opts.badges.includes(b.id)).slice(0, 6);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `ACHIEVEMENT BADGES (${opts.badges.length}/${ARCADE_BADGES.length})`,
    W / 2,
    1088,
  );

  if (earnedDefs.length > 0) {
    const pillW = 280;
    const pillH = 54;
    const gap = 20;
    const perRow = Math.min(3, earnedDefs.length);
    earnedDefs.forEach((b, i) => {
      const row = Math.floor(i / 3);
      const col = i % 3;
      const rowCount = row === 0 ? perRow : earnedDefs.length - 3;
      const rowW = rowCount * pillW + (rowCount - 1) * gap;
      const x = (W - rowW) / 2 + col * (pillW + gap);
      const y = 1112 + row * (pillH + 16);

      drawRoundedRect(ctx, x, y, pillW, pillH, 16);
      ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "700 20px system-ui, -apple-system, sans-serif";
      ctx.fillText(`${b.shortIcon} · ${b.name}`, x + pillW / 2, y + 34);
    });
  } else {
    ctx.fillStyle = "#64748b";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Play more runs to unlock festival badges!", W / 2, 1146);
  }

  // Footer URL
  ctx.fillStyle = "#64748b";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("Live Medal Tally & Arcade · clsu-caasuc-tally.vercel.app/arcade", W / 2, 1278);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
}


/* ---------- Zero-Asset Retro Chiptune Web Audio SFX ---------- */
let audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type SfxKind = "jump" | "medal" | "fever" | "hit" | "flip" | "match" | "win";

export function playArcadeSfx(kind: SfxKind, enabled: boolean) {
  if (!enabled) return;
  const ctx = getAudioCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const tone = (
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType = "triangle",
    delay = 0,
    gainPeak = 0.09,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur);
    }
    gain.gain.setValueAtTime(0.001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (kind) {
    case "jump":
      tone(290, 580, 0.11, "square", 0, 0.05);
      break;
    case "medal":
      tone(660, 880, 0.09, "triangle", 0, 0.08);
      tone(990, 1180, 0.11, "triangle", 0.06, 0.07);
      break;
    case "fever":
      tone(523, 659, 0.09, "square", 0, 0.06);
      tone(659, 784, 0.09, "square", 0.07, 0.06);
      tone(1046, 1318, 0.16, "square", 0.14, 0.07);
      break;
    case "hit":
      tone(210, 75, 0.22, "sawtooth", 0, 0.08);
      break;
    case "flip":
      tone(420, 520, 0.06, "triangle", 0, 0.05);
      break;
    case "match":
      tone(587, 880, 0.1, "triangle", 0, 0.08);
      tone(880, 1175, 0.14, "triangle", 0.08, 0.08);
      break;
    case "win":
      tone(523, 523, 0.1, "triangle", 0, 0.08);
      tone(659, 659, 0.1, "triangle", 0.09, 0.08);
      tone(784, 784, 0.1, "triangle", 0.18, 0.08);
      tone(1046, 1046, 0.24, "triangle", 0.27, 0.09);
      break;
  }
}
