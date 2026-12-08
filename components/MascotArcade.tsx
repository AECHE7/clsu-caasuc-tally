"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Standing } from "@/lib/standings";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import {
  ARCADE_BADGES,
  DEFAULT_PROFILE,
  SUC_CODES,
  SUC_COLORS,
  evaluateRun,
  generateShareCardBlob,
  getRankTier,
  loadArcadeProfile,
  playArcadeSfx,
  saveArcadeProfile,
  type ArcadeGameId,
  type ArcadeProfile,
  type RunSummary,
} from "@/lib/arcade";
import {
  IconCheck,
  IconChevronDown,
  IconPlay,
  IconRefresh,
  IconShare,
  IconTrophy,
} from "./Icons";

type GameStatus = "ready" | "playing" | "paused" | "gameover";

type DashObstacle = { x: number; w: number; h: number; kind: "speaker" | "hurdle" };
type Collectible = {
  x: number;
  y: number;
  vy: number;
  r: number;
  kind: "gold" | "silver" | "bronze" | "torch" | "whistle";
};
type FloatText = { x: number; y: number; text: string; color: string; life: number };

type MatchCard = {
  uid: number;
  code: string;
  flipped: boolean;
  matched: boolean;
};

function buildMatchDeck(favoriteSchool: string): MatchCard[] {
  const others = SUC_CODES.filter((c) => c !== favoriteSchool).sort(
    () => Math.random() - 0.5,
  );
  const chosen = [favoriteSchool, ...others.slice(0, 7)];
  const doubled = [...chosen, ...chosen].sort(() => Math.random() - 0.5);
  return doubled.map((code, uid) => ({
    uid,
    code,
    flipped: false,
    matched: false,
  }));
}

const CANVAS_W = 640;
const CANVAS_H = 380;
const GROUND_Y = 324;

export default function MascotArcade({
  pauseSignal = false,
  standings = [],
}: {
  pauseSignal?: boolean;
  standings?: Standing[];
}) {
  const [profile, setProfile] = useState<ArcadeProfile>(DEFAULT_PROFILE);
  const [hydrated, setHydrated] = useState(false);
  const [game, setGame] = useState<ArcadeGameId>("dash");
  const [status, setStatus] = useState<GameStatus>("ready");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sfxOn, setSfxOn] = useState(true);
  const [thumbPct, setThumbPct] = useState(50);

  const [hud, setHud] = useState({
    score: 0,
    combo: 0,
    fever: 0,
    timeLeft: 60,
    lives: 3,
  });
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const [matchCards, setMatchCards] = useState<MatchCard[]>([]);
  const [matchLock, setMatchLock] = useState(false);
  const matchFirstRef = useRef<number | null>(null);
  const matchStateRef = useRef({
    score: 0,
    pairs: 0,
    combo: 0,
    maxCombo: 0,
    timeLeft: 60,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteImgRef = useRef<HTMLImageElement | null>(null);
  const statusRef = useRef<GameStatus>("ready");
  const gameRef = useRef<ArcadeGameId>("dash");
  const profileRef = useRef<ArcadeProfile>(DEFAULT_PROFILE);
  const sfxRef = useRef(true);
  const rafRef = useRef<number | null>(null);

  const engRef = useRef({
    score: 0,
    golds: 0,
    silvers: 0,
    bronzes: 0,
    combo: 0,
    maxCombo: 0,
    feverTimer: 0,
    timeLeft: 60,
    lives: 3,
    speed: 255,
    elapsed: 0,
    spawnTimer: 0,
    itemTimer: 0,
    px: 110,
    py: GROUND_Y - 58,
    vy: 0,
    jumps: 0,
    targetX: CANVAS_W / 2,
    squash: 1,
    obstacles: [] as DashObstacle[],
    items: [] as Collectible[],
    floats: [] as FloatText[],
    bgOffset: 0,
  });

  useEffect(() => {
    const loaded = loadArcadeProfile();
    setProfile(loaded);
    profileRef.current = loaded;
    setHydrated(true);
  }, []);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    sfxRef.current = sfxOn;
  }, [sfxOn]);

  useEffect(() => {
    const img = new Image();
    img.src = `/mascots/sheets24/${profile.school}.webp`;
    img.onload = () => {
      spriteImgRef.current = img;
    };
  }, [profile.school]);

  // Auto-pause if a Live Incoming Result or 5th-to-1st Reveal arrives
  useEffect(() => {
    if (pauseSignal && statusRef.current === "playing") {
      setStatus("paused");
    }
  }, [pauseSignal]);

  const finishRun = useCallback(() => {
    const e = engRef.current;
    playArcadeSfx(e.score >= 150 ? "win" : "hit", sfxRef.current);
    setStatus("gameover");
    statusRef.current = "gameover";
    const { updated, summary: runSum } = evaluateRun(profileRef.current, {
      game: gameRef.current,
      school: profileRef.current.school,
      score: Math.floor(e.score),
      golds: e.golds,
      silvers: e.silvers,
      bronzes: e.bronzes,
      maxCombo: e.maxCombo,
    });
    setProfile(updated);
    profileRef.current = updated;
    setSummary(runSum);
    setShareMsg(null);
  }, []);

  const finishMatchRun = useCallback((bonusPts = 0) => {
    const m = matchStateRef.current;
    const totalScore = m.score + bonusPts;
    playArcadeSfx(m.pairs >= 8 ? "win" : "hit", sfxRef.current);
    setStatus("gameover");
    statusRef.current = "gameover";
    const { updated, summary: runSum } = evaluateRun(profileRef.current, {
      game: "match",
      school: profileRef.current.school,
      score: totalScore,
      golds: m.pairs,
      silvers: 0,
      bronzes: 0,
      maxCombo: m.maxCombo,
    });
    setProfile(updated);
    profileRef.current = updated;
    setHud((h) => ({ ...h, score: totalScore }));
    setSummary(runSum);
    setShareMsg(null);
  }, []);

  const startGame = useCallback(() => {
    setPickerOpen(false);
    if (gameRef.current === "match") {
      const deck = buildMatchDeck(profileRef.current.school);
      setMatchCards(deck);
      setMatchLock(false);
      matchFirstRef.current = null;
      matchStateRef.current = {
        score: 0,
        pairs: 0,
        combo: 0,
        maxCombo: 0,
        timeLeft: 60,
      };
      setSummary(null);
      setShareMsg(null);
      setHud({ score: 0, combo: 0, fever: 0, timeLeft: 60, lives: 3 });
      setStatus("playing");
      statusRef.current = "playing";
      playArcadeSfx("flip", sfxRef.current);
      return;
    }

    const isDash = gameRef.current === "dash";
    engRef.current = {
      score: 0,
      golds: 0,
      silvers: 0,
      bronzes: 0,
      combo: 0,
      maxCombo: 0,
      feverTimer: 0,
      timeLeft: 60,
      lives: 3,
      speed: 255,
      elapsed: 0,
      spawnTimer: 0.9,
      itemTimer: 0.45,
      px: isDash ? 104 : CANVAS_W / 2 - 30,
      py: GROUND_Y - 58,
      vy: 0,
      jumps: 0,
      targetX: CANVAS_W / 2,
      squash: 1,
      obstacles: [],
      items: [],
      floats: [],
      bgOffset: 0,
    };
    setThumbPct(50);
    setSummary(null);
    setShareMsg(null);
    setHud({ score: 0, combo: 0, fever: 0, timeLeft: 60, lives: 3 });
    setStatus("playing");
    statusRef.current = "playing";
    playArcadeSfx("jump", sfxRef.current);
  }, []);

  const triggerJump = useCallback(() => {
    if (statusRef.current === "ready" || statusRef.current === "gameover") {
      startGame();
      return;
    }
    if (statusRef.current === "paused") {
      setStatus("playing");
      return;
    }
    if (gameRef.current !== "dash") return;
    const e = engRef.current;
    if (e.jumps < 2) {
      e.vy = e.jumps === 0 ? -565 : -495;
      e.jumps += 1;
      e.squash = 1.22;
      playArcadeSfx("jump", sfxRef.current);
      if (e.jumps === 2) {
        e.floats.push({
          x: e.px + 28,
          y: e.py + 52,
          text: "DOUBLE!",
          color: "#38bdf8",
          life: 0.55,
        });
      }
    }
  }, [startGame]);

  // Countdown timer for Mascot Match
  useEffect(() => {
    if (game !== "match" || status !== "playing") return;
    const id = window.setInterval(() => {
      if (statusRef.current !== "playing" || gameRef.current !== "match") return;
      matchStateRef.current.timeLeft = Math.max(0, matchStateRef.current.timeLeft - 1);
      const t = matchStateRef.current.timeLeft;
      setHud((h) => ({ ...h, timeLeft: t }));
      if (t <= 0) {
        window.clearInterval(id);
        finishMatchRun(0);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [game, status, finishMatchRun]);

  const handleFlipMatchCard = (uid: number) => {
    if (status !== "playing" || matchLock) return;
    const target = matchCards.find((c) => c.uid === uid);
    if (!target || target.flipped || target.matched) return;

    playArcadeSfx("flip", sfxRef.current);
    const firstUid = matchFirstRef.current;
    if (firstUid === null) {
      matchFirstRef.current = uid;
      setMatchCards((prev) =>
        prev.map((c) => (c.uid === uid ? { ...c, flipped: true } : c)),
      );
      return;
    }

    const firstCard = matchCards.find((c) => c.uid === firstUid);
    if (!firstCard) {
      matchFirstRef.current = null;
      return;
    }

    setMatchCards((prev) =>
      prev.map((c) => (c.uid === uid ? { ...c, flipped: true } : c)),
    );
    setMatchLock(true);
    matchFirstRef.current = null;

    if (firstCard.code === target.code) {
      const m = matchStateRef.current;
      m.combo += 1;
      if (m.combo > m.maxCombo) m.maxCombo = m.combo;
      m.pairs += 1;
      m.score += 30 + (m.combo - 1) * 15;
      setHud((h) => ({ ...h, score: m.score, combo: m.combo }));
      playArcadeSfx("match", sfxRef.current);

      window.setTimeout(() => {
        setMatchCards((prev) =>
          prev.map((c) =>
            c.uid === firstUid || c.uid === uid ? { ...c, matched: true } : c,
          ),
        );
        setMatchLock(false);
        if (m.pairs >= 8) {
          finishMatchRun(m.timeLeft * 5);
        }
      }, 240);
    } else {
      matchStateRef.current.combo = 0;
      setHud((h) => ({ ...h, combo: 0 }));
      window.setTimeout(() => {
        setMatchCards((prev) =>
          prev.map((c) =>
            c.uid === firstUid || c.uid === uid ? { ...c, flipped: false } : c,
          ),
        );
        setMatchLock(false);
      }, 560);
    }
  };

  // Keyboard controls
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (ev.code === "Space" || ev.code === "ArrowUp") {
        if (gameRef.current === "dash" || statusRef.current !== "playing") {
          ev.preventDefault();
          triggerJump();
        }
      } else if (ev.code === "ArrowLeft" || ev.code === "KeyA") {
        if (gameRef.current === "catch" && statusRef.current === "playing") {
          ev.preventDefault();
          const nx = Math.max(36, engRef.current.targetX - 58);
          engRef.current.targetX = nx;
          setThumbPct(Math.round((nx / CANVAS_W) * 100));
        }
      } else if (ev.code === "ArrowRight" || ev.code === "KeyD") {
        if (gameRef.current === "catch" && statusRef.current === "playing") {
          ev.preventDefault();
          const nx = Math.min(CANVAS_W - 36, engRef.current.targetX + 58);
          engRef.current.targetX = nx;
          setThumbPct(Math.round((nx / CANVAS_W) * 100));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerJump]);

  const setCatchXFromElement = (el: HTMLElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
    engRef.current.targetX = ratio * CANVAS_W;
    setThumbPct(Math.round(ratio * 100));
  };

  const handleCanvasPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (game === "dash") {
      triggerJump();
    } else {
      if (status !== "playing") startGame();
      setCatchXFromElement(ev.currentTarget, ev.clientX);
    }
  };

  const handleCanvasPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (game !== "catch" || statusRef.current !== "playing") return;
    setCatchXFromElement(ev.currentTarget, ev.clientX);
  };

  const handleThumbSlide = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (game !== "catch") return;
    if (statusRef.current !== "playing") startGame();
    setCatchXFromElement(ev.currentTarget, ev.clientX);
  };

  // Main 60fps Canvas loop
  useEffect(() => {
    let lastTs = performance.now();
    let hudSync = 0;

    const drawMedal = (ctx: CanvasRenderingContext2D, it: Collectible) => {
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
        const fill =
          it.kind === "gold" ? "#facc15" : it.kind === "silver" ? "#e2e8f0" : "#fb923c";
        const rim =
          it.kind === "gold" ? "#ca8a04" : it.kind === "silver" ? "#64748b" : "#9a3412";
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
    };

    const tick = (now: number) => {
      const dt = Math.min(0.045, (now - lastTs) / 1000);
      lastTs = now;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (!canvas || !ctx) {
        rafRef.current = requestAnimationFrame(tick);
        return;
      }

      const e = engRef.current;
      const accent = SUC_COLORS[profileRef.current.school] ?? "#f59e0b";
      const isPlaying = statusRef.current === "playing";
      const isDash = gameRef.current === "dash";

      if (isPlaying && gameRef.current !== "match") {
        e.elapsed += dt;
        e.squash += (1 - e.squash) * Math.min(1, dt * 12);
        if (e.feverTimer > 0) e.feverTimer = Math.max(0, e.feverTimer - dt);

        if (isDash) {
          e.speed = Math.min(470, 255 + e.elapsed * 5.2);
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
            const kind = Math.random() > 0.45 ? "speaker" : "hurdle";
            e.obstacles.push({
              x: CANVAS_W + 30,
              w: kind === "speaker" ? 30 : 24,
              h: kind === "speaker" ? 42 : 32,
              kind,
            });
            const baseGap = Math.max(0.88, 1.55 - e.elapsed * 0.012);
            e.spawnTimer = baseGap + Math.random() * 0.55;
          }

          e.itemTimer -= dt;
          if (e.itemTimer <= 0) {
            const roll = Math.random();
            const kind: Collectible["kind"] =
              roll < 0.09
                ? "torch"
                : roll < 0.42
                  ? "gold"
                  : roll < 0.74
                    ? "silver"
                    : "bronze";
            e.items.push({
              x: CANVAS_W + 24,
              y: GROUND_Y - 52 - Math.random() * 128,
              vy: 0,
              r: kind === "torch" ? 15 : 13,
              kind,
            });
            e.itemTimer = 0.55 + Math.random() * 0.5;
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
            if (pRight > ob.x + 5 && pLeft < ob.x + ob.w - 5 && pBot > oTop + 6) {
              finishRun();
              break;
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
              if (it.kind === "torch") {
                e.feverTimer = 6;
                playArcadeSfx("fever", sfxRef.current);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: "2× FEVER!",
                  color: "#f97316",
                  life: 0.9,
                });
              } else {
                const pts =
                  (it.kind === "gold" ? 10 : it.kind === "silver" ? 7 : 5) * mult;
                e.score += pts;
                if (it.kind === "gold") e.golds += 1;
                if (it.kind === "silver") e.silvers += 1;
                if (it.kind === "bronze") e.bronzes += 1;
                e.combo += 1;
                if (e.combo > e.maxCombo) e.maxCombo = e.combo;
                playArcadeSfx("medal", sfxRef.current);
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
        } else {
          e.timeLeft = Math.max(0, e.timeLeft - dt);
          if (e.timeLeft <= 0) finishRun();
          const desiredLeft = e.targetX - 31;
          e.px += (desiredLeft - e.px) * Math.min(1, dt * 16);
          e.py = GROUND_Y - 62;

          e.itemTimer -= dt;
          if (e.itemTimer <= 0) {
            const roll = Math.random();
            const kind: Collectible["kind"] =
              roll < 0.16
                ? "whistle"
                : roll < 0.24
                  ? "torch"
                  : roll < 0.54
                    ? "gold"
                    : roll < 0.8
                      ? "silver"
                      : "bronze";
            e.items.push({
              x: 34 + Math.random() * (CANVAS_W - 68),
              y: -20,
              vy: 175 + Math.random() * 120 + (60 - e.timeLeft) * 2.2,
              r: kind === "whistle" ? 15 : 14,
              kind,
            });
            e.itemTimer = Math.max(0.28, 0.58 - (60 - e.timeLeft) * 0.004);
          }

          for (let i = e.items.length - 1; i >= 0; i--) {
            const it = e.items[i];
            it.y += it.vy * dt;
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
                playArcadeSfx("hit", sfxRef.current);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: "FOUL!",
                  color: "#ef4444",
                  life: 0.85,
                });
                if (e.lives <= 0) finishRun();
              } else if (it.kind === "torch") {
                e.feverTimer = 6;
                playArcadeSfx("fever", sfxRef.current);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: "2× FEVER!",
                  color: "#f97316",
                  life: 0.9,
                });
              } else {
                const comboBonus = e.combo >= 10 ? 3 : e.combo >= 5 ? 2 : 1;
                const feverMult = e.feverTimer > 0 ? 2 : 1;
                const base = it.kind === "gold" ? 10 : it.kind === "silver" ? 7 : 5;
                const pts = base * comboBonus * feverMult;
                e.score += pts;
                if (it.kind === "gold") e.golds += 1;
                if (it.kind === "silver") e.silvers += 1;
                if (it.kind === "bronze") e.bronzes += 1;
                e.combo += 1;
                if (e.combo > e.maxCombo) e.maxCombo = e.combo;
                e.squash = 1.16;
                playArcadeSfx("medal", sfxRef.current);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: `+${pts}`,
                  color: it.kind === "gold" ? "#facc15" : "#4ade80",
                  life: 0.7,
                });
              }
              e.items.splice(i, 1);
            }
          }
        }

        for (let i = e.floats.length - 1; i >= 0; i--) {
          e.floats[i].y -= 42 * dt;
          e.floats[i].life -= dt;
          if (e.floats[i].life <= 0) e.floats.splice(i, 1);
        }

        hudSync += dt;
        if (hudSync >= 0.08) {
          hudSync = 0;
          setHud({
            score: Math.floor(e.score),
            combo: e.combo,
            fever: Math.ceil(e.feverTimer),
            timeLeft: Math.ceil(e.timeLeft),
            lives: e.lives,
          });
        }
      }

      // Render Canvas scene
      const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
      sky.addColorStop(0, e.feverTimer > 0 ? "#2b1218" : "#0b1324");
      sky.addColorStop(1, e.feverTimer > 0 ? "#1b142c" : "#15213a");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      ctx.save();
      ctx.globalAlpha = 0.13;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(110, 0);
      ctx.lineTo(20, GROUND_Y);
      ctx.lineTo(220, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.moveTo(CANVAS_W - 110, 0);
      ctx.lineTo(CANVAS_W - 220, GROUND_Y);
      ctx.lineTo(CANVAS_W - 20, GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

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

      for (const it of e.items) drawMedal(ctx, it);

      const spriteSize = 62;
      const bob = isPlaying && e.jumps === 0 ? Math.sin(e.elapsed * 14) * 3 : 0;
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

      ctx.save();
      ctx.translate(e.px + spriteSize / 2, e.py + spriteSize + bob);
      ctx.scale(2 - e.squash, e.squash);
      if (e.feverTimer > 0) {
        ctx.shadowColor = "#facc15";
        ctx.shadowBlur = 18;
      }
      if (spriteImgRef.current) {
        const sheet = spriteImgRef.current;
        const fps = e.feverTimer > 0 ? 24 : isPlaying ? 18 : 12;
        const frameIdx = Math.floor((now / 1000) * fps) % 24;
        const col = frameIdx % 6;
        const row = Math.floor(frameIdx / 6);
        const frameW = Math.floor(sheet.naturalWidth / 6) || 128;
        const frameH = Math.floor(sheet.naturalHeight / 4) || 128;
        ctx.drawImage(
          sheet,
          col * frameW,
          row * frameH,
          frameW,
          frameH,
          -spriteSize / 2,
          -spriteSize,
          spriteSize,
          spriteSize,
        );
      } else {
        ctx.fillStyle = accent;
        ctx.fillRect(-20, -48, 40, 48);
      }
      ctx.restore();

      for (const ft of e.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.fillStyle = ft.color;
        ctx.font = "900 16px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [finishRun]);

  const handleSelectSchool = (code: string) => {
    const next = { ...profile, school: code };
    setProfile(next);
    saveArcadeProfile(next);
  };

  const handleNameChange = (val: string) => {
    const next = { ...profile, playerName: val };
    setProfile(next);
    saveArcadeProfile(next);
  };

  const handleSwitchGame = (nextGame: ArcadeGameId) => {
    setGame(nextGame);
    setStatus("ready");
    setSummary(null);
    setShareMsg(null);
    setHud({ score: 0, combo: 0, fever: 0, timeLeft: 60, lives: 3 });
  };

  const handleShareCard = async () => {
    if (!summary) return;
    setSharing(true);
    setShareMsg(null);
    try {
      const found = standings.find(
        (s) => s.school.toUpperCase() === summary.school.toUpperCase(),
      );
      const blob = await generateShareCardBlob({
        playerName: profile.playerName,
        school: summary.school,
        game: summary.game,
        score: summary.score,
        bestScore: profile.bestScores[summary.game],
        golds: summary.golds,
        maxCombo: summary.maxCombo,
        badges: profile.badges,
        standing: found
          ? {
              position: found.position,
              points: found.points,
              golds: found.medals[0],
              silvers: found.medals[1],
              bronzes: found.medals[2],
            }
          : null,
      });
      if (!blob) throw new Error("Failed to render card");

      const filename = `CAASUC3-${summary.school}-${summary.score}pts.png`;
      const file = new File([blob], filename, { type: "image/png" });

      if (
        typeof navigator !== "undefined" &&
        "canShare" in navigator &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `CAASUC 3 Fan Arcade · ${summary.score} pts`,
          text: `I scored ${summary.score} pts repping ${summary.school} (${MASCOT_MONIKER[summary.school]}) while waiting for CAASUC 3 RCAF 2026 results!`,
          files: [file],
        });
        setShareMsg("Shared!");
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        setShareMsg("Saved PNG — ready to post on FB / IG Stories!");
      }
    } catch {
      setShareMsg("Tip: You can also screenshot the card above!");
    } finally {
      setSharing(false);
    }
  };

  const tier = summary ? getRankTier(summary.score) : null;
  const badgePct = hydrated
    ? Math.round((profile.badges.length / ARCADE_BADGES.length) * 100)
    : 0;
  const accent = SUC_COLORS[profile.school] ?? "#f59e0b";

  return (
    <div className="arcade-shell">
      {/* 1. Single-Row Mobile-First Game Switcher */}
      <nav className="arcade-seg-bar" role="tablist" aria-label="Choose mini-game">
        {(
          [
            ["dash", "Medal Dash", profile.bestScores.dash],
            ["catch", "Trophy Catch", profile.bestScores.catch],
            ["match", "Mascot Match", profile.bestScores.match],
          ] as [ArcadeGameId, string, number][]
        ).map(([id, label, best]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={game === id}
            className={"arcade-seg-btn" + (game === id ? " active" : "")}
            onClick={() => handleSwitchGame(id)}
          >
            <strong>{label}</strong>
            <span>Best {hydrated ? best : 0}</span>
          </button>
        ))}
      </nav>

      {/* 2. Compact Player & Mascot Bar (Drawer expands on tap so game stays above the fold!) */}
      <section
        className="arcade-player-bar"
        style={{ "--player-accent": accent } as React.CSSProperties}
      >
        <button
          type="button"
          className="arcade-player-summary"
          onClick={() => setPickerOpen((o) => !o)}
          aria-expanded={pickerOpen}
        >
          <MascotSprite
            code={profile.school}
            size={40}
            mode={status === "playing" ? "sprint" : "idle"}
            showFx={false}
          />
          <div className="arcade-player-meta">
            <strong>{profile.playerName.trim() || "Tap to set your name"}</strong>
            <span>
              <b style={{ color: accent }}>{profile.school}</b> ·{" "}
              {MASCOT_MONIKER[profile.school]}
            </span>
          </div>
          <span className="arcade-customize-chip">
            <span>{pickerOpen ? "Done" : "Switch"}</span>
            <span className={"chev" + (pickerOpen ? " open" : "")}>
              <IconChevronDown size={13} />
            </span>
          </span>
        </button>

        {pickerOpen && (
          <div className="arcade-picker-drawer">
            <div className="arcade-player-input">
              <label htmlFor="arcade-player-name" className="arcade-label">
                Player Name (appears on your Shareable Score Card)
              </label>
              <input
                id="arcade-player-name"
                type="text"
                maxLength={22}
                placeholder="e.g. Juan Dela Cruz"
                value={profile.playerName}
                onChange={(e) => handleNameChange(e.target.value)}
                className="arcade-name-field"
              />
            </div>

            <div className="arcade-roster-head">
              <span className="arcade-label">Select Your 32-Bit SUC Mascot</span>
              <span className="arcade-badge-count">
                <IconTrophy size={12} />
                {hydrated ? profile.badges.length : 0}/{ARCADE_BADGES.length}
              </span>
            </div>

            <div className="arcade-roster-grid" role="radiogroup" aria-label="Select SUC mascot">
              {SUC_CODES.map((code) => {
                const active = profile.school === code;
                return (
                  <button
                    key={code}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={"arcade-char-btn" + (active ? " active" : "")}
                    style={
                      active
                        ? ({ "--char-accent": SUC_COLORS[code] } as React.CSSProperties)
                        : undefined
                    }
                    onClick={() => handleSelectSchool(code)}
                    title={`${code} · ${MASCOT_MONIKER[code]}`}
                  >
                    <MascotSprite
                      code={code}
                      size={36}
                      mode={active ? "celebrate" : "idle"}
                      showFx={active}
                    />
                    <span className="arcade-char-code">{code}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Above-the-Fold Playable Arcade Stage */}
      <section className="arcade-stage-card">
        <div className="arcade-hud">
          <div className="arcade-hud-item">
            <span>SCORE</span>
            <strong>{hud.score}</strong>
          </div>
          <div className="arcade-hud-item">
            <span>COMBO</span>
            <strong className={hud.combo >= 5 ? "hot" : ""}>{hud.combo}×</strong>
          </div>
          {(game === "catch" || game === "match") && (
            <div className="arcade-hud-item">
              <span>TIME</span>
              <strong className={hud.timeLeft <= 10 ? "warn" : ""}>{hud.timeLeft}s</strong>
            </div>
          )}
          {game === "catch" && (
            <div className="arcade-hud-item">
              <span>LIVES</span>
              <strong className="lives">{"♥".repeat(Math.max(0, hud.lives))}</strong>
            </div>
          )}
          {game === "match" && (
            <div className="arcade-hud-item">
              <span>PAIRS</span>
              <strong>{matchCards.filter((c) => c.matched).length / 2}/8</strong>
            </div>
          )}
          {hud.fever > 0 && (
            <div className="arcade-fever-pill">2× FEVER ({hud.fever}s)</div>
          )}

          <div className="arcade-hud-right">
            <button
              type="button"
              className={"arcade-sfx-btn" + (sfxOn ? " on" : "")}
              onClick={() => setSfxOn((v) => !v)}
              aria-pressed={sfxOn}
              title={sfxOn ? "Mute retro SFX" : "Enable retro SFX"}
            >
              {sfxOn ? "SFX ON" : "MUTED"}
            </button>
          </div>
        </div>

        {/* Live Timer Bar for 60s games */}
        {(game === "catch" || game === "match") && (
          <div className="arcade-timer-bar" aria-hidden="true">
            <div
              className={"arcade-timer-fill" + (hud.timeLeft <= 10 ? " low" : "")}
              style={{ width: `${Math.max(0, Math.min(100, (hud.timeLeft / 60) * 100))}%` }}
            />
          </div>
        )}

        <div className={"arcade-canvas-wrap" + (game === "match" ? " is-match" : "")}>
          {game === "match" ? (
            <div className="match-board" aria-label="SUC Mascot Match board">
              {(matchCards.length > 0
                ? matchCards
                : Array.from({ length: 16 }, (_, uid) => ({
                    uid,
                    code: SUC_CODES[uid % 8],
                    flipped: false,
                    matched: false,
                  }))
              ).map((card) => {
                const revealed = card.flipped || card.matched;
                const cAccent = SUC_COLORS[card.code] ?? "#f59e0b";
                return (
                  <button
                    key={card.uid}
                    type="button"
                    className={
                      "match-card" +
                      (revealed ? " flipped" : "") +
                      (card.matched ? " matched" : "")
                    }
                    style={{ "--card-accent": cAccent } as React.CSSProperties}
                    onClick={() => handleFlipMatchCard(card.uid)}
                    disabled={status !== "playing" || revealed}
                    aria-label={
                      revealed
                        ? `${card.code} ${MASCOT_MONIKER[card.code]}`
                        : "Hidden mascot card"
                    }
                  >
                    <span className="match-card-inner">
                      <span className="match-card-back">
                        <img
                          src="/logos/rcaf-2026-logo.png"
                          alt="CAASUC 3 RCAF 2026"
                          className="match-back-logo"
                          draggable={false}
                        />
                      </span>
                      <span className="match-card-front">
                        <MascotSprite
                          code={card.code}
                          size={44}
                          mode={card.matched ? "celebrate" : "idle"}
                          showFx={card.matched}
                        />
                        <strong className="match-front-code">{card.code}</strong>
                        <span className="match-front-moniker">
                          {MASCOT_MONIKER[card.code]}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="arcade-canvas"
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
            />
          )}

          {status === "ready" && (
            <div className="arcade-overlay" onClick={startGame}>
              <MascotSprite code={profile.school} size={68} mode="celebrate" />
              <h3>
                {game === "dash"
                  ? "Medal Dash"
                  : game === "catch"
                    ? "Trophy Catch"
                    : "SUC Mascot Match"}
              </h3>
              <p>
                {game === "dash"
                  ? "Tap to jump & double-jump over stage speakers. Grab Gold medals & 2× Torches!"
                  : game === "catch"
                    ? "Slide left & right to catch falling medals & 2× Torches. Dodge red whistles!"
                    : "Match all 8 SUC mascot pairs in 60s! Chain streaks for combo + speed bonuses."}
              </p>
              <button type="button" className="arcade-play-btn" onClick={startGame}>
                <IconPlay size={16} />
                <span>Play as {profile.school}</span>
              </button>
            </div>
          )}

          {status === "paused" && (
            <div className="arcade-overlay">
              <h3>Paused for Live Result!</h3>
              <p>An official CAASUC 3 update just arrived. Resume anytime.</p>
              <button
                type="button"
                className="arcade-play-btn"
                onClick={() => setStatus("playing")}
              >
                <IconPlay size={16} />
                <span>Resume Game</span>
              </button>
            </div>
          )}
        </div>

        {/* Dedicated Thumb-Friendly Mobile Controls below Canvas (so fingers never block the view!) */}
        {game === "dash" && status === "playing" && (
          <button
            type="button"
            className="arcade-thumb-jump"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerJump();
            }}
          >
            TAP TO JUMP · DOUBLE-JUMP READY
          </button>
        )}

        {game === "catch" && status === "playing" && (
          <div
            className="arcade-thumb-slider"
            onPointerDown={handleThumbSlide}
            onPointerMove={handleThumbSlide}
            role="slider"
            aria-label="Slide to move mascot left or right"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={thumbPct}
          >
            <span className="ats-hint">◀ SLIDE THUMB HERE ▶</span>
            <span
              className="ats-knob"
              style={{ left: `${thumbPct}%`, background: accent }}
            />
          </div>
        )}

        {/* Post-Run Screenshot-Ready Shareable Score Card */}
        {status === "gameover" && summary && tier && (
          <div className="arcade-result-wrap">
            <div
              className="arcade-share-card"
              style={
                { "--card-accent": SUC_COLORS[summary.school] ?? "#f59e0b" } as React.CSSProperties
              }
            >
              <div className="asc-top">
                <span className="asc-event">CAASUC 3 RCAF 2026 · FAN ARCADE</span>
                <span className="asc-game">
                  {summary.game === "dash"
                    ? "MEDAL DASH"
                    : summary.game === "catch"
                      ? "TROPHY CATCH"
                      : "MASCOT MATCH"}
                </span>
              </div>

              <div className="asc-hero">
                <MascotSprite code={summary.school} size={82} mode="celebrate" />
                <div className="asc-identity">
                  <div className="asc-name">
                    {profile.playerName.trim() || "CAASUC 3 Delegate"}
                  </div>
                  <div className="asc-school">
                    {summary.school} · {MASCOT_MONIKER[summary.school]}
                  </div>
                  <span
                    className="asc-tier"
                    style={{ borderColor: tier.color, color: tier.color }}
                  >
                    {tier.label}
                  </span>
                </div>
              </div>

              {(() => {
                const st = standings.find(
                  (s) => s.school.toUpperCase() === summary.school.toUpperCase(),
                );
                if (!st || st.points <= 0) return null;
                return (
                  <div className="asc-standing-bar">
                    <IconTrophy size={13} />
                    <span>
                      Official CAASUC 3 Standing: <strong>#{st.position}</strong> ·{" "}
                      <strong>{st.points} pts</strong> ({st.medals[0]}G {st.medals[1]}S{" "}
                      {st.medals[2]}B)
                    </span>
                  </div>
                );
              })()}

              <div className="asc-stats">
                <div>
                  <span>SCORE</span>
                  <strong>
                    {summary.score}
                    {summary.isNewBest && <em>BEST</em>}
                  </strong>
                </div>
                <div>
                  <span>{summary.game === "match" ? "PAIRS" : "GOLDS"}</span>
                  <strong>{summary.golds}</strong>
                </div>
                <div>
                  <span>MAX COMBO</span>
                  <strong>{summary.maxCombo}×</strong>
                </div>
              </div>

              {summary.newBadges.length > 0 && (
                <div className="asc-unlocked">
                  <span className="asc-unlocked-label">NEW ACHIEVEMENT UNLOCKED!</span>
                  <div className="asc-badge-pills">
                    {summary.newBadges.map((b) => (
                      <span key={b.id} className="asc-badge-pill">
                        <b>{b.shortIcon}</b> {b.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="asc-foot">
                <span>clsu-caasuc-tally.vercel.app/arcade</span>
                <span>
                  {profile.badges.length}/{ARCADE_BADGES.length} Badges
                </span>
              </div>
            </div>

            <div className="arcade-result-actions">
              <button type="button" className="arcade-play-btn" onClick={startGame}>
                <IconRefresh size={15} />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                className="arcade-share-btn"
                onClick={handleShareCard}
                disabled={sharing}
              >
                <IconShare size={15} />
                <span>{sharing ? "Rendering..." : "Share / Save Card"}</span>
              </button>
            </div>
            {shareMsg && <div className="arcade-share-msg">{shareMsg}</div>}
          </div>
        )}
      </section>

      {/* 4. Compact Achievement Badges Trophy Case with Progress Bar */}
      <section className="arcade-badges-card">
        <div className="arcade-badges-head">
          <div>
            <h2>Achievement Badges</h2>
            <p>Unlocked badges appear automatically on your Shareable Score Card.</p>
          </div>
          <span className="arcade-badge-progress">
            {hydrated ? profile.badges.length : 0} / {ARCADE_BADGES.length}
          </span>
        </div>

        <div className="arcade-badge-bar" aria-hidden="true">
          <div className="arcade-badge-bar-fill" style={{ width: `${badgePct}%` }} />
        </div>

        <div className="arcade-badges-grid">
          {ARCADE_BADGES.map((b) => {
            const earned = hydrated && profile.badges.includes(b.id);
            return (
              <div
                key={b.id}
                className={`arcade-badge-tile tier-${b.tier}` + (earned ? " earned" : " locked")}
              >
                <div className="abt-icon">
                  {earned ? <IconCheck size={13} /> : null}
                  <span>{b.shortIcon}</span>
                </div>
                <div className="abt-body">
                  <strong>{b.name}</strong>
                  <span>{b.desc}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
