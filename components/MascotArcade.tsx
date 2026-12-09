"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Standing } from "@/lib/standings";
import { triggerHaptic } from "@/lib/webPlatform";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import {
  ARCADE_BADGES,
  DEFAULT_PROFILE,
  GAME_LABELS,
  SUC_CODES,
  SUC_COLORS,
  evaluateRun,
  generateShareCardBlob,
  getRankTier,
  grantDuelBadges,
  loadArcadeProfile,
  playArcadeSfx,
  saveArcadeProfile,
  type ArcadeGameId,
  type ArcadeProfile,
  type RunSummary,
} from "@/lib/arcade";
import {
  createSeededRng,
  duelRequest,
  getOrCreateDuelPlayerId,
  type DuelLeaderboardRow,
  type DuelLoungeResponse,
  type DuelOpenLobby,
  type DuelRoom,
  type DuelRoomResponse,
} from "@/lib/duel";
import DuelLobby from "./DuelLobby";
import {
  IconCheck,
  IconChevronDown,
  IconPlay,
  IconRefresh,
  IconShare,
  IconTrophy,
} from "./Icons";

type GameStatus = "ready" | "countdown" | "playing" | "paused" | "gameover";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
};
type ShockRing = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
};

type DashObstacle = { x: number; w: number; h: number; kind: "speaker" | "hurdle" };
type Collectible = {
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
type BeatNote = {
  id: number;
  lane: 0 | 1 | 2;
  y: number;
  star: boolean;
  hit?: boolean;
};
type FloatText = { x: number; y: number; text: string; color: string; life: number };

type MatchCard = {
  uid: number;
  code: string;
  flipped: boolean;
  matched: boolean;
};

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function buildMatchDeck(
  favoriteSchool: string,
  rng: () => number = Math.random,
  sharedDuelDeck = false,
): MatchCard[] {
  const chosen = sharedDuelDeck
    ? shuffleWithRng(SUC_CODES, rng).slice(0, 8)
    : [favoriteSchool, ...shuffleWithRng(SUC_CODES.filter((c) => c !== favoriteSchool), rng).slice(0, 7)];
  const doubled = shuffleWithRng([...chosen, ...chosen], rng);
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
const BEAT_HIT_Y = 304;
const BEAT_LANES_X = [170, 320, 470];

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
  const [badgeFilter, setBadgeFilter] = useState<"all" | "earned" | "locked">("all");

  // Online 1v1 Duel state
  const [arcadeMode, setArcadeMode] = useState<"solo" | "duel">("solo");
  const [playerId, setPlayerId] = useState<string>("");
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<DuelRoom | null>(null);
  const [lounge, setLounge] = useState<DuelOpenLobby[]>([]);
  const [duelLeaderboard, setDuelLeaderboard] = useState<DuelLeaderboardRow[]>([]);
  const [duelLoading, setDuelLoading] = useState(false);
  const [duelError, setDuelError] = useState<string | null>(null);
  const rngRef = useRef<() => number>(Math.random);
  const duelPlayingRef = useRef(false);
  const arcadeModeRef = useRef<"solo" | "duel">("solo");
  const activeCodeRef = useRef<string | null>(null);
  const playerIdRef = useRef<string>("");
  const duelStartedRef = useRef<string | null>(null);
  const duelBadgedRef = useRef<string | null>(null);

  const [hud, setHud] = useState({
    score: 0,
    combo: 0,
    fever: 0,
    shield: false,
    magnet: 0,
    timeLeft: 60,
    lives: 3,
  });
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [animatedScore, setAnimatedScore] = useState(0);
  const [countdownText, setCountdownText] = useState<string | null>(null);
  const [milestone, setMilestone] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const countdownTimersRef = useRef<number[]>([]);
  const milestoneTimerRef = useRef<number | null>(null);

  // Mascot Match state + Peek Flash twist
  const [matchCards, setMatchCards] = useState<MatchCard[]>([]);
  const [matchLock, setMatchLock] = useState(false);
  const [peekUsed, setPeekUsed] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const matchFirstRef = useRef<number | null>(null);
  const matchStateRef = useRef({
    score: 0,
    pairs: 0,
    combo: 0,
    maxCombo: 0,
    timeLeft: 60,
    clutch: false,
  });

  // Lane flash feedback for Stage Beat
  const [laneFlash, setLaneFlash] = useState<[number, number, number]>([0, 0, 0]);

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
    shieldActive: false,
    magnetTimer: 0,
    clutch: false,
    timeLeft: 60,
    lives: 3,
    speed: 255,
    elapsed: 0,
    spawnTimer: 0,
    itemTimer: 0,
    invulnTimer: 0,
    px: 110,
    py: GROUND_Y - 58,
    vy: 0,
    jumps: 0,
    targetX: CANVAS_W / 2,
    squash: 1,
    obstacles: [] as DashObstacle[],
    items: [] as Collectible[],
    notes: [] as BeatNote[],
    nextNoteId: 1,
    lanePulse: [0, 0, 0] as [number, number, number],
    floats: [] as FloatText[],
    particles: [] as Particle[],
    rings: [] as ShockRing[],
    shakeTimer: 0,
    flashTimer: 0,
    flashColor: "#ef4444",
    bgOffset: 0,
  });

  const spawnBurst = useCallback((x: number, y: number, color: string, count = 10) => {
    const e = engRef.current;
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
  }, []);

  const spawnRing = useCallback((x: number, y: number, color: string, maxR = 68) => {
    engRef.current.rings.push({ x, y, r: 10, maxR, color, life: 0.42 });
  }, []);

  const triggerShake = useCallback((dur = 0.22, flashColor?: string) => {
    engRef.current.shakeTimer = Math.max(engRef.current.shakeTimer, dur);
    if (flashColor) {
      engRef.current.flashColor = flashColor;
      engRef.current.flashTimer = 0.2;
    }
  }, []);

  const notifyMilestone = useCallback((combo: number) => {
    const label =
      combo === 5
        ? "5× ON FIRE!"
        : combo === 10
          ? "10× UNSTOPPABLE!"
          : combo === 15
            ? "15× LEGENDARY!"
            : combo === 20
              ? "20× FESTIVAL GOD!"
              : null;
    if (!label) return;
    setMilestone(label);
    if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
    milestoneTimerRef.current = window.setTimeout(() => setMilestone(null), 1300);
  }, []);

  // Animated arcade score count-up on Game Over
  useEffect(() => {
    if (status !== "gameover" || !summary) return;
    const target = summary.score;
    if (target <= 0) {
      setAnimatedScore(0);
      return;
    }
    const start = performance.now();
    const dur = 650;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setAnimatedScore(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [status, summary]);

  useEffect(() => {
    return () => {
      countdownTimersRef.current.forEach((t) => window.clearTimeout(t));
      if (milestoneTimerRef.current) window.clearTimeout(milestoneTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const loaded = loadArcadeProfile();
    setProfile(loaded);
    profileRef.current = loaded;
    const pid = getOrCreateDuelPlayerId();
    setPlayerId(pid);
    playerIdRef.current = pid;
    setHydrated(true);

    try {
      const codeFromUrl = new URLSearchParams(window.location.search).get("duel");
      if (codeFromUrl && /^[a-zA-Z0-9]{4,8}$/.test(codeFromUrl.trim())) {
        const cleanCode = codeFromUrl.trim().toUpperCase();
        setArcadeMode("duel");
        setDuelLoading(true);
        duelRequest<DuelRoomResponse>({
          action: "join",
          code: cleanCode,
          playerId: pid,
          name: loaded.playerName.trim() || "CAASUC Player",
          school: loaded.school,
        })
          .then((res) => {
            setActiveCode(res.room.code);
            setActiveRoom(res.room);
            setDuelError(null);
          })
          .catch((err) => {
            setDuelError(err instanceof Error ? err.message : "Could not join room.");
          })
          .finally(() => setDuelLoading(false));
      }
    } catch {
      // ignore query param error
    }
  }, []);

  useEffect(() => {
    activeCodeRef.current = activeCode;
  }, [activeCode]);

  useEffect(() => {
    arcadeModeRef.current = arcadeMode;
  }, [arcadeMode]);

  useEffect(() => {
    duelPlayingRef.current = arcadeMode === "duel" && activeRoom?.status === "playing";
  }, [arcadeMode, activeRoom?.status]);

  const fetchLounge = useCallback(async () => {
    try {
      const res = await fetch("/api/duel", { cache: "no-store" });
      const json = (await res.json()) as Partial<DuelLoungeResponse> & { error?: string };
      if (res.ok && json.ok) {
        setLounge(json.lobbies ?? []);
        setDuelLeaderboard(json.leaderboard ?? []);
      }
    } catch {
      // ignore transient network error
    }
  }, []);

  // Poll Lounge when in 1v1 mode with no active room
  useEffect(() => {
    if (arcadeMode !== "duel" || activeCode) return;
    void fetchLounge();
    const id = window.setInterval(() => void fetchLounge(), 3500);
    return () => window.clearInterval(id);
  }, [arcadeMode, activeCode, fetchLounge]);

  // Poll active 1v1 Room every 1.2s
  useEffect(() => {
    if (arcadeMode !== "duel" || !activeCode) return;
    let cancelled = false;
    const pollRoom = async () => {
      try {
        const res = await fetch(`/api/duel?code=${encodeURIComponent(activeCode)}`, {
          cache: "no-store",
        });
        if (res.status === 404) {
          if (!cancelled) {
            setActiveCode(null);
            setActiveRoom(null);
          }
          return;
        }
        const json = (await res.json()) as Partial<DuelRoomResponse>;
        if (!cancelled && res.ok && json.ok && json.room) {
          if (json.room.status === "redirected" && json.room.redirectCode) {
            setActiveCode(json.room.redirectCode);
            return;
          }
          setActiveRoom(json.room);
        }
      } catch {
        // ignore poll jitter
      }
    };
    void pollRoom();
    const id = window.setInterval(() => void pollRoom(), 1200);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [arcadeMode, activeCode]);

  // Live score heartbeat while actively playing a 1v1 match
  useEffect(() => {
    if (arcadeMode !== "duel" || !activeCode || activeRoom?.status !== "playing" || status !== "playing") {
      return;
    }
    const id = window.setInterval(() => {
      const pid = playerIdRef.current;
      const code = activeCodeRef.current;
      if (!pid || !code || statusRef.current !== "playing") return;
      const curScore =
        gameRef.current === "match" ? matchStateRef.current.score : Math.floor(engRef.current.score);
      const curCombo =
        gameRef.current === "match" ? matchStateRef.current.maxCombo : engRef.current.maxCombo;
      duelRequest<DuelRoomResponse>({
        action: "heartbeat",
        code,
        playerId: pid,
        score: curScore,
        combo: curCombo,
      })
        .then((res) => {
          if (res.room) setActiveRoom(res.room);
        })
        .catch(() => {});
    }, 1300);
    return () => window.clearInterval(id);
  }, [arcadeMode, activeCode, activeRoom?.status, status]);

  // Grant 1v1 achievement badges once when a duel finishes
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== "finished" || !activeRoom.p2) return;
    const key = `${activeRoom.code}:${activeRoom.startsAt ?? ""}`;
    if (duelBadgedRef.current === key) return;
    duelBadgedRef.current = key;
    const pid = playerIdRef.current;
    const me = activeRoom.p1.id === pid ? activeRoom.p1 : activeRoom.p2;
    const rival = activeRoom.p1.id === pid ? activeRoom.p2 : activeRoom.p1;
    const won = me.score > rival.score;
    const { updated } = grantDuelBadges(profileRef.current, won);
    setProfile(updated);
    profileRef.current = updated;
  }, [activeRoom]);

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
    img.src = `/mascots/sheets30/${profile.school}.webp`;
    img.onload = () => {
      spriteImgRef.current = img;
    };
  }, [profile.school]);

  // Auto-pause Solo runs if a Live Incoming Result or 5th-to-1st Reveal arrives
  useEffect(() => {
    if (pauseSignal && statusRef.current === "playing" && !duelPlayingRef.current) {
      setStatus("paused");
    }
  }, [pauseSignal]);

  const finishRun = useCallback(() => {
    const e = engRef.current;
    const finalScore = Math.floor(e.score);
    playArcadeSfx(finalScore >= 150 ? "win" : "hit", sfxRef.current);
    setStatus("gameover");
    statusRef.current = "gameover";

    if (duelPlayingRef.current && activeCodeRef.current && playerIdRef.current) {
      duelRequest<DuelRoomResponse>({
        action: "finish",
        code: activeCodeRef.current,
        playerId: playerIdRef.current,
        score: finalScore,
        combo: e.maxCombo,
      })
        .then((res) => {
          if (res.room) setActiveRoom(res.room);
        })
        .catch(() => {});
    }

    const { updated, summary: runSum } = evaluateRun(profileRef.current, {
      game: gameRef.current,
      school: profileRef.current.school,
      score: finalScore,
      golds: e.golds,
      silvers: e.silvers,
      bronzes: e.bronzes,
      maxCombo: e.maxCombo,
      clutch: e.clutch,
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

    if (duelPlayingRef.current && activeCodeRef.current && playerIdRef.current) {
      duelRequest<DuelRoomResponse>({
        action: "finish",
        code: activeCodeRef.current,
        playerId: playerIdRef.current,
        score: totalScore,
        combo: m.maxCombo,
      })
        .then((res) => {
          if (res.room) setActiveRoom(res.room);
        })
        .catch(() => {});
    }

    const { updated, summary: runSum } = evaluateRun(profileRef.current, {
      game: "match",
      school: profileRef.current.school,
      score: totalScore,
      golds: m.pairs,
      silvers: 0,
      bronzes: 0,
      maxCombo: m.maxCombo,
      clutch: m.clutch,
    });
    setProfile(updated);
    profileRef.current = updated;
    setHud((h) => ({ ...h, score: totalScore }));
    setSummary(runSum);
    setShareMsg(null);
  }, []);

  const launchRound = useCallback(
    (opts?: { duelSeed?: number; durationSec?: number; targetGame?: ArcadeGameId }) => {
      countdownTimersRef.current.forEach((t) => window.clearTimeout(t));
      countdownTimersRef.current = [];
      setPickerOpen(false);
      setMilestone(null);
      const cur = opts?.targetGame ?? gameRef.current;
      gameRef.current = cur;
      const isDuelRound = typeof opts?.duelSeed === "number";
      rngRef.current = isDuelRound ? createSeededRng(opts!.duelSeed!) : Math.random;

      const beginCountdown = (onGo: () => void) => {
        setStatus("countdown");
        statusRef.current = "countdown";
        setCountdownText(isDuelRound ? "DUEL 3" : "3");
        playArcadeSfx("count", sfxRef.current);
        const t1 = window.setTimeout(() => {
          setCountdownText("2");
          playArcadeSfx("count", sfxRef.current);
        }, 360);
        const t2 = window.setTimeout(() => {
          setCountdownText("1");
          playArcadeSfx("count", sfxRef.current);
        }, 720);
        const t3 = window.setTimeout(() => {
          setCountdownText(isDuelRound ? "DUEL!" : "GO!");
          playArcadeSfx("go", sfxRef.current);
          triggerHaptic("tap");
          onGo();
        }, 1080);
        const t4 = window.setTimeout(() => setCountdownText(null), 1440);
        countdownTimersRef.current = [t1, t2, t3, t4];
      };

      if (cur === "match") {
        const matchTime = opts?.durationSec ?? 60;
        const deck = buildMatchDeck(profileRef.current.school, rngRef.current, isDuelRound);
        setMatchCards(deck);
        setMatchLock(false);
        setPeekUsed(false);
        setPeeking(false);
        matchFirstRef.current = null;
        matchStateRef.current = {
          score: 0,
          pairs: 0,
          combo: 0,
          maxCombo: 0,
          timeLeft: matchTime,
          clutch: false,
        };
        setSummary(null);
        setShareMsg(null);
        setHud({
          score: 0,
          combo: 0,
          fever: 0,
          shield: false,
          magnet: 0,
          timeLeft: matchTime,
          lives: 3,
        });
        beginCountdown(() => {
          setStatus("playing");
          statusRef.current = "playing";
        });
        return;
      }

      const isDash = cur === "dash";
      const isBeat = cur === "beat";
      const startDuration = opts?.durationSec ?? (isBeat ? 45 : 60);
      engRef.current = {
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
      setThumbPct(50);
      setSummary(null);
      setShareMsg(null);
      setHud({
        score: 0,
        combo: 0,
        fever: 0,
        shield: false,
        magnet: 0,
        timeLeft: startDuration,
        lives: 3,
      });
      beginCountdown(() => {
        setStatus("playing");
        statusRef.current = "playing";
      });
    },
    [],
  );

  const startGame = useCallback(() => launchRound(), [launchRound]);

  // Auto-launch synced 1v1 duel when both players ready up
  useEffect(() => {
    if (arcadeMode !== "duel" || !activeRoom || activeRoom.status !== "playing") return;
    const startKey = `${activeRoom.code}:${activeRoom.startsAt ?? activeRoom.seed}`;
    if (duelStartedRef.current === startKey) return;
    duelStartedRef.current = startKey;
    duelBadgedRef.current = null;
    duelPlayingRef.current = true;
    setGame(activeRoom.game);
    gameRef.current = activeRoom.game;
    launchRound({
      duelSeed: activeRoom.seed,
      durationSec: activeRoom.durationSec,
      targetGame: activeRoom.game,
    });
  }, [arcadeMode, activeRoom, launchRound]);

  const triggerJump = useCallback(() => {
    if (statusRef.current === "ready" || statusRef.current === "gameover") {
      if (arcadeModeRef.current === "solo") startGame();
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
          text: "AIR DASH!",
          color: "#38bdf8",
          life: 0.55,
        });
      }
    }
  }, [startGame]);

  // Stage Beat lane hit handler
  const hitBeatLane = useCallback((lane: 0 | 1 | 2) => {
    if (statusRef.current === "ready" || statusRef.current === "gameover") {
      if (arcadeModeRef.current === "solo") startGame();
      return;
    }
    if (statusRef.current !== "playing" || gameRef.current !== "beat") return;
    const e = engRef.current;
    e.lanePulse[lane] = 1;
    setLaneFlash((prev) => {
      const next: [number, number, number] = [...prev];
      next[lane] = Date.now();
      return next;
    });

    // Find closest active note in this lane near BEAT_HIT_Y
    let bestIdx = -1;
    let bestDist = 999;
    for (let i = 0; i < e.notes.length; i++) {
      const n = e.notes[i];
      if (n.lane !== lane || n.hit) continue;
      const dist = Math.abs(n.y - BEAT_HIT_Y);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    const lx = BEAT_LANES_X[lane];
    if (bestIdx !== -1 && bestDist <= 56) {
      const note = e.notes[bestIdx];
      note.hit = true;
      const perfect = bestDist <= 24;
      const mult = (e.feverTimer > 0 ? 2 : 1) * (note.star ? 2 : 1);
      const pts = (perfect ? 20 : 10) * mult;
      e.score += pts;
      e.combo += 1;
      if (e.combo > e.maxCombo) e.maxCombo = e.combo;
      if (perfect) e.golds += 1;
      if (e.combo > 0 && e.combo % 12 === 0) {
        e.feverTimer = 6;
        playArcadeSfx("fever", sfxRef.current);
        triggerHaptic("clutch");
      } else {
        playArcadeSfx(perfect ? "perfect" : "medal", sfxRef.current);
        triggerHaptic(perfect ? "success" : "tap");
      }
      e.squash = 1.2;
      e.floats.push({
        x: lx,
        y: BEAT_HIT_Y - 26,
        text: perfect ? `PERFECT +${pts}` : `GOOD +${pts}`,
        color: note.star ? "#38bdf8" : perfect ? "#facc15" : "#4ade80",
        life: 0.65,
      });
      e.notes.splice(bestIdx, 1);
    } else {
      e.combo = 0;
      playArcadeSfx("flip", sfxRef.current);
      e.floats.push({
        x: lx,
        y: BEAT_HIT_Y - 18,
        text: "MISS",
        color: "#f43f5e",
        life: 0.45,
      });
    }
  }, [startGame]);

  // Peek Flash twist for Mascot Match (reveals whole board for 1.5s once per round)
  const triggerPeekFlash = () => {
    if (status !== "playing" || peekUsed || peeking || matchLock) return;
    setPeekUsed(true);
    setPeeking(true);
    playArcadeSfx("shield", sfxRef.current);
    window.setTimeout(() => {
      setPeeking(false);
    }, 1500);
  };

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
    if (status !== "playing" || matchLock || peeking) return;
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
      const isPrideBonus = target.code === profileRef.current.school;
      m.combo += 1;
      if (m.combo > m.maxCombo) m.maxCombo = m.combo;
      m.pairs += 1;
      const basePts = 30 + (m.combo - 1) * 15;
      m.score += isPrideBonus ? basePts * 2 : basePts;
      if (isPrideBonus) m.clutch = true;
      setHud((h) => ({ ...h, score: m.score, combo: m.combo }));
      playArcadeSfx(isPrideBonus ? "fever" : "match", sfxRef.current);
      triggerHaptic(isPrideBonus ? "clutch" : "success");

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
      }, 540);
    }
  };

  // Keyboard controls for all 3 canvas games
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      if (gameRef.current === "beat") {
        if (ev.code === "ArrowLeft" || ev.code === "KeyA") {
          ev.preventDefault();
          hitBeatLane(0);
        } else if (ev.code === "ArrowDown" || ev.code === "KeyS" || ev.code === "Space") {
          ev.preventDefault();
          hitBeatLane(1);
        } else if (ev.code === "ArrowRight" || ev.code === "KeyD") {
          ev.preventDefault();
          hitBeatLane(2);
        }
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
  }, [triggerJump, hitBeatLane]);

  const setCatchXFromElement = (el: HTMLElement, clientX: number) => {
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0.05, Math.min(0.95, (clientX - rect.left) / rect.width));
    engRef.current.targetX = ratio * CANVAS_W;
    setThumbPct(Math.round(ratio * 100));
  };

  const handleCanvasPointerDown = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (game === "dash") {
      triggerJump();
    } else if (game === "beat") {
      const rect = ev.currentTarget.getBoundingClientRect();
      const ratio = (ev.clientX - rect.left) / rect.width;
      const lane: 0 | 1 | 2 = ratio < 0.36 ? 0 : ratio > 0.64 ? 2 : 1;
      hitBeatLane(lane);
    } else if (game === "catch") {
      if (status !== "playing") {
        if (arcadeModeRef.current === "solo") startGame();
      }
      setCatchXFromElement(ev.currentTarget, ev.clientX);
    }
  };

  const handleCanvasPointerMove = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (game !== "catch" || statusRef.current !== "playing") return;
    setCatchXFromElement(ev.currentTarget, ev.clientX);
  };

  const handleThumbSlide = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (game !== "catch") return;
    if (statusRef.current !== "playing") {
      if (arcadeModeRef.current === "solo") startGame();
    }
    setCatchXFromElement(ev.currentTarget, ev.clientX);
  };

  // Main 60fps Canvas loop (Medal Dash, Trophy Catch, Stage Beat)
  useEffect(() => {
    let lastTs = performance.now();
    let hudSync = 0;

    const drawItem = (ctx: CanvasRenderingContext2D, it: Collectible) => {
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
      const curGame = gameRef.current;

      if (isPlaying && curGame !== "match") {
        e.elapsed += dt;
        e.squash += (1 - e.squash) * Math.min(1, dt * 12);
        if (e.feverTimer > 0) e.feverTimer = Math.max(0, e.feverTimer - dt);
        if (e.magnetTimer > 0) e.magnetTimer = Math.max(0, e.magnetTimer - dt);
        if (e.invulnTimer > 0) e.invulnTimer = Math.max(0, e.invulnTimer - dt);
        for (let l = 0; l < 3; l++) {
          e.lanePulse[l] = Math.max(0, e.lanePulse[l] - dt * 5);
        }

        if (curGame === "dash") {
          const rnd = rngRef.current;
          if (duelPlayingRef.current) {
            e.timeLeft = Math.max(0, e.timeLeft - dt);
            if (e.timeLeft <= 0) finishRun();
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
                playArcadeSfx("shield", sfxRef.current);
                triggerHaptic("clutch");
                spawnBurst(e.px + 30, e.py + 28, "#38bdf8", 14);
                spawnRing(e.px + 30, e.py + 28, "#38bdf8", 85);
                triggerShake(0.24, "#38bdf8");
                e.floats.push({
                  x: e.px + 30,
                  y: e.py - 10,
                  text: "SHIELD SAVED!",
                  color: "#38bdf8",
                  life: 1.0,
                });
              } else {
                triggerShake(0.32, "#ef4444");
                spawnBurst(e.px + 30, e.py + 28, "#ef4444", 16);
                finishRun();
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
                playArcadeSfx("shield", sfxRef.current);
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
                playArcadeSfx("fever", sfxRef.current);
                spawnBurst(it.x, it.y, "#f97316", 14);
                spawnRing(it.x, it.y, "#facc15", 82);
                triggerShake(0.16, "#facc15");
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
                notifyMilestone(e.combo);
                playArcadeSfx("medal", sfxRef.current);
                spawnBurst(it.x, it.y, it.kind === "gold" ? "#facc15" : "#e2e8f0", 8);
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
          const rnd = rngRef.current;
          e.timeLeft = Math.max(0, e.timeLeft - dt);
          if (e.timeLeft <= 0) finishRun();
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

            // Magnet twist: pull non-whistle items smoothly toward mascot!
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
                playArcadeSfx("hit", sfxRef.current);
                triggerHaptic("hit");
                triggerShake(0.28, "#ef4444");
                spawnBurst(it.x, it.y, "#ef4444", 12);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: "FOUL!",
                  color: "#ef4444",
                  life: 0.85,
                });
                if (e.lives <= 0) finishRun();
              } else if (it.kind === "magnet") {
                e.magnetTimer = 6;
                e.clutch = true;
                playArcadeSfx("shield", sfxRef.current);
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
                playArcadeSfx("fever", sfxRef.current);
                e.floats.push({
                  x: it.x,
                  y: it.y,
                  text: "2× FEVER!",
                  color: "#f97316",
                  life: 0.9,
                });
              } else if (it.kind === "heart") {
                e.lives = Math.min(3, e.lives + 1);
                playArcadeSfx("perfect", sfxRef.current);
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
                  it.kind === "trophy"
                    ? 30
                    : it.kind === "gold"
                      ? 10
                      : it.kind === "silver"
                        ? 7
                        : 5;
                const pts = base * comboBonus * feverMult;
                e.score += pts;
                if (it.kind === "gold" || it.kind === "trophy") e.golds += 1;
                if (it.kind === "silver") e.silvers += 1;
                if (it.kind === "bronze") e.bronzes += 1;
                e.combo += 1;
                if (e.combo > e.maxCombo) e.maxCombo = e.combo;
                e.squash = 1.16;
                playArcadeSfx(it.kind === "trophy" ? "perfect" : "medal", sfxRef.current);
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
          // Stage Beat 45s rhythm simulation
          const rnd = rngRef.current;
          e.timeLeft = Math.max(0, e.timeLeft - dt);
          if (e.timeLeft <= 0) finishRun();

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

        hudSync += dt;
        if (hudSync >= 0.08) {
          hudSync = 0;
          setHud({
            score: Math.floor(e.score),
            combo: e.combo,
            fever: Math.ceil(e.feverTimer),
            shield: e.shieldActive,
            magnet: Math.ceil(e.magnetTimer),
            timeLeft: Math.ceil(e.timeLeft),
            lives: e.lives,
          });
        }
      }

      // --- RENDER SCENE ---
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

      // Animated background stage equalizer bars & festival crowd horizon
      ctx.save();
      const eqBars = 16;
      const barW = CANVAS_W / eqBars;
      for (let b = 0; b < eqBars; b++) {
        const speedMult = e.feverTimer > 0 ? 0.008 : 0.0038;
        const h =
          14 +
          Math.abs(Math.sin(now * speedMult + b * 0.7)) * (e.feverTimer > 0 ? 48 : 26);
        ctx.fillStyle = e.feverTimer > 0 ? "rgba(250, 204, 21, 0.12)" : accent + "18";
        ctx.fillRect(b * barW + 4, GROUND_Y - h, barW - 8, h);
      }
      ctx.restore();

      // Animated sweeping festival spotlights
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
        // Stage Beat 3-lane highway
        const laneColors = ["#38bdf8", "#facc15", "#f43f5e"];
        BEAT_LANES_X.forEach((lx, idx) => {
          ctx.fillStyle = "rgba(255,255,255,0.04)";
          ctx.fillRect(lx - 58, 0, 116, CANVAS_H);
          ctx.strokeStyle = "rgba(255,255,255,0.1)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(lx - 58, 0, 116, CANVAS_H);

          // Target hit ring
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

        // Hit line
        ctx.strokeStyle = "rgba(250, 204, 21, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(96, BEAT_HIT_Y);
        ctx.lineTo(CANVAS_W - 96, BEAT_HIT_Y);
        ctx.stroke();

        // Falling beat notes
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

        // Dancing 30-frame SUC mascot centered on top-left stage podium
        if (spriteImgRef.current) {
          const sheet = spriteImgRef.current;
          const fps = e.feverTimer > 0 ? 30 : 20;
          const frameIdx = Math.floor((now / 1000) * fps) % 30;
          const col = frameIdx % 6;
          const row = Math.floor(frameIdx / 6);
          const fw = Math.floor(sheet.naturalWidth / 6) || 160;
          const fh = Math.floor(sheet.naturalHeight / 5) || 160;
          const sz = 78;
          ctx.save();
          ctx.translate(58, 220);
          ctx.scale(2 - e.squash, e.squash);
          ctx.drawImage(sheet, col * fw, row * fh, fw, fh, -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        }
      } else {
        // Stage floor & neon trim (Medal Dash / Trophy Catch)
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

        // Active Shield or Magnet aura ring around mascot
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
        if (spriteImgRef.current) {
          const sheet = spriteImgRef.current;
          const fps = e.feverTimer > 0 ? 30 : isPlaying ? 24 : 15;
          const frameIdx = Math.floor((now / 1000) * fps) % 30;
          const col = frameIdx % 6;
          const row = Math.floor(frameIdx / 6);
          const frameW = Math.floor(sheet.naturalWidth / 6) || 160;
          const frameH = Math.floor(sheet.naturalHeight / 5) || 160;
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
        }
        ctx.restore();
      }

      // Render radial shockwave rings & pixel particle bursts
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
    setHud({
      score: 0,
      combo: 0,
      fever: 0,
      shield: false,
      magnet: 0,
      timeLeft: nextGame === "beat" ? 45 : 60,
      lives: 3,
    });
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
          text: `I scored ${summary.score} pts in ${GAME_LABELS[summary.game]} repping ${summary.school} (${MASCOT_MONIKER[summary.school]})!`,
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
        setShareMsg("Saved PNG — ready for FB / IG Stories!");
      }
    } catch {
      setShareMsg("Tip: You can also screenshot the card above!");
    } finally {
      setSharing(false);
    }
  };

  // --- 1v1 Duel Action Handlers ---
  const runDuelAction = async (payload: Record<string, unknown>, onSuccess?: (room: DuelRoom) => void) => {
    setDuelLoading(true);
    setDuelError(null);
    try {
      const res = await duelRequest<DuelRoomResponse>(payload);
      if (res.room) {
        setActiveCode(res.room.code);
        setActiveRoom(res.room);
        onSuccess?.(res.room);
      }
    } catch (err) {
      setDuelError(err instanceof Error ? err.message : "1v1 action failed.");
    } finally {
      setDuelLoading(false);
    }
  };

  const handleDuelCreate = (g: ArcadeGameId) => {
    duelStartedRef.current = null;
    void runDuelAction({
      action: "create",
      playerId,
      name: profile.playerName.trim() || "CAASUC Player",
      school: profile.school,
      game: g,
    });
  };

  const handleDuelJoin = (code: string) => {
    duelStartedRef.current = null;
    void runDuelAction({
      action: "join",
      code,
      playerId,
      name: profile.playerName.trim() || "CAASUC Player",
      school: profile.school,
    });
  };

  const handleDuelQuickMatch = (g: ArcadeGameId) => {
    duelStartedRef.current = null;
    void runDuelAction({
      action: "quickMatch",
      playerId,
      name: profile.playerName.trim() || "CAASUC Player",
      school: profile.school,
      game: g,
    });
  };

  const handleDuelArrange = (codeA: string, codeB: string, g: ArcadeGameId) => {
    duelStartedRef.current = null;
    void runDuelAction(
      {
        action: "arrange",
        codeA,
        codeB,
        game: g,
      },
      () => void fetchLounge(),
    );
  };

  const handleDuelSetGame = (g: ArcadeGameId) => {
    if (!activeCode) return;
    void runDuelAction({
      action: "setGame",
      code: activeCode,
      playerId,
      game: g,
    });
  };

  const handleDuelToggleReady = (ready: boolean) => {
    if (!activeCode) return;
    duelStartedRef.current = null;
    void runDuelAction({
      action: "ready",
      code: activeCode,
      playerId,
      ready,
    });
  };

  const handleDuelRematch = () => {
    if (!activeCode) return;
    duelStartedRef.current = null;
    void runDuelAction({
      action: "rematch",
      code: activeCode,
      playerId,
    });
  };

  const handleDuelLeave = async () => {
    const code = activeCode;
    setActiveCode(null);
    setActiveRoom(null);
    setDuelError(null);
    duelStartedRef.current = null;
    setStatus("ready");
    statusRef.current = "ready";
    if (code && playerId) {
      await duelRequest<{ ok: true }>({ action: "leave", code, playerId }).catch(() => {});
      void fetchLounge();
    }
  };

  const handleSwitchMode = (nextMode: "solo" | "duel") => {
    if (nextMode === arcadeMode) return;
    if (nextMode === "solo") {
      countdownTimersRef.current.forEach((t) => window.clearTimeout(t));
      setCountdownText(null);
      rngRef.current = Math.random;
      duelPlayingRef.current = false;
      setStatus("ready");
      statusRef.current = "ready";
    }
    setArcadeMode(nextMode);
  };

  const tier = summary ? getRankTier(summary.score) : null;
  const isDuelMode = arcadeMode === "duel";
  const isDuelPlayingStage = isDuelMode && activeRoom?.status === "playing";
  const duelMySlot = activeRoom
    ? activeRoom.p1.id === playerId
      ? activeRoom.p1
      : activeRoom.p2
    : null;
  const duelRivalSlot = activeRoom
    ? activeRoom.p1.id === playerId
      ? activeRoom.p2
      : activeRoom.p1
    : null;
  const duelWaitingForRivalFinish =
    isDuelPlayingStage && (Boolean(duelMySlot?.done) || status === "gameover");
  const duelDelta =
    duelMySlot && duelRivalSlot
      ? Math.max(hud.score, duelMySlot.score) - duelRivalSlot.score
      : 0;
  const badgePct = hydrated
    ? Math.round((profile.badges.length / ARCADE_BADGES.length) * 100)
    : 0;
  const accent = SUC_COLORS[profile.school] ?? "#f59e0b";
  const maxTime = isDuelPlayingStage
    ? activeRoom?.durationSec ?? 45
    : game === "beat"
      ? 45
      : 60;
  const maxBest = hydrated
    ? Math.max(
        profile.bestScores.dash,
        profile.bestScores.catch,
        profile.bestScores.match,
        profile.bestScores.beat,
      )
    : 0;
  const activeSchoolStanding = standings.find(
    (s) => s.school.toUpperCase() === profile.school.toUpperCase(),
  );
  const filteredBadges = ARCADE_BADGES.filter((b) => {
    const earned = hydrated && profile.badges.includes(b.id);
    if (badgeFilter === "earned") return earned;
    if (badgeFilter === "locked") return !earned;
    return true;
  });

  const renderRosterFields = (inputId: string) => (
    <>
      <div className="arcade-player-input">
        <label htmlFor={inputId} className="arcade-label">
          Player Name (shown on your Shareable Score Card)
        </label>
        <input
          id={inputId}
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
                mode="idle"
                showFx={false}
              />
              <span className="arcade-char-code">{code}</span>
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <div className="arcade-shell">
      {/* 0. Solo vs 1v1 Online Mode Switch */}
      <div className="arcade-mode-switch" role="tablist" aria-label="Arcade mode">
        <button
          type="button"
          role="tab"
          aria-selected={arcadeMode === "solo"}
          className={"arcade-mode-pill" + (arcadeMode === "solo" ? " active" : "")}
          onClick={() => handleSwitchMode("solo")}
        >
          <span>Solo Arcade</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={arcadeMode === "duel"}
          className={"arcade-mode-pill" + (arcadeMode === "duel" ? " active" : "")}
          onClick={() => handleSwitchMode("duel")}
        >
          <span>1v1 Online Duel</span>
          {lounge.length > 0 && <em className="arcade-mode-count">{lounge.length}</em>}
        </button>
      </div>

      {/* 1. Compact Single-Row 4-Game Selector Strip (Solo or Duel pre-room) */}
      {(!isDuelMode || !activeRoom) && (
        <nav className="arcade-game-strip" role="tablist" aria-label="Choose mini-game">
          {(
            [
              ["dash", "Runner", "Medal Dash", profile.bestScores.dash],
              ["catch", "Catcher", "Trophy Catch", profile.bestScores.catch],
              ["match", "Memory", "Mascot Match", profile.bestScores.match],
              ["beat", "Rhythm", "Stage Beat", profile.bestScores.beat],
            ] as [ArcadeGameId, string, string, number][]
          ).map(([id, tag, label, best]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={game === id}
              className={"arcade-seg-btn" + (game === id ? " active" : "")}
              onClick={() => handleSwitchGame(id)}
            >
              <em className="arcade-seg-tag">{tag}</em>
              <strong>{label}</strong>
              <span>Best {hydrated ? best : 0}</span>
            </button>
          ))}
        </nav>
      )}

      {/* 2. Mobile-First Arcade Cabinet + Desktop 2-Column Bento */}
      <div className="arcade-bento">
        <div className="arcade-cabinet-col">
          <section className="arcade-stage-card arcade-cabinet">
            {/* Unified Cabinet Top Bezel: Player + Mascot + Switch (mobile) + Peek + SFX */}
            <div className="arcade-bezel">
              <button
                type="button"
                className="arcade-bezel-id"
                onClick={() => setPickerOpen((o) => !o)}
                aria-expanded={pickerOpen}
              >
                <MascotSprite
                  code={profile.school}
                  size={36}
                  mode={status === "playing" ? "sprint" : "idle"}
                  showFx={false}
                />
                <div className="arcade-player-meta">
                  <strong>{profile.playerName.trim() || "Tap to set name"}</strong>
                  <span>
                    <b style={{ color: accent }}>{profile.school}</b> ·{" "}
                    {MASCOT_MONIKER[profile.school]}
                  </span>
                </div>
                <span className="arcade-customize-chip arcade-bezel-switch">
                  <span>{pickerOpen ? "Done" : "Switch"}</span>
                  <span className={"chev" + (pickerOpen ? " open" : "")}>
                    <IconChevronDown size={13} />
                  </span>
                </span>
              </button>

              <div className="arcade-bezel-tools">
                {game === "match" && status === "playing" && (
                  <button
                    type="button"
                    className={"arcade-peek-btn" + (peekUsed ? " used" : "")}
                    onClick={triggerPeekFlash}
                    disabled={peekUsed || peeking}
                  >
                    {peekUsed ? "Peek Used" : "Peek Flash"}
                  </button>
                )}
                <button
                  type="button"
                  className={"arcade-sfx-btn" + (sfxOn ? " on" : "")}
                  onClick={() => setSfxOn((v) => !v)}
                  aria-pressed={sfxOn}
                >
                  {sfxOn ? "SFX ON" : "MUTED"}
                </button>
              </div>
            </div>

            {pickerOpen && (
              <div className="arcade-mobile-drawer">
                {renderRosterFields("arcade-player-name-mobile")}
              </div>
            )}

            {isDuelMode && !isDuelPlayingStage ? (
              <DuelLobby
                playerId={playerId}
                playerName={profile.playerName}
                school={profile.school}
                preferredGame={game}
                room={activeRoom}
                lounge={lounge}
                leaderboard={duelLeaderboard}
                standings={standings}
                loading={duelLoading}
                error={duelError}
                onCreate={handleDuelCreate}
                onJoin={handleDuelJoin}
                onQuickMatch={handleDuelQuickMatch}
                onArrange={handleDuelArrange}
                onSetGame={handleDuelSetGame}
                onToggleReady={handleDuelToggleReady}
                onRematch={handleDuelRematch}
                onLeave={handleDuelLeave}
                onRefreshLounge={() => void fetchLounge()}
              />
            ) : (
              <>
                {isDuelPlayingStage && duelMySlot && duelRivalSlot && (
                  <div className="duel-live-bar" role="status" aria-live="polite">
                    <div className="duel-live-side">
                      <span className="dls-school" style={{ color: SUC_COLORS[duelMySlot.school] }}>
                        YOU ({duelMySlot.school})
                      </span>
                      <strong>{Math.max(hud.score, duelMySlot.score)}</strong>
                    </div>

                    <div
                      className={
                        "duel-delta-pill " +
                        (duelDelta > 0 ? "ahead" : duelDelta < 0 ? "behind" : "tied")
                      }
                    >
                      {duelDelta > 0
                        ? `+${duelDelta} AHEAD`
                        : duelDelta < 0
                          ? `${duelDelta} BEHIND`
                          : "TIED"}
                    </div>

                    <div className="duel-live-side right">
                      <span
                        className="dls-school"
                        style={{ color: SUC_COLORS[duelRivalSlot.school] }}
                      >
                        {duelRivalSlot.school} {duelRivalSlot.done ? "· LOCKED" : ""}
                      </span>
                      <strong>{duelRivalSlot.score}</strong>
                    </div>
                  </div>
                )}

                {duelWaitingForRivalFinish && duelMySlot && duelRivalSlot ? (
                  <div className="duel-locked-panel">
                    <span className="dlp-tag">SCORE LOCKED</span>
                    <strong>{Math.max(hud.score, duelMySlot.score)} PTS</strong>
                    <p>
                      Waiting for <b>{duelRivalSlot.name}</b> ({duelRivalSlot.school}:{" "}
                      {duelRivalSlot.score} pts) to finish their 45s blitz...
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Compact Live Score & Status HUD */}
                    <div className="arcade-hud">
                      <div className="arcade-hud-item">
                        <span>SCORE</span>
                        <strong>{hud.score}</strong>
                      </div>
                      <div className="arcade-hud-item">
                        <span>COMBO</span>
                        <strong className={hud.combo >= 5 ? "hot" : ""}>{hud.combo}×</strong>
                      </div>
                      {(isDuelPlayingStage ||
                        game === "catch" ||
                        game === "match" ||
                        game === "beat") && (
                        <div className="arcade-hud-item">
                          <span>TIME</span>
                          <strong className={hud.timeLeft <= 10 ? "warn" : ""}>
                            {hud.timeLeft}s
                          </strong>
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
                      {hud.shield && <div className="arcade-power-pill shield">SHIELD</div>}
                      {hud.magnet > 0 && (
                        <div className="arcade-power-pill magnet">MAGNET {hud.magnet}s</div>
                      )}
                      {hud.fever > 0 && (
                        <div className="arcade-fever-pill">2× FEVER {hud.fever}s</div>
                      )}
                      <div className="arcade-hud-right">
                        <div className="arcade-hud-item right">
                          <span>BEST</span>
                          <strong>{hydrated ? profile.bestScores[game] : 0}</strong>
                        </div>
                      </div>
                    </div>

                    {(isDuelPlayingStage ||
                      game === "catch" ||
                      game === "match" ||
                      game === "beat") && (
                      <div className="arcade-timer-bar" aria-hidden="true">
                        <div
                          className={"arcade-timer-fill" + (hud.timeLeft <= 10 ? " low" : "")}
                          style={{
                            width: `${Math.max(0, Math.min(100, (hud.timeLeft / maxTime) * 100))}%`,
                          }}
                        />
                      </div>
                    )}

            {/* Playable Stage (collapses cleanly when Post-Game Share Card takes focus) */}
            {status !== "gameover" && (
              <div
                className={
                  "arcade-canvas-wrap" +
                  (game === "match" ? " is-match" : "") +
                  (hud.fever > 0 ? " is-fever" : "")
                }
              >
                {milestone && (
                  <div className="arcade-milestone-toast" role="status" aria-live="polite">
                    {milestone}
                  </div>
                )}
                {peeking && (
                  <div className="arcade-peek-banner" role="status">
                    PEEK FLASH ACTIVE!
                  </div>
                )}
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
                      const revealed = peeking || card.flipped || card.matched;
                      const cAccent = SUC_COLORS[card.code] ?? "#f59e0b";
                      const isPride = card.code === profile.school;
                      return (
                        <button
                          key={card.uid}
                          type="button"
                          className={
                            "match-card" +
                            (revealed ? " flipped" : "") +
                            (card.matched ? " matched" : "") +
                            (isPride && card.matched ? " pride" : "")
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
                              {isPride && <span className="match-2x-tag">2×</span>}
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
                  <div className="arcade-overlay ready-stage" onClick={startGame}>
                    <div
                      className="ready-mascot-ring"
                      style={{ "--ring-accent": accent } as React.CSSProperties}
                    >
                      <MascotSprite code={profile.school} size={74} mode="celebrate" />
                    </div>
                    <div className="ready-best-pill">
                      <IconTrophy size={12} />
                      <span>BEST TO BEAT: {hydrated ? profile.bestScores[game] : 0}</span>
                    </div>
                    <h3>{GAME_LABELS[game]}</h3>
                    <div className="ready-legend">
                      {game === "dash" ? (
                        <>
                          <span>TAP Jump ×2</span>
                          <span className="chip-cyan">SH Shield</span>
                          <span className="chip-gold">2× Fever</span>
                        </>
                      ) : game === "catch" ? (
                        <>
                          <span>SLIDE Move</span>
                          <span className="chip-purple">MG Magnet</span>
                          <span className="chip-gold">+30 Trophy</span>
                          <span className="chip-red">✕ Dodge</span>
                        </>
                      ) : game === "match" ? (
                        <>
                          <span>8 SUC Pairs</span>
                          <span className="chip-cyan">1× Peek Flash</span>
                          <span className="chip-gold">2× {profile.school} Bonus</span>
                        </>
                      ) : (
                        <>
                          <span>◀ ● ▶ Tap on Beat</span>
                          <span className="chip-cyan">2× Star Notes</span>
                          <span className="chip-gold">12× Fever</span>
                        </>
                      )}
                    </div>
                    <button type="button" className="arcade-play-btn" onClick={startGame}>
                      <IconPlay size={16} />
                      <span>Play as {profile.school}</span>
                    </button>
                  </div>
                )}

                {countdownText && (
                  <div className="arcade-countdown-overlay" aria-live="assertive">
                    <span
                      key={countdownText}
                      className={"arcade-countdown-num" + (countdownText === "GO!" ? " is-go" : "")}
                    >
                      {countdownText}
                    </span>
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
            )}

            {/* Dedicated Tactile Mobile Thumb Controls */}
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

            {game === "beat" && status === "playing" && (
              <div className="beat-pads" role="group" aria-label="Stage Beat lane pads">
                {(
                  [
                    [0, "◀", "beat-pad-0"],
                    [1, "●", "beat-pad-1"],
                    [2, "▶", "beat-pad-2"],
                  ] as [0 | 1 | 2, string, string][]
                ).map(([lane, icon, cls]) => (
                  <button
                    key={lane}
                    type="button"
                    className={`beat-pad ${cls}`}
                    data-flash={laneFlash[lane]}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      hitBeatLane(lane);
                    }}
                  >
                    <span>{icon}</span>
                    <small>{lane === 0 ? "LEFT" : lane === 1 ? "CENTER" : "RIGHT"}</small>
                  </button>
                ))}
              </div>
            )}

            {/* Post-Game Focus Stage: Solo Trading Card + Confetti */}
            {!isDuelMode && status === "gameover" && summary && tier && (
              <div className="arcade-result-wrap">
                {(summary.isNewBest || summary.newBadges.length > 0 || summary.score >= 150) && (
                  <div className="arcade-confetti" aria-hidden="true">
                    {Array.from({ length: 24 }, (_, ci) => (
                      <span
                        key={ci}
                        className="arcade-conf-piece"
                        style={
                          {
                            left: `${(ci * 17 + 7) % 94}%`,
                            animationDelay: `${(ci % 8) * 0.08}s`,
                            background:
                              ci % 4 === 0
                                ? "#facc15"
                                : ci % 4 === 1
                                  ? accent
                                  : ci % 4 === 2
                                    ? "#38bdf8"
                                    : "#f43f5e",
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}
                <div
                  className="arcade-share-card holo"
                  style={
                    { "--card-accent": SUC_COLORS[summary.school] ?? "#f59e0b" } as React.CSSProperties
                  }
                >
                  <div className="asc-header-brand">
                    <img
                      src="/logos/rcaf-2026-logo.png"
                      alt="CAASUC 3 RCAF 2026"
                      className="asc-logo"
                    />
                    <div className="asc-header-copy">
                      <span className="asc-event">CAASUC 3 RCAF 2026</span>
                      <span className="asc-sub">FAN ARCADE · OFFICIAL SCORE CARD</span>
                    </div>
                    <span className="asc-game-pill">{GAME_LABELS[summary.game]}</span>
                  </div>

                  <div className="asc-hero">
                    <div className="asc-mascot-spotlight">
                      <MascotSprite code={summary.school} size={86} mode="celebrate" />
                    </div>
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
                        {animatedScore}
                        {summary.isNewBest && <em>BEST</em>}
                      </strong>
                    </div>
                    <div>
                      <span>
                        {summary.game === "match"
                          ? "PAIRS"
                          : summary.game === "beat"
                            ? "PERFECTS"
                            : "GOLDS"}
                      </span>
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
                {(() => {
                  const nextLocked = ARCADE_BADGES.find((b) => !profile.badges.includes(b.id));
                  if (!nextLocked) return null;
                  return (
                    <div className="arcade-next-badge">
                      <span>NEXT BADGE</span>
                      <strong>{nextLocked.name}</strong> — {nextLocked.desc}
                    </div>
                  );
                })()}
              </div>
            )}
                  </>
                )}
              </>
            )}
          </section>
        </div>

        {/* 3. Right Rail (stacks on mobile, sticky sidebar on Desktop >= 1024px) */}
        <aside className="arcade-rail" aria-label="Player roster, stats, and achievement badges">
          <section className="arcade-desktop-profile">
            {renderRosterFields("arcade-player-name-desktop")}
          </section>

          <section className="arcade-stats-strip" aria-label="Player stats">
            <div className="arcade-stat-tile">
              <span>RUNS</span>
              <strong>{hydrated ? profile.totalRuns : 0}</strong>
            </div>
            <div className="arcade-stat-tile">
              <span>TOP SCORE</span>
              <strong>{maxBest}</strong>
            </div>
            <div className="arcade-stat-tile">
              <span>{profile.school} RANK</span>
              <strong>
                {activeSchoolStanding && activeSchoolStanding.points > 0
                  ? `#${activeSchoolStanding.position} · ${activeSchoolStanding.points}p`
                  : "—"}
              </strong>
            </div>
          </section>

          <section className="arcade-badges-card">
            <div className="arcade-badges-head">
              <div>
                <h2>Achievement Badges</h2>
                <p>Earned badges appear on your Share Card</p>
              </div>
              <span className="arcade-badge-progress">
                {hydrated ? profile.badges.length : 0} / {ARCADE_BADGES.length}
              </span>
            </div>

            <div className="arcade-badge-bar" aria-hidden="true">
              <div className="arcade-badge-bar-fill" style={{ width: `${badgePct}%` }} />
            </div>

            <div className="arcade-badge-filters" role="group" aria-label="Filter achievement badges">
              {(
                [
                  ["all", `All (${ARCADE_BADGES.length})`],
                  ["earned", `Unlocked (${hydrated ? profile.badges.length : 0})`],
                  ["locked", `Locked (${ARCADE_BADGES.length - (hydrated ? profile.badges.length : 0)})`],
                ] as const
              ).map(([fk, flabel]) => (
                <button
                  key={fk}
                  type="button"
                  className={"arcade-bf-pill" + (badgeFilter === fk ? " active" : "")}
                  onClick={() => setBadgeFilter(fk)}
                >
                  {flabel}
                </button>
              ))}
            </div>

            <div className="arcade-badges-grid">
              {filteredBadges.length === 0 ? (
                <div className="arcade-badges-empty">
                  {badgeFilter === "earned"
                    ? "Play a round to unlock your first badge!"
                    : "Amazing — you unlocked every festival badge!"}
                </div>
              ) : (
                filteredBadges.map((b) => {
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
                })
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
