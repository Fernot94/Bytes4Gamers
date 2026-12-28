// A small chess opponent: alpha-beta search on material and piece placement.
import { Chess } from "chess.js";

const OUT_OF_TIME = new Error("out of time");
let deadline = 0;

const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

function evaluate(chess) {
  let score = 0;
  let pieces = 0;
  const board = chess.board();
  board.forEach((row) => row.forEach((s) => s && s.type !== "p" && pieces++));
  board.forEach((row, r) =>
    row.forEach((s, c) => {
      if (!s) return;
      const centre = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); // 0 at the edge, 3 in the middle
      const advance = s.color === "w" ? 6 - r : r - 1;
      let v = VALUE[s.type];
      if (s.type === "p") v += advance * (pieces < 8 ? 12 : 4) + centre * 6;
      else if (s.type === "n" || s.type === "b") v += centre * 10;
      else if (s.type === "q") v += centre * 2;
      else if (s.type === "k") v += pieces < 8 ? centre * 10 : centre * -15;
      score += s.color === "w" ? v : -v;
    })
  );
  return chess.turn() === "w" ? score : -score;
}

const order = (m) => (m.captured ? 10 * VALUE[m.captured] - VALUE[m.piece] / 10 + 1000 : 0) + (m.promotion ? VALUE[m.promotion] : 0);

function search(chess, depth, alpha, beta, ply) {
  if (Date.now() > deadline) throw OUT_OF_TIME;
  if (chess.isDraw()) return 0;
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return chess.isCheck() ? -MATE + ply : 0;
  const quiet = depth <= 0;
  if (quiet) {
    // At the end of the search, only follow captures so exchanges are finished
    const standing = evaluate(chess);
    if (standing >= beta || depth <= -3) return standing;
    alpha = Math.max(alpha, standing);
  }
  const list = quiet ? moves.filter((m) => m.captured) : moves;
  list.sort((a, b) => order(b) - order(a));
  for (const m of list) {
    chess.move(m);
    const score = -search(chess, depth - 1, -beta, -alpha, ply + 1);
    chess.undo();
    if (score >= beta) return score;
    alpha = Math.max(alpha, score);
  }
  return alpha;
}

// Looks one move deeper each time until maxDepth, or until limitMs runs out
export function bestMove(game, maxDepth, limitMs = 1500, random = Math.random) {
  const chess = new Chess(game.fen());
  deadline = Date.now() + limitMs;
  let list = chess.moves({ verbose: true }).sort((a, b) => order(b) - order(a));
  let answer = list[0] ?? null;
  try {
    for (let depth = 1; depth <= maxDepth; depth++) {
      let best = -Infinity;
      const scored = [];
      for (const m of list) {
        chess.move(m);
        // A little noise so that games differ
        const score = -search(chess, depth - 1, -Infinity, best === -Infinity ? Infinity : -best + 10, 1) + random() * 8;
        chess.undo();
        scored.push([score, m]);
        best = Math.max(best, score);
      }
      list = scored.sort((a, b) => b[0] - a[0]).map(([, m]) => m);
      answer = list[0];
      if (best > MATE - 100) break;
    }
  } catch (err) {
    if (err !== OUT_OF_TIME) throw err;
  }
  return answer;
}
