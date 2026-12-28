import { useEffect, useRef, useState } from "react";
import { canPlace, computerShot, finishShot, H, isMoving, newGame, newShot, POCKETS, R, shoot, step, targets, W } from "../src/pool";
import styles from "../styles/games.module.css";

const COLORS = ["#fff", "#f5c518", "#1546b0", "#d1201f", "#5b2a86", "#f07f13", "#11713a", "#7b1e22", "#111"];
const EDGE = 45;
const FULL_PULL = 220; // how far to drag for full power

function drawBall(ctx, b) {
  const color = COLORS[b.n > 8 ? b.n - 8 : b.n];
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y, R, 0, 7);
  ctx.fillStyle = b.n > 8 ? "#fff" : color;
  ctx.fill();
  ctx.clip();
  if (b.n > 8) {
    ctx.fillStyle = color;
    ctx.fillRect(b.x - R, b.y - R * 0.55, 2 * R, R * 1.1);
  }
  if (b.n) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, R * 0.5, 0, 7);
    ctx.fillStyle = "#fff";
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.font = "bold 8px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(b.n, b.x, b.y + 0.5);
  }
  ctx.restore();
}

// Where the cue ball would first touch something along this angle
function aimLine(balls, angle) {
  const cue = balls[0];
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let dist = Math.min(
    ux > 0 ? (W - R - cue.x) / ux : ux < 0 ? (R - cue.x) / ux : Infinity,
    uy > 0 ? (H - R - cue.y) / uy : uy < 0 ? (R - cue.y) / uy : Infinity
  );
  let hit = null;
  for (const b of balls) {
    if (b.n === 0 || b.in) continue;
    const along = (b.x - cue.x) * ux + (b.y - cue.y) * uy;
    const off = Math.abs((b.x - cue.x) * uy - (b.y - cue.y) * ux);
    if (along <= 0 || off >= 2 * R) continue;
    const d = along - Math.sqrt(4 * R * R - off * off);
    if (d < dist) [dist, hit] = [d, b];
  }
  return { x: cue.x + ux * dist, y: cue.y + uy * dist, hit };
}

function draw(ctx, game, aim, legalNumbers) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "#4a2612";
  ctx.fillRect(0, 0, W + 2 * EDGE, H + 2 * EDGE);
  ctx.translate(EDGE, EDGE);
  ctx.fillStyle = "#084d2a";
  ctx.fillRect(-14, -14, W + 28, H + 28);
  ctx.fillStyle = "#0c7a44";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,.25)";
  ctx.beginPath();
  ctx.moveTo(250, 0);
  ctx.lineTo(250, H);
  ctx.stroke();
  ctx.fillStyle = "#000";
  for (const p of POCKETS) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r - 3, 0, 7);
    ctx.fill();
  }
  for (const b of game.balls) if (!b.in) drawBall(ctx, b);
  if (!aim) return;

  const cue = game.balls[0];
  const end = aimLine(game.balls, aim.angle);
  ctx.strokeStyle = "rgba(255,255,255,.8)";
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(cue.x, cue.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(end.x, end.y, R, 0, 7);
  ctx.stroke();
  if (end.hit) {
    const a = Math.atan2(end.hit.y - end.y, end.hit.x - end.x);
    ctx.strokeStyle = legalNumbers.includes(end.hit.n) ? "gold" : "red";
    ctx.beginPath();
    ctx.moveTo(end.hit.x, end.hit.y);
    ctx.lineTo(end.hit.x + Math.cos(a) * 60, end.hit.y + Math.sin(a) * 60);
    ctx.stroke();
  }
  // The cue stick
  const back = R + 6 + aim.power * 90;
  ctx.strokeStyle = "#d8a663";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cue.x - Math.cos(aim.angle) * back, cue.y - Math.sin(aim.angle) * back);
  ctx.lineTo(cue.x - Math.cos(aim.angle) * (back + 260), cue.y - Math.sin(aim.angle) * (back + 260));
  ctx.stroke();
  ctx.lineWidth = 1;
}

export default function Pool() {
  const canvas = useRef();
  const [game, setGame] = useState(null);
  const [vsComputer, setVsComputer] = useState(true);
  const [aim, setAim] = useState(null); // { angle, power, from? }
  const [moving, setMoving] = useState(false);
  const [placing, setPlacing] = useState(false);

  // The rack is random, so build it in the browser only
  useEffect(() => setGame(newGame()), []);

  const computerTurn = vsComputer && game?.player === 1;
  const canPlay = game && !moving && !computerTurn && game.winner === null;
  const names = vsComputer ? ["You", "Computer"] : ["Player 1", "Player 2"];

  useEffect(() => {
    if (game && !moving) draw(canvas.current.getContext("2d"), game, canPlay && !placing ? aim : null, targets(game).map((b) => b.n));
  });

  const take = (current, angle, power) => {
    const shot = newShot();
    shoot(current.balls, angle, power);
    setAim(null);
    setMoving({ game: current, shot });
  };

  // Runs the balls until they stop, at the same speed on any screen
  useEffect(() => {
    if (!moving) return;
    const { game: current, shot } = moving;
    const ctx = canvas.current.getContext("2d");
    let last = performance.now();
    let owed = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      owed = Math.min(owed + (now - last) / (1000 / 60), 120);
      last = now;
      for (; owed >= 1 && isMoving(current.balls); owed--) step(current.balls, shot);
      draw(ctx, current);
      if (isMoving(current.balls)) return;
      clearInterval(timer);
      const next = finishShot(current, shot);
      setGame(next);
      setMoving(false);
      setPlacing(next.ballInHand && next.winner === null && !(vsComputer && next.player === 1));
    }, 1000 / 60);
    return () => clearInterval(timer);
  }, [moving, vsComputer]);

  useEffect(() => {
    if (!computerTurn || moving || game.winner !== null) return;
    const timer = setTimeout(() => {
      const { angle, power, place } = computerShot(game);
      if (place) Object.assign(game.balls[0], place);
      take(game, angle, power);
    }, 1000);
    return () => clearTimeout(timer);
  }, [computerTurn, game, moving]);

  const point = (e) => {
    const box = canvas.current.getBoundingClientRect();
    const scale = (W + 2 * EDGE) / box.width;
    return { x: (e.clientX - box.left) * scale - EDGE, y: (e.clientY - box.top) * scale - EDGE };
  };

  const onMove = (e) => {
    if (!canPlay) return;
    const p = point(e);
    const cue = game.balls[0];
    if (placing) {
      if (canPlace(game.balls, p.x, p.y)) {
        Object.assign(cue, p);
        setGame({ ...game });
      }
    } else if (aim?.from) {
      // Dragging back, away from where the cue points, adds power
      const pull = (aim.from.x - p.x) * Math.cos(aim.angle) + (aim.from.y - p.y) * Math.sin(aim.angle);
      setAim({ ...aim, power: Math.max(0, Math.min(1, pull / FULL_PULL)) });
    } else setAim({ angle: Math.atan2(p.y - cue.y, p.x - cue.x), power: 0 });
  };

  const onDown = (e) => {
    if (!canPlay) return;
    const p = point(e);
    const cue = game.balls[0];
    if (placing) {
      if (!canPlace(game.balls, p.x, p.y)) return;
      Object.assign(cue, p);
      return setPlacing(false);
    }
    canvas.current.setPointerCapture?.(e.pointerId);
    setAim({ angle: Math.atan2(p.y - cue.y, p.x - cue.x), power: 0, from: p });
  };

  const onUp = () => {
    if (!canPlay || !aim?.from) return;
    if (aim.power > 0.03) take(game, aim.angle, aim.power);
    else setAim({ angle: aim.angle, power: 0 });
  };

  const restart = (computer) => {
    setVsComputer(computer);
    setMoving(false);
    setPlacing(false);
    setAim(null);
    setGame(newGame());
  };

  return (
    <div className={styles.page}>
      <h2>8 Ball Pool</h2>
      <div className={styles.row}>
        {[["Against the computer", true], ["Two players", false]].map(([name, v]) => (
          <button key={name} className={`${styles.button} ${v === vsComputer ? styles.selected : ""}`} aria-pressed={v === vsComputer} onClick={() => restart(v)}>{name}</button>
        ))}
        <button className={styles.button} onClick={() => restart(vsComputer)}>New game</button>
      </div>
      <p className={styles.message} data-testid="message">
        {game && (game.winner !== null
          ? `${names[game.winner]} ${names[game.winner] === "You" ? "win" : "wins"}! ${game.message}`
          : `${names[game.player]}${game.groups[game.player] ? ` (${game.groups[game.player]})` : ""} to play. ${game.message}`)}
      </p>
      <canvas ref={canvas} width={W + 2 * EDGE} height={H + 2 * EDGE} className={styles.poolTable}
        onPointerMove={onMove} onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => setAim(null)} />
      <p className={styles.hint}>
        {placing ? "Click to place the cue ball." : `Point to aim, hold the button and pull back for power, then let go to shoot. Power: ${Math.round((aim?.power ?? 0) * 100)}%`}
      </p>
    </div>
  );
}
