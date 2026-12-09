"use client";

import { useEffect, useState } from "react";
import type { Standing } from "@/lib/standings";
import {
  GAME_LABELS,
  SUC_COLORS,
  generateDuelShareCardBlob,
  type ArcadeGameId,
} from "@/lib/arcade";
import {
  normalizeRoomCode,
  type DuelLeaderboardRow,
  type DuelOpenLobby,
  type DuelRoom,
} from "@/lib/duel";
import MascotSprite, { MASCOT_MONIKER } from "./MascotSprite";
import { IconCheck, IconCopy, IconPlay, IconRefresh, IconShare, IconTrophy } from "./Icons";

const GAME_OPTIONS: [ArcadeGameId, string][] = [
  ["dash", "Medal Dash"],
  ["catch", "Trophy Catch"],
  ["match", "Mascot Match"],
  ["beat", "Stage Beat"],
];

export default function DuelLobby({
  playerId,
  playerName,
  school,
  preferredGame,
  room,
  lounge,
  leaderboard,
  standings,
  loading,
  error,
  onCreate,
  onJoin,
  onQuickMatch,
  onArrange,
  onSetGame,
  onToggleReady,
  onRematch,
  onLeave,
  onRefreshLounge,
}: {
  playerId: string;
  playerName: string;
  school: string;
  preferredGame: ArcadeGameId;
  room: DuelRoom | null;
  lounge: DuelOpenLobby[];
  leaderboard: DuelLeaderboardRow[];
  standings: Standing[];
  loading: boolean;
  error: string | null;
  onCreate: (game: ArcadeGameId) => void;
  onJoin: (code: string) => void;
  onQuickMatch: (game: ArcadeGameId) => void;
  onArrange: (codeA: string, codeB: string, game: ArcadeGameId) => void;
  onSetGame: (game: ArcadeGameId) => void;
  onToggleReady: (ready: boolean) => void;
  onRematch: () => void;
  onLeave: () => void;
  onRefreshLounge: () => void;
}) {
  const [joinCode, setJoinCode] = useState("");
  const [arrangeMode, setArrangeMode] = useState(false);
  const [slotA, setSlotA] = useState<string | null>(null);
  const [slotB, setSlotB] = useState<string | null>(null);
  const [arrangeGame, setArrangeGame] = useState<ArcadeGameId>(preferredGame);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [sharingCard, setSharingCard] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    setArrangeGame(preferredGame);
  }, [preferredGame]);

  // Clear invalid arrange selections if a waiting lobby disappears
  useEffect(() => {
    const validCodes = new Set(lounge.map((l) => l.code));
    if (slotA && !validCodes.has(slotA)) setSlotA(null);
    if (slotB && !validCodes.has(slotB)) setSlotB(null);
  }, [lounge, slotA, slotB]);

  useEffect(() => {
    if (!showQr || !room) {
      setQrUrl(null);
      return;
    }
    let cancelled = false;
    const url = `${window.location.origin}/arcade?duel=${room.code}`;
    import("qrcode")
      .then((mod) => mod.default.toDataURL(url, { width: 172, margin: 1 }))
      .then((data) => {
        if (!cancelled) setQrUrl(data);
      })
      .catch(() => {
        if (!cancelled) setQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [showQr, room?.code]);

  const handleCopyInvite = async (code: string) => {
    try {
      const link = `${window.location.origin}/arcade?duel=${code}`;
      await navigator.clipboard.writeText(link);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // clipboard unavailable
    }
  };

  const handlePickArrangeLobby = (code: string) => {
    if (slotA === code) {
      setSlotA(null);
      return;
    }
    if (slotB === code) {
      setSlotB(null);
      return;
    }
    if (!slotA) {
      setSlotA(code);
    } else if (!slotB) {
      setSlotB(code);
    } else {
      setSlotB(code);
    }
  };

  // --- State C: Match Finished Summary ---
  if (room && room.status === "finished" && room.p2) {
    const amP1 = room.p1.id === playerId;
    const me = amP1 ? room.p1 : room.p2;
    const rival = amP1 ? room.p2 : room.p1;
    const outcome: "win" | "loss" | "draw" =
      me.score > rival.score ? "win" : me.score < rival.score ? "loss" : "draw";

    const findStanding = (code: string) => {
      const st = standings.find((s) => s.school.toUpperCase() === code.toUpperCase());
      if (!st || st.points <= 0) return null;
      return {
        position: st.position,
        points: st.points,
        golds: st.medals[0],
        silvers: st.medals[1],
        bronzes: st.medals[2],
      };
    };

    const handleShareDuel = async () => {
      setSharingCard(true);
      setShareNote(null);
      try {
        const blob = await generateDuelShareCardBlob({
          roomCode: room.code,
          game: room.game,
          meName: me.name,
          meSchool: me.school,
          meScore: me.score,
          meStanding: findStanding(me.school),
          rivalName: rival.name,
          rivalSchool: rival.school,
          rivalScore: rival.score,
          rivalStanding: findStanding(rival.school),
          outcome,
        });
        if (!blob) throw new Error("Canvas unavailable");
        const filename = `caasuc3-1v1-${me.school}-vs-${rival.school}.png`;
        const file = new File([blob], filename, { type: "image/png" });
        if (
          typeof navigator !== "undefined" &&
          "canShare" in navigator &&
          typeof navigator.canShare === "function" &&
          navigator.canShare({ files: [file] })
        ) {
          await navigator.share({
            title: `CAASUC 3 1v1 Duel · ${me.school} vs ${rival.school}`,
            text: `${me.school} (${me.score}) vs ${rival.school} (${rival.score}) in ${GAME_LABELS[room.game]}!`,
            files: [file],
          });
          setShareNote("Shared!");
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = filename;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1500);
          setShareNote("Saved 1v1 PNG — ready to share!");
        }
      } catch {
        setShareNote("Tip: Screenshot your match result above!");
      } finally {
        setSharingCard(false);
      }
    };

    return (
      <div className="duel-panel">
        <div className={"duel-result-banner " + outcome}>
          <span className="duel-result-tag">
            ROOM {room.code} · {GAME_LABELS[room.game]}
          </span>
          <h3>
            {outcome === "win"
              ? "1v1 VICTORY!"
              : outcome === "draw"
                ? "DEAD HEAT DRAW!"
                : `${rival.school} TAKES THIS ROUND`}
          </h3>
          <p>
            {outcome === "draw"
              ? `Tied at ${me.score} pts each`
              : `${me.score > rival.score ? me.school : rival.school} won by ${Math.abs(me.score - rival.score)} pts`}
          </p>
        </div>

        <div className="duel-versus-grid">
          <div className={"duel-fighter-card" + (me.score >= rival.score ? " is-winner" : "")}>
            <span className="duel-slot-label">YOU</span>
            <MascotSprite
              code={me.school}
              size={64}
              mode={outcome === "win" ? "celebrate" : "idle"}
              showFx={outcome === "win"}
            />
            <strong>{me.name}</strong>
            <span className="duel-school-tag" style={{ color: SUC_COLORS[me.school] }}>
              {me.school} · {MASCOT_MONIKER[me.school]}
            </span>
            <div className="duel-final-score">{me.score}</div>
          </div>

          <div className="duel-vs-badge">VS</div>

          <div className={"duel-fighter-card" + (rival.score >= me.score ? " is-winner" : "")}>
            <span className="duel-slot-label">RIVAL</span>
            <MascotSprite
              code={rival.school}
              size={64}
              mode={outcome === "loss" ? "celebrate" : "idle"}
              showFx={outcome === "loss"}
            />
            <strong>{rival.name}</strong>
            <span className="duel-school-tag" style={{ color: SUC_COLORS[rival.school] }}>
              {rival.school} · {MASCOT_MONIKER[rival.school]}
            </span>
            <div className="duel-final-score">{rival.score}</div>
          </div>
        </div>

        {error && <div className="duel-error">{error}</div>}

        <div className="arcade-result-actions">
          <button
            type="button"
            className="arcade-play-btn"
            disabled={loading}
            onClick={onRematch}
          >
            <IconRefresh size={15} />
            <span>Rematch</span>
          </button>
          <button
            type="button"
            className="arcade-share-btn"
            disabled={sharingCard}
            onClick={handleShareDuel}
          >
            <IconShare size={15} />
            <span>{sharingCard ? "Rendering..." : "Share 1v1 Card"}</span>
          </button>
        </div>

        {shareNote && <div className="arcade-share-msg">{shareNote}</div>}

        <div className="duel-foot-actions">
          <button type="button" className="mini-btn" onClick={onLeave}>
            Back to Waiting Lounge
          </button>
        </div>
      </div>
    );
  }

  // --- State B: Active Lobby (`waiting` or `ready`) ---
  if (room && (room.status === "waiting" || room.status === "ready")) {
    const amP1 = room.p1.id === playerId;
    const mySlot = amP1 ? room.p1 : room.p2;
    const otherSlot = amP1 ? room.p2 : room.p1;

    return (
      <div className="duel-panel">
        <div className="duel-room-head">
          <div className="duel-code-group">
            <span className="duel-code-label">ROOM CODE</span>
            <strong className="duel-code-chip">{room.code}</strong>
          </div>
          <div className="duel-room-tools">
            <button
              type="button"
              className="mini-btn"
              onClick={() => handleCopyInvite(room.code)}
            >
              {copiedLink ? <IconCheck size={12} /> : <IconCopy size={12} />}
              <span>{copiedLink ? "Copied" : "Invite Link"}</span>
            </button>
            <button
              type="button"
              className={"mini-btn" + (showQr ? " active" : "")}
              onClick={() => setShowQr((v) => !v)}
            >
              QR
            </button>
            <button type="button" className="mini-btn danger" onClick={onLeave}>
              Leave
            </button>
          </div>
        </div>

        {showQr && qrUrl && (
          <div className="duel-qr-box">
            <img src={qrUrl} alt={`QR invite for duel room ${room.code}`} width={152} height={152} />
            <span>Scan with opponent&apos;s camera to join Room {room.code}</span>
          </div>
        )}

        {/* Face-Off Fighter Cards */}
        <div className="duel-versus-grid">
          <div className={"duel-fighter-card" + (room.p1.ready ? " is-ready" : "")}>
            <span className="duel-slot-label">{amP1 ? "YOU · HOST" : "PLAYER 1"}</span>
            <MascotSprite
              code={room.p1.school}
              size={60}
              mode={room.p1.ready ? "celebrate" : "idle"}
              showFx={room.p1.ready}
            />
            <strong>{room.p1.name}</strong>
            <span className="duel-school-tag" style={{ color: SUC_COLORS[room.p1.school] }}>
              {room.p1.school}
            </span>
            <span className={"duel-ready-pill" + (room.p1.ready ? " yes" : "")}>
              {room.p1.ready ? "READY ✓" : "NOT READY"}
            </span>
          </div>

          <div className="duel-vs-badge">VS</div>

          {room.p2 ? (
            <div className={"duel-fighter-card" + (room.p2.ready ? " is-ready" : "")}>
              <span className="duel-slot-label">{!amP1 ? "YOU · CHALLENGER" : "PLAYER 2"}</span>
              <MascotSprite
                code={room.p2.school}
                size={60}
                mode={room.p2.ready ? "celebrate" : "idle"}
                showFx={room.p2.ready}
              />
              <strong>{room.p2.name}</strong>
              <span className="duel-school-tag" style={{ color: SUC_COLORS[room.p2.school] }}>
                {room.p2.school}
              </span>
              <span className={"duel-ready-pill" + (room.p2.ready ? " yes" : "")}>
                {room.p2.ready ? "READY ✓" : "NOT READY"}
              </span>
            </div>
          ) : (
            <div className="duel-fighter-card is-empty">
              <span className="duel-slot-label">OPEN SLOT</span>
              <div className="duel-wait-pulse" aria-hidden="true">
                ?
              </div>
              <strong>Waiting for Opponent</strong>
              <span className="duel-wait-hint">
                Share code <b>{room.code}</b> or wait to be paired from the Lounge
              </span>
            </div>
          )}
        </div>

        {/* Mutual Agreement Game Selector */}
        <div className="duel-game-agree">
          <div className="duel-agree-head">
            <span>AGREED MINI-GAME (45s BLITZ)</span>
            <small>Changing game resets Ready status</small>
          </div>
          <div className="duel-game-pills" role="radiogroup" aria-label="1v1 agreed mini-game">
            {GAME_OPTIONS.map(([gid, label]) => (
              <button
                key={gid}
                type="button"
                role="radio"
                aria-checked={room.game === gid}
                className={"duel-game-pill" + (room.game === gid ? " active" : "")}
                disabled={loading}
                onClick={() => onSetGame(gid)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="duel-error">{error}</div>}

        {room.p2 && mySlot ? (
          <button
            type="button"
            className={"duel-ready-cta" + (mySlot.ready ? " armed" : "")}
            disabled={loading}
            onClick={() => onToggleReady(!mySlot.ready)}
          >
            <IconPlay size={16} />
            <span>
              {mySlot.ready
                ? otherSlot?.ready
                  ? "Both Ready — Launching Duel..."
                  : `Ready ✓ · Waiting for ${otherSlot?.school ?? "Opponent"}...`
                : "Agree & Ready for 1v1"}
            </span>
          </button>
        ) : (
          <div className="duel-waiting-note">
            Stay on this screen — as soon as a challenger joins or an organizer pairs you, the
            Ready Check button will unlock automatically.
          </div>
        )}
      </div>
    );
  }

  // --- State A: No Active Room (Waiting Lounge & Opponent Arrangement) ---
  return (
    <div className="duel-panel">
      <div className="duel-intro">
        <div>
          <strong>Online 1v1 Campus Duel</strong>
          <p>
            Create a lobby, challenge a waiting player, or pair 2 players from the lounge. Both
            players must tap Ready before the 45s match starts.
          </p>
        </div>
        <span className="duel-you-chip" style={{ borderColor: SUC_COLORS[school] }}>
          {playerName.trim() || "Delegate"} · <b>{school}</b>
        </span>
      </div>

      {/* Quick Actions: Create / Quick Match / Join Code */}
      <div className="duel-actions-grid">
        <button
          type="button"
          className="arcade-play-btn duel-create-btn"
          disabled={loading}
          onClick={() => onCreate(preferredGame)}
        >
          <IconPlay size={15} />
          <span>Create Lobby ({GAME_OPTIONS.find(([g]) => g === preferredGame)?.[1]})</span>
        </button>

        <button
          type="button"
          className="duel-quick-btn"
          disabled={loading}
          onClick={() => onQuickMatch(preferredGame)}
        >
          Quick Match
        </button>
      </div>

      <form
        className="duel-join-row"
        onSubmit={(e) => {
          e.preventDefault();
          const normalized = normalizeRoomCode(joinCode);
          if (normalized) onJoin(normalized);
        }}
      >
        <input
          type="text"
          maxLength={8}
          value={joinCode}
          onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
          placeholder="Enter room code (e.g. K7M2P9)"
          aria-label="Enter 1v1 room code"
        />
        <button
          type="submit"
          className="mini-btn accent-btn"
          disabled={loading || normalizeRoomCode(joinCode).length < 4}
        >
          Join Code
        </button>
      </form>

      {error && <div className="duel-error">{error}</div>}

      {/* Waiting Lounge + Opponent Arrangement */}
      <div className="duel-lounge-box">
        <div className="duel-lounge-head">
          <div>
            <strong>Waiting Lounge ({lounge.length})</strong>
            <span>Tap Challenge to play, or arrange two players</span>
          </div>
          <div className="duel-lounge-tools">
            {lounge.length >= 2 && (
              <button
                type="button"
                className={"mini-btn" + (arrangeMode ? " active" : "")}
                onClick={() => {
                  setArrangeMode((v) => !v);
                  setSlotA(null);
                  setSlotB(null);
                }}
              >
                {arrangeMode ? "Cancel Arrange" : "Arrange 1v1"}
              </button>
            )}
            <button type="button" className="mini-btn" onClick={onRefreshLounge} disabled={loading}>
              Refresh
            </button>
          </div>
        </div>

        {arrangeMode && (
          <div className="duel-arrange-bar">
            <div className="duel-arrange-slots">
              <span>
                Player A:{" "}
                <b>
                  {slotA
                    ? `${lounge.find((l) => l.code === slotA)?.hostSchool ?? slotA}`
                    : "Tap player 1"}
                </b>
              </span>
              <span>vs</span>
              <span>
                Player B:{" "}
                <b>
                  {slotB
                    ? `${lounge.find((l) => l.code === slotB)?.hostSchool ?? slotB}`
                    : "Tap player 2"}
                </b>
              </span>
            </div>
            <div className="duel-arrange-controls">
              <select
                aria-label="Arranged match mini-game"
                value={arrangeGame}
                onChange={(e) => setArrangeGame(e.target.value as ArcadeGameId)}
              >
                {GAME_OPTIONS.map(([gid, label]) => (
                  <option key={gid} value={gid}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="mini-btn accent-btn"
                disabled={loading || !slotA || !slotB || slotA === slotB}
                onClick={() => {
                  if (slotA && slotB) {
                    onArrange(slotA, slotB, arrangeGame);
                    setArrangeMode(false);
                    setSlotA(null);
                    setSlotB(null);
                  }
                }}
              >
                Pair &amp; Send to Ready Check
              </button>
            </div>
          </div>
        )}

        {lounge.length === 0 ? (
          <div className="duel-lounge-empty">
            No open lobbies yet. Tap <strong>Create Lobby</strong> above and wait here for
            challengers!
          </div>
        ) : (
          <div className="duel-lounge-list">
            {lounge.map((item) => {
              const isSelf = item.hostId === playerId;
              const pickLabel = slotA === item.code ? "P1" : slotB === item.code ? "P2" : null;
              return (
                <div
                  className={"duel-lounge-row" + (pickLabel ? " picked" : "")}
                  key={item.code}
                >
                  <MascotSprite code={item.hostSchool} size={34} mode="idle" showFx={false} />
                  <div className="duel-lounge-meta">
                    <strong>
                      {item.hostName}
                      {isSelf ? " (You)" : ""}
                    </strong>
                    <span>
                      <b style={{ color: SUC_COLORS[item.hostSchool] }}>{item.hostSchool}</b> ·{" "}
                      {GAME_OPTIONS.find(([g]) => g === item.game)?.[1]} · #{item.code}
                    </span>
                  </div>

                  {arrangeMode ? (
                    <button
                      type="button"
                      className={"mini-btn" + (pickLabel ? " active" : "")}
                      onClick={() => handlePickArrangeLobby(item.code)}
                    >
                      {pickLabel ? `Selected ${pickLabel}` : "Select"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="mini-btn accent-btn"
                      disabled={loading || isSelf}
                      onClick={() => onJoin(item.code)}
                    >
                      {isSelf ? "Waiting..." : "Challenge"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live SUC 1v1 Wins Leaderboard */}
      {leaderboard.length > 0 && (
        <div className="duel-leader-strip">
          <div className="duel-leader-head">
            <IconTrophy size={13} />
            <span>1v1 CAMPUS WINS LEADERBOARD</span>
          </div>
          <div className="duel-leader-pills">
            {leaderboard.map((row, idx) => (
              <span
                key={row.school}
                className="duel-leader-pill"
                style={{ "--char-accent": SUC_COLORS[row.school] } as React.CSSProperties}
              >
                #{idx + 1} <b>{row.school}</b> {row.wins}W
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
