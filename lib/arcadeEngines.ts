import { SUC_CODES, playArcadeSfx, type ArcadeGameId, type SfxKind } from "./arcade";
import { triggerHaptic } from "./webPlatform";

export const CANVAS_W = 640;
export const CANVAS_H = 380;
export const GROUND_Y = 324;
export const BEAT_HIT_Y = 304;
export const BEAT_LANES_X = [170, 320, 470];

export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
};

export type ShockRing = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
};

export type DashObstacle = { x: number; w: number; h: number; kind: "speaker" | "hurdle" };

export type Collectible = {
  x: number;
  y: number;
  vy: number;
  r: number;
  kind:
    | "gold"
    | "silver"
    | "bronze"
    | "torch"
    | "whistle"
    | "shield"
    | "magnet"
    | "trophy"
    | "heart";
};

export type BeatNote = {
  id: number;
  lane: 0 | 1 | 2;
  y: number;
  star: boolean;
  hit?: boolean;
};

export type FloatText = { x: number; y: number; text: string; color: string; life: number };

export type MatchCard = {
  uid: number;
  code: string;
  flipped: boolean;
  matched: boolean;
};

export type ArcadeEngineState = {
  score: number;
  golds: number;
  silvers: number;
  bronzes: number;
  combo: number;
  maxCombo: number;
  feverTimer: number;
  shieldActive: boolean;
  magnetTimer: number;
  clutch: boolean;
  timeLeft: number;
  lives: number;
  speed: number;
  elapsed: number;
  spawnTimer: number;
  itemTimer: number;
  invulnTimer: number;
  px: number;
  py: number;
  vy: number;
  jumps: number;
  targetX: number;
  squash: number;
  obstacles: DashObstacle[];
  items: Collectible[];
  notes: BeatNote[];
  nextNoteId: number;
  lanePulse: [number, number, number];
  floats: FloatText[];
  particles: Particle[];
  rings: ShockRing[];
  shakeTimer: number;
  flashTimer: number;
  flashColor: string;
  bgOffset: number;
};

export function createInitialEngineState(
  cur: ArcadeGameId,
  durationOverride?: number,
): ArcadeEngineState {
  const isDash = cur === "dash";
  const isBeat = cur === "beat";
  const startDuration = durationOverride ?? (isBeat ? 45 : 60);
  return {
    score: 0,
    golds: 0,
    silvers: 0,
    bronzes: 0,
    combo: 0,
    maxCombo: 0,
    feverTimer: 0,
    shieldActive: false,
    magnetTimer: 0,
    clutch: false,
    timeLeft: startDuration,
    lives: 3,
    speed: 255,
    elapsed: 0,
    spawnTimer: isBeat ? 0.55 : 0.9,
    itemTimer: 0.45,
    invulnTimer: 0,
    px: isDash ? 104 : CANVAS_W / 2 - 30,
    py: GROUND_Y - 58,
    vy: 0,
    jumps: 0,
    targetX: CANVAS_W / 2,
    squash: 1,
    obstacles: [],
    items: [],
    notes: [],
    nextNoteId: 1,
    lanePulse: [0, 0, 0],
    floats: [],
    particles: [],
    rings: [],
    shakeTimer: 0,
    flashTimer: 0,
    flashColor: "#ef4444",
    bgOffset: 0,
  };
}

export function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function buildMatchDeck(
  favoriteSchool: string,
  rng: () => number = Math.random,
  sharedDuelDeck = false,
): MatchCard[] {
  const chosen = sharedDuelDeck
    ? shuffleWithRng(SUC_CODES, rng).slice(0, 8)
    : [
        favoriteSchool,
        ...shuffleWithRng(
          SUC_CODES.filter((c) => c !== favoriteSchool),
          rng,
        ).slice(0, 7),
      ];
  const doubled = shuffleWithRng([...chosen, ...chosen], rng);
  return doubled.map((code, uid) => ({
    uid,
    code,
    flipped: false,
    matched: false,
  }));
}

export function spawnBurst(e: ArcadeEngineState, x: number, y: number, color: string, count = 10) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const spd = 75 + Math.random() * 165;
    e.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      color: i % 3 === 0 ? "#ffffff" : color,
      size: 3 + Math.random() * 3.5,
      life: 0.45 + Math.random() * 0.35,
    });
  }
}

export function spawnRing(e: ArcadeEngineState, x: number, y: number, color: string, maxR = 68) {
  e.rings.push({ x, y, r: 10, maxR, color, life: 0.42 });
}

export function triggerShake(e: ArcadeEngineState, dur = 0.22, flashColor?: string) {
  e.shakeTimer = Math.max(e.shakeTimer, dur);
  if (flashColor) {
    e.flashColor = flashColor;
    e.flashTimer = 0.2;
  }
}

export function stepArcadePhysics(opts: {
  e: ArcadeEngineState;
  curGame: ArcadeGameId;
  dt: number;
  rnd: () => number;
  sfxEnabled: boolean;
  isDuelRound: boolean;
  onMilestone: (combo: number) => void;
  onFinishRun: () => void;
}) {
  const { e, curGame, dt, rnd, sfxEnabled, isDuelRound, onMilestone, onFinishRun } = opts;
  const play = (kind: SfxKind) => playArcadeSfx(kind, sfxEnabled);

  e.elapsed += dt;
  e.squash += (1 - e.squash) * Math.min(1, dt * 12);
  if (e.feverTimer > 0) e.feverTimer = Math.max(0, e.feverTimer - dt);
  if (e.magnetTimer > 0) e.magnetTimer = Math.max(0, e.magnetTimer - dt);
  if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);
  for (let l = 0; l < 3; l++) {
    e.lanePulse[l] = Math.max(0, e.lanePulse[l] - dt * 5);
  }

  if (curGame === "dash") {
    if (isDuelRound) {
      e.timeLeft = Math.max(0, e.timeLeft - dt);
      if (e.timeLeft <= 0) onFinishRun();
    }
    e.speed = Math.min(475, 255 + e.elapsed * 5.2);
    e.bgOffset = (e.bgOffset + e.speed * dt) % 80;
    e.score += dt * (e.feverTimer > 0 ? 12 : 6);

    e.vy += 1550 * dt;
    e.py += e.vy * dt;
    if (e.py >= GROUND_Y - 58) {
      if (e.jumps > 0) e.squash = 0.85;
      e.py = GROUND_Y - 58;
      e.vy = 0;
      e.jumps = 0;
    }

    e.spawnTimer -= dt;
    if (e.spawnTimer <= 0) {
      const kind = rnd() > 0.45 ? "speaker" : "hurdle";
      e.obstacles.push({
        x: CANVAS_W + 30,
        w: kind === "speaker" ? 30 : 24,
        h: kind === "speaker" ? 42 : 32,
        kind,
      });
      const baseGap = Math.max(0.88, 1.55 - e.elapsed * 0.012);
      e.spawnTimer = baseGap + rnd() * 0.55;
    }

    e.itemTimer -= dt;
    if (e.itemTimer <= 0) {
      const roll = rnd();
      const kind: Collectible["kind"] =
        roll < 0.07 && !e.shieldActive
          ? "shield"
          : roll < 0.16
            ? "torch"
            : roll < 0.48
              ? "gold"
              : roll < 0.76
                ? "silver"
                : "bronze";
      e.items.push({
        x: CANVAS_W + 24,
        y: GROUND_Y - 52 - rnd() * 128,
        vy: 0,
        r: kind === "torch" || kind === "shield" ? 15 : 13,
        kind,
      });
      e.itemTimer = 0.54 + rnd() * 0.48;
    }

    const pLeft = e.px + 14;
    const pRight = e.px + 44;
    const pBot = e.py + 54;

    for (let i = e.obstacles.length - 1; i >= 0; i--) {
      const ob = e.obstacles[i];
      ob.x -= e.speed * dt;
      if (ob.x + ob.w < -20) {
        e.obstacles.splice(i, 1);
        continue;
      }
      const oTop = GROUND_Y - ob.h;
      if (
        e.invulnTimer <= 0 &&
        pRight > ob.x + 5 &&
        pLeft < ob.x + ob.w - 5 &&
        pBot > oTop + 6
      ) {
        if (e.shieldActive) {
          e.shieldActive = false;
          e.invulnTimer = 1.1;
          e.clutch = true;
          e.obstacles.splice(i, 1);
          play("shield");
          triggerHaptic("clutch");
          spawnBurst(e, e.px + 30, e.py + 28, "#38bdf8", 14);
          spawnRing(e, e.px + 30, e.py + 28, "#38bdf8", 85);
          triggerShake(e, 0.24, "#38bdf8");
          e.floats.push({
            x: e.px + 30,
            y: e.py - 10,
            text: "SHIELD SAVED!",
            color: "#38bdf8",
            life: 1.0,
          });
        } else {
          triggerShake(e, 0.32, "#ef4444");
          spawnBurst(e, e.px + 30, e.py + 28, "#ef4444", 16);
          onFinishRun();
          break;
        }
      }
    }

    for (let i = e.items.length - 1; i >= 0; i--) {
      const it = e.items[i];
      it.x -= e.speed * dt;
      if (it.x < -30) {
        e.items.splice(i, 1);
        continue;
      }
      const dx = e.px + 29 - it.x;
      const dy = e.py + 29 - it.y;
      if (dx * dx + dy * dy < (28 + it.r) * (28 + it.r)) {
        const mult = e.feverTimer > 0 ? 2 : 1;
        if (it.kind === "shield") {
          e.shieldActive = true;
          play("shield");
          triggerHaptic("clutch");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "SHIELD ON!",
            color: "#38bdf8",
            life: 0.9,
          });
        } else if (it.kind === "torch") {
          e.feverTimer = 6;
          play("fever");
          spawnBurst(e, it.x, it.y, "#f97316", 14);
          spawnRing(e, it.x, it.y, "#facc15", 82);
          triggerShake(e, 0.16, "#facc15");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "2× FEVER!",
            color: "#f97316",
            life: 0.9,
          });
        } else {
          const pts = (it.kind === "gold" ? 10 : it.kind === "silver" ? 7 : 5) * mult;
          e.score += pts;
          if (it.kind === "gold") e.golds += 1;
          if (it.kind === "silver") e.silvers += 1;
          if (it.kind === "bronze") e.bronzes += 1;
          e.combo += 1;
          if (e.combo > e.maxCombo) e.maxCombo = e.combo;
          onMilestone(e.combo);
          play("medal");
          spawnBurst(e, it.x, it.y, it.kind === "gold" ? "#facc15" : "#e2e8f0", 8);
          e.floats.push({
            x: it.x,
            y: it.y,
            text: `+${pts}`,
            color: it.kind === "gold" ? "#facc15" : "#ffffff",
            life: 0.7,
          });
        }
        e.items.splice(i, 1);
      }
    }
  } else if (curGame === "catch") {
    e.timeLeft = Math.max(0, e.timeLeft - dt);
    if (e.timeLeft <= 0) onFinishRun();
    const desiredLeft = e.targetX - 31;
    e.px += (desiredLeft - e.px) * Math.min(1, dt * 16);
    e.py = GROUND_Y - 62;

    e.itemTimer -= dt;
    if (e.itemTimer <= 0) {
      const roll = rnd();
      const kind: Collectible["kind"] =
        roll < 0.15
          ? "whistle"
          : roll < 0.21
            ? "magnet"
            : roll < 0.27
              ? "torch"
              : roll < 0.33
                ? "trophy"
                : roll < 0.37 && e.lives < 3
                  ? "heart"
                  : roll < 0.62
                    ? "gold"
                    : roll < 0.84
                      ? "silver"
                      : "bronze";
      e.items.push({
        x: 34 + rnd() * (CANVAS_W - 68),
        y: -20,
        vy: 175 + rnd() * 120 + (60 - e.timeLeft) * 2.2,
        r: kind === "whistle" ? 15 : 14,
        kind,
      });
      e.itemTimer = Math.max(0.28, 0.56 - (60 - e.timeLeft) * 0.004);
    }

    for (let i = e.items.length - 1; i >= 0; i--) {
      const it = e.items[i];
      it.y += it.vy * dt;

      if (e.magnetTimer > 0 && it.kind !== "whistle") {
        const pullX = e.px + 31 - it.x;
        const pullY = e.py + 28 - it.y;
        const dist = Math.hypot(pullX, pullY);
        if (dist < 240 && dist > 1) {
          it.x += (pullX / dist) * 320 * dt;
          it.y += (pullY / dist) * 140 * dt;
        }
      }

      if (it.y > GROUND_Y + 18) {
        if (it.kind !== "whistle") e.combo = 0;
        e.items.splice(i, 1);
        continue;
      }
      const dx = e.px + 31 - it.x;
      const dy = e.py + 31 - it.y;
      if (dx * dx + dy * dy < (32 + it.r) * (32 + it.r)) {
        if (it.kind === "whistle") {
          e.lives -= 1;
          e.combo = 0;
          e.squash = 0.78;
          play("hit");
          triggerHaptic("hit");
          triggerShake(e, 0.28, "#ef4444");
          spawnBurst(e, it.x, it.y, "#ef4444", 12);
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "FOUL!",
            color: "#ef4444",
            life: 0.85,
          });
          if (e.lives <= 0) onFinishRun();
        } else if (it.kind === "magnet") {
          e.magnetTimer = 6;
          e.clutch = true;
          play("shield");
          triggerHaptic("clutch");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "MAGNET ON!",
            color: "#c084fc",
            life: 0.9,
          });
        } else if (it.kind === "torch") {
          e.feverTimer = 6;
          play("fever");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "2× FEVER!",
            color: "#f97316",
            life: 0.9,
          });
        } else if (it.kind === "heart") {
          e.lives = Math.min(3, e.lives + 1);
          play("perfect");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: "+1 LIFE ♥",
            color: "#ec4899",
            life: 0.85,
          });
        } else {
          const comboBonus = e.combo >= 10 ? 3 : e.combo >= 5 ? 2 : 1;
          const feverMult = e.feverTimer > 0 ? 2 : 1;
          const base =
            it.kind === "trophy" ? 30 : it.kind === "gold" ? 10 : it.kind === "silver" ? 7 : 5;
          const pts = base * comboBonus * feverMult;
          e.score += pts;
          if (it.kind === "gold" || it.kind === "trophy") e.golds += 1;
          if (it.kind === "silver") e.silvers += 1;
          if (it.kind === "bronze") e.bronzes += 1;
          e.combo += 1;
          if (e.combo > e.maxCombo) e.maxCombo = e.combo;
          e.squash = 1.16;
          play(it.kind === "trophy" ? "perfect" : "medal");
          e.floats.push({
            x: it.x,
            y: it.y,
            text: `+${pts}`,
            color: it.kind === "trophy" ? "#fef08a" : "#4ade80",
            life: 0.7,
          });
        }
        e.items.splice(i, 1);
      }
    }
  } else if (curGame === "beat") {
    e.timeLeft = Math.max(0, e.timeLeft - dt);
    if (e.timeLeft <= 0) onFinishRun();

    e.spawnTimer -= dt;
    if (e.spawnTimer <= 0) {
      const lane = Math.floor(rnd() * 3) as 0 | 1 | 2;
      e.notes.push({
        id: e.nextNoteId++,
        lane,
        y: -18,
        star: rnd() < 0.2,
      });
      const pace = Math.max(0.32, 0.62 - (45 - e.timeLeft) * 0.006);
      e.spawnTimer = pace;
    }

    const noteSpeed = 235 + (45 - e.timeLeft) * 3.2;
    for (let i = e.notes.length - 1; i >= 0; i--) {
      const n = e.notes[i];
      n.y += noteSpeed * dt;
      if (n.y > BEAT_HIT_Y + 58) {
        e.combo = 0;
        e.notes.splice(i, 1);
      }
    }
  }

  for (let i = e.floats.length - 1; i >= 0; i--) {
    e.floats[i].y -= 42 * dt;
    e.floats[i].life -= dt;
    if (e.floats[i].life <= 0) e.floats.splice(i, 1);
  }

  for (let i = e.particles.length - 1; i >= 0; i--) {
    const pt = e.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 380 * dt;
    pt.life -= dt;
    if (pt.life <= 0) e.particles.splice(i, 1);
  }

  for (let i = e.rings.length - 1; i >= 0; i--) {
    const rg = e.rings[i];
    rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 11);
    rg.life -= dt;
    if (rg.life <= 0) e.rings.splice(i, 1);
  }

  if (e.shakeTimer > 0) e.shakeTimer = Math.max(0, e.shakeTimer - dt);
  if (e.flashTimer > 0) e.flashTimer = Math.max(0, e.flashTimer - dt);
}

function drawItem(ctx: CanvasRenderingContext2D, it: Collectible) {
  ctx.save();
  ctx.translate(it.x, it.y);
  if (it.kind === "torch") {
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(0, 0, it.r + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fef08a";
    ctx.beginPath();
    ctx.arc(0, -2, it.r - 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7c2d12";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("2x", 0, 4);
  } else if (it.kind === "shield") {
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(0, 0, it.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#bae6fd";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SH", 0, 4);
  } else if (it.kind === "magnet") {
    ctx.fillStyle = "#a855f7";
    ctx.beginPath();
    ctx.arc(0, 0, it.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f3e8ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("MG", 0, 4);
  } else if (it.kind === "trophy") {
    ctx.fillStyle = "#eab308";
    ctx.beginPath();
    ctx.arc(0, 0, it.r + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#422006";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("+30", 0, 4);
  } else if (it.kind === "heart") {
    ctx.fillStyle = "#ec4899";
    ctx.beginPath();
    ctx.arc(0, 0, it.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("♥", 0, 5);
  } else if (it.kind === "whistle") {
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, 0, it.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fecaca";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✕", 0, 5);
  } else {
    const fill = it.kind === "gold" ? "#facc15" : it.kind === "silver" ? "#e2e8f0" : "#fb923c";
    const rim = it.kind === "gold" ? "#ca8a04" : it.kind === "silver" ? "#64748b" : "#9a3412";
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, it.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.font = "900 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(it.kind === "gold" ? "1" : it.kind === "silver" ? "2" : "3", 0, 4);
  }
  ctx.restore();
}

export function renderArcadeScene(opts: {
  ctx: CanvasRenderingContext2D;
  e: ArcadeEngineState;
  curGame: ArcadeGameId;
  accent: string;
  isPlaying: boolean;
  now: number;
  spriteSheet: HTMLImageElement | null;
}) {
  const { ctx, e, curGame, accent, isPlaying, now, spriteSheet } = opts;
  ctx.save();
  if (e.shakeTimer > 0) {
    const mag = e.shakeTimer * 18;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, e.feverTimer > 0 ? "#2c1020" : "#081020");
  sky.addColorStop(1, e.feverTimer > 0 ? "#1a1333" : "#14223e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  const eqBars = 16;
  const barW = CANVAS_W / eqBars;
  for (let b = 0; b < eqBars; b++) {
    const speedMult = e.feverTimer > 0 ? 0.008 : 0.0038;
    const h = 14 + Math.abs(Math.sin(now * speedMult + b * 0.7)) * (e.feverTimer > 0 ? 48 : 26);
    ctx.fillStyle = e.feverTimer > 0 ? "rgba(250, 204, 21, 0.12)" : accent + "18";
    ctx.fillRect(b * barW + 4, GROUND_Y - h, barW - 8, h);
  }
  ctx.restore();

  const sweep = Math.sin(now / 900) * 38;
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(110, 0);
  ctx.lineTo(10 + sweep, GROUND_Y);
  ctx.lineTo(220 + sweep, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(CANVAS_W - 110, 0);
  ctx.lineTo(CANVAS_W - 220 - sweep, GROUND_Y);
  ctx.lineTo(CANVAS_W - 10 - sweep, GROUND_Y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (curGame === "beat") {
    const laneColors = ["#38bdf8", "#facc15", "#f43f5e"];
    BEAT_LANES_X.forEach((lx, idx) => {
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.fillRect(lx - 58, 0, 116, CANVAS_H);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - 58, 0, 116, CANVAS_H);

      const pulse = e.lanePulse[idx];
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, BEAT_HIT_Y, 26 + pulse * 8, 0, Math.PI * 2);
      ctx.fillStyle = laneColors[idx] + (pulse > 0.1 ? "55" : "1c");
      ctx.fill();
      ctx.strokeStyle = laneColors[idx];
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    });

    ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, BEAT_HIT_Y);
    ctx.lineTo(CANVAS_W - 96, BEAT_HIT_Y);
    ctx.stroke();

    for (const n of e.notes) {
      const lx = BEAT_LANES_X[n.lane];
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, n.y, n.star ? 20 : 17, 0, Math.PI * 2);
      ctx.fillStyle = n.star ? "#38bdf8" : laneColors[n.lane];
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#0b1220";
      ctx.font = "900 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(n.star ? "2×" : "♪", lx, n.y + 5);
      ctx.restore();
    }

    if (spriteSheet) {
      const fps = e.feverTimer > 0 ? 30 : isPlaying ? 20 : 12;
      const frameIdx = Math.floor((now / 1000) * fps) % 30;
      const col = frameIdx % 6;
      const row = Math.floor(frameIdx / 6);
      const fw = Math.floor(spriteSheet.naturalWidth / 6) || 160;
      const fh = Math.floor(spriteSheet.naturalHeight / 5) || 160;
      const sz = 78;
      ctx.save();
      ctx.translate(58, 220);
      ctx.scale(2 - e.squash, e.squash);
      ctx.drawImage(spriteSheet, col * fw, row * fh, fw, fh, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = "#0a0f1d";
    ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
    ctx.strokeStyle = e.feverTimer > 0 ? "#f97316" : accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(CANVAS_W, GROUND_Y);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    for (let gx = -e.bgOffset; gx < CANVAS_W; gx += 80) {
      ctx.fillRect(gx, GROUND_Y + 14, 36, 4);
    }

    for (const ob of e.obstacles) {
      const y = GROUND_Y - ob.h;
      if (ob.kind === "speaker") {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(ob.x, y, ob.w, ob.h);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2;
        ctx.strokeRect(ob.x, y, ob.w, ob.h);
        ctx.fillStyle = "#475569";
        ctx.beginPath();
        ctx.arc(ob.x + ob.w / 2, y + ob.h * 0.35, 6, 0, Math.PI * 2);
        ctx.arc(ob.x + ob.w / 2, y + ob.h * 0.72, 8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#f59e0b";
        ctx.fillRect(ob.x, y, ob.w, 8);
        ctx.fillStyle = "#cbd5e1";
        ctx.fillRect(ob.x + 3, y + 8, 4, ob.h - 8);
        ctx.fillRect(ob.x + ob.w - 7, y + 8, 4, ob.h - 8);
      }
    }

    for (const it of e.items) drawItem(ctx, it);

    const spriteSize = 66;
    const airRatio = Math.max(0.35, 1 - (GROUND_Y - 58 - e.py) / 220);

    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.beginPath();
    ctx.ellipse(
      e.px + spriteSize / 2,
      GROUND_Y + 2,
      24 * airRatio,
      6 * airRatio,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    if (e.shieldActive || e.magnetTimer > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(e.px + spriteSize / 2, e.py + spriteSize / 2, 38, 0, Math.PI * 2);
      ctx.strokeStyle = e.shieldActive ? "#38bdf8" : "#c084fc";
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(e.px + spriteSize / 2, e.py + spriteSize);
    ctx.scale(2 - e.squash, e.squash);
    if (e.feverTimer > 0) {
      ctx.shadowColor = "#facc15";
      ctx.shadowBlur = 18;
    }
    if (spriteSheet) {
      const fps = e.feverTimer > 0 ? 30 : isPlaying ? 24 : 15;
      const frameIdx = Math.floor((now / 1000) * fps) % 30;
      const col = frameIdx % 6;
      const row = Math.floor(frameIdx / 6);
      const frameW = Math.floor(spriteSheet.naturalWidth / 6) || 160;
      const frameH = Math.floor(spriteSheet.naturalHeight / 5) || 160;
      ctx.drawImage(
        spriteSheet,
        col * frameW,
        row * frameH,
        frameW,
        frameH,
        -spriteSize / 2,
        -spriteSize,
        spriteSize,
        spriteSize,
      );
    }
    ctx.restore();
  }

  for (const rg of e.rings) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, rg.life * 2.1);
    ctx.strokeStyle = rg.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of e.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life * 1.6);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    ctx.restore();
  }

  for (const ft of e.floats) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.font = "900 16px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  if (e.flashTimer > 0) {
    ctx.save();
    ctx.globalAlpha = e.flashTimer * 1.1;
    ctx.fillStyle = e.flashColor;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();
  }

  ctx.restore();
}
