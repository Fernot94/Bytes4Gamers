// 8-ball pool: physics and rules, with no drawing. Units: the cloth is 1000 x 500.
export const W = 1000;
export const H = 500;
export const R = 11.25;
export const POCKETS = [
  { x: -2, y: -2, r: 28 }, { x: 500, y: -14, r: 24 }, { x: 1002, y: -2, r: 28 },
  { x: -2, y: 502, r: 28 }, { x: 500, y: 514, r: 24 }, { x: 1002, y: 502, r: 28 },
];
export const MAX_SPEED = 32;
const FRICTION = 0.06;
const HEAD = { x: 250, y: 250 };
const FOOT = { x: 730, y: 250 };

export const groupOf = (n) => (n === 0 ? "cue" : n === 8 ? "eight" : n < 8 ? "solids" : "stripes");
export const other = (player) => 1 - player;

export function newGame(random = Math.random) {
  // Rack: 1 in front, 8 in the middle, one of each group in the back corners
  const rest = [2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  const take = (test) => {
    const options = rest.filter(test);
    const n = options[Math.floor(random() * options.length)];
    rest.splice(rest.indexOf(n), 1);
    return n;
  };
  const corners = [take((n) => n < 8), take((n) => n > 8)];
  if (random() < 0.5) corners.reverse();
  const order = Array.from({ length: 15 }, (_, i) =>
    i === 0 ? 1 : i === 4 ? 8 : i === 10 ? corners[0] : i === 14 ? corners[1] : null
  ).map((n) => n ?? take(() => true));

  const balls = [{ n: 0, ...HEAD, vx: 0, vy: 0, in: false }];
  let i = 0;
  for (let row = 0; row < 5; row++)
    for (let k = 0; k <= row; k++)
      balls.push({ n: order[i++], x: FOOT.x + row * R * 1.75, y: FOOT.y + (k - row / 2) * (2 * R + 0.3), vx: 0, vy: 0, in: false });
  return { balls, player: 0, groups: [null, null], ballInHand: false, breaking: true, winner: null, message: "Break!" };
}

export const isMoving = (balls) => balls.some((b) => !b.in && (b.vx || b.vy));
export const newShot = () => ({ firstHit: null, potted: [], railAfterHit: false });

export function shoot(balls, angle, power) {
  const speed = Math.max(0.03, Math.min(1, power)) * MAX_SPEED;
  balls[0].vx = Math.cos(angle) * speed;
  balls[0].vy = Math.sin(angle) * speed;
}

// Advances one frame and writes down what happened in shot
export function step(balls, shot) {
  const live = balls.filter((b) => !b.in);
  const fastest = Math.max(...live.map((b) => Math.hypot(b.vx, b.vy)));
  const parts = Math.max(1, Math.ceil(fastest / (R / 3)));
  for (let s = 0; s < parts; s++) {
    for (const b of live) {
      if (b.in) continue;
      b.x += b.vx / parts;
      b.y += b.vy / parts;
      if (POCKETS.some((p) => Math.hypot(b.x - p.x, b.y - p.y) < p.r)) {
        Object.assign(b, { in: true, vx: 0, vy: 0 });
        shot.potted.push(b.n);
        continue;
      }
      const inSideMouth = Math.abs(b.x - 500) < 20;
      let rail = false;
      if ((b.x < R && b.vx < 0) || (b.x > W - R && b.vx > 0)) {
        b.vx *= -0.8;
        rail = true;
      }
      if (!inSideMouth && ((b.y < R && b.vy < 0) || (b.y > H - R && b.vy > 0))) {
        b.vy *= -0.8;
        rail = true;
      }
      b.x = Math.max(R, Math.min(W - R, b.x));
      if (!inSideMouth) b.y = Math.max(R, Math.min(H - R, b.y));
      if (rail && shot.firstHit !== null) shot.railAfterHit = true;
    }
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) collide(live[i], live[j], shot);
  }
  for (const b of live) {
    const v = Math.hypot(b.vx, b.vy);
    const k = v <= FRICTION ? 0 : ((v - FRICTION) / v) * 0.992;
    b.vx *= k;
    b.vy *= k;
  }
}

function collide(a, b, shot) {
  if (a.in || b.in) return;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d >= 2 * R || d === 0) return;
  const nx = dx / d;
  const ny = dy / d;
  const push = (2 * R - d) / 2;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
  const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (speed <= 0) return;
  if (a.n === 0 && shot.firstHit === null) shot.firstHit = b.n;
  const impulse = speed * 0.975;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
}

export function canPlace(balls, x, y) {
  return x >= R && x <= W - R && y >= R && y <= H - R &&
    !POCKETS.some((p) => Math.hypot(p.x - x, p.y - y) < p.r + 2) &&
    !balls.some((b) => b.n !== 0 && !b.in && Math.hypot(b.x - x, b.y - y) < 2 * R + 0.5);
}

function spot(balls, ball, { x, y }) {
  for (let d = 0; d < W; d += 4)
    for (const side of [1, -1])
      if (canPlace(balls.filter((b) => b !== ball), x + d * side, y)) return Object.assign(ball, { x: x + d * side, y, vx: 0, vy: 0, in: false });
}

const left = (balls, group) => balls.filter((b) => !b.in && groupOf(b.n) === group).length;

// Which balls may the player hit first?
export function targets(game) {
  const group = game.groups[game.player];
  const live = game.balls.filter((b) => !b.in && b.n !== 0);
  if (!group) return live.filter((b) => b.n !== 8);
  return left(game.balls, group) ? live.filter((b) => groupOf(b.n) === group) : live.filter((b) => b.n === 8);
}

// Call when every ball has stopped. Returns the game after the rules are applied.
export function finishShot(game, shot) {
  const { balls, player } = game;
  const g = { ...game, groups: [...game.groups], breaking: false, ballInHand: false };
  const mine = g.groups[player];
  const potted = shot.potted.filter((n) => n !== 0);
  const scratch = shot.potted.includes(0);
  // Was the 8 the right ball to hit when the shot was played?
  const clearedBefore = mine && left(balls, mine) + potted.filter((n) => groupOf(n) === mine).length === 0;

  let foul = null;
  if (scratch) foul = "Cue ball potted";
  else if (shot.firstHit === null) foul = "No ball was hit";
  else if (!game.breaking && !mine && shot.firstHit === 8) foul = "The 8 was hit first";
  else if (mine && groupOf(shot.firstHit) !== (clearedBefore ? "eight" : mine)) foul = "Wrong ball hit first";
  else if (!potted.length && !shot.railAfterHit) foul = "No ball reached a cushion";

  if (scratch) spot(balls, balls[0], HEAD);

  if (potted.includes(8)) {
    if (game.breaking) spot(balls, balls.find((b) => b.n === 8), FOOT);
    else {
      const won = clearedBefore && !foul;
      g.winner = won ? player : other(player);
      g.message = won ? "8 ball potted!" : "8 ball potted too early or on a foul.";
      return g;
    }
  }

  const coloured = potted.filter((n) => n !== 8);
  if (!mine && !game.breaking && !foul && coloured.length) {
    const group = groupOf(coloured[0]);
    g.groups[player] = group;
    g.groups[other(player)] = group === "solids" ? "stripes" : "solids";
  }
  const keepsTurn = !foul && (g.groups[player] ? coloured.some((n) => groupOf(n) === g.groups[player]) : coloured.length > 0);
  if (!keepsTurn) g.player = other(player);
  g.ballInHand = Boolean(foul);
  g.message = foul ? `Foul: ${foul}. Ball in hand.` : keepsTurn ? "Nice! Shoot again." : "";
  return g;
}

// Does a ball moving from a to b pass clear of the other balls?
function clear(balls, a, b, ignore) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return !balls.some((c) => {
    if (c.in || ignore.includes(c.n)) return false;
    const along = ((c.x - a.x) * dx + (c.y - a.y) * dy) / len;
    if (along < 0 || along > len) return Math.hypot(c.x - b.x, c.y - b.y) < 2 * R - 0.5;
    return Math.abs((c.x - a.x) * dy - (c.y - a.y) * dx) / len < 2 * R;
  });
}

function bestShot(game, cue) {
  let best = null;
  for (const t of targets(game)) {
    for (const [i, p] of POCKETS.entries()) {
      const side = i % 3 === 1;
      const aim = { x: p.x, y: side ? (p.y < 0 ? 0 : H) : p.y };
      const d = Math.hypot(aim.x - t.x, aim.y - t.y);
      const ux = (aim.x - t.x) / d;
      const uy = (aim.y - t.y) / d;
      if (side && Math.abs(uy) < 0.6) continue;
      const ghost = { x: t.x - ux * 2 * R, y: t.y - uy * 2 * R };
      if (ghost.x < R || ghost.x > W - R || ghost.y < R || ghost.y > H - R) continue;
      const cd = Math.hypot(ghost.x - cue.x, ghost.y - cue.y);
      const cut = ((ghost.x - cue.x) * ux + (ghost.y - cue.y) * uy) / (cd || 1);
      if (cut < 0.3 || !clear(game.balls, cue, ghost, [0, t.n]) || !clear(game.balls, t, aim, [0, t.n])) continue;
      const score = cut * 2 - d / 600 - cd / 1200;
      if (!best || score > best.score)
        best = { score, angle: Math.atan2(ghost.y - cue.y, ghost.x - cue.x), power: Math.min(0.9, 0.25 + (d / cut + cd) / 1900) };
    }
  }
  return best;
}

// The computer's shot: { angle, power, place? }
export function computerShot(game, random = Math.random) {
  const cue = game.balls[0];
  if (game.breaking) return { angle: (random() - 0.5) * 0.02, power: 1 };
  let place;
  let shot = bestShot(game, cue);
  if (game.ballInHand) {
    for (let i = 0; i < 150; i++) {
      const spotAt = { x: R + random() * (W - 2 * R), y: R + random() * (H - 2 * R) };
      if (!canPlace(game.balls, spotAt.x, spotAt.y)) continue;
      const s = bestShot(game, spotAt);
      if (s && (!shot || s.score > shot.score)) [shot, place] = [s, spotAt];
    }
  }
  if (!shot) {
    const list = targets(game);
    const t = list.find((b) => clear(game.balls, cue, b, [0, b.n])) || list[0];
    shot = { angle: Math.atan2(t.y - cue.y, t.x - cue.x), power: 0.5 };
  }
  return { angle: shot.angle + (random() - 0.5) * 0.02, power: shot.power, place };
}
