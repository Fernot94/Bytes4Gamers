// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomInt } from "node:crypto";
import { readFileSync, writeFileSync, mkdtempSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

// The sources use bundler-style imports ("./deck"); copy them with full names so Node can load them
const root = fileURLToPath(new URL("..", import.meta.url));
const dir = mkdtempSync(path(tmpdir(), "b4g-"));
process.on("exit", () => rmSync(dir, { recursive: true, force: true }));
symlinkSync(path(root, "node_modules"), path(dir, "node_modules"));
const names = ["rules", "drawsValidations", "deck", "poker-engine", "blackjack", "roulette", "pool", "chess-ai", "jogo-do-galo"];
for (const n of names)
  writeFileSync(path(dir, `${n}.mjs`), readFileSync(path(root, "src", `${n}.js`), "utf8").replace(/from "(\.\/[\w-]+)"/g, 'from "$1.mjs"'));
const use = (n) => import(pathToFileURL(path(dir, `${n}.mjs`)));

const { handToString, getForce } = await use("rules");
const { getWinners } = await use("drawsValidations");
const poker = await use("poker-engine");
const bj = await use("blackjack");
const roulette = await use("roulette");
const pool = await use("pool");
const { bestMove } = await use("chess-ai");
const { Chess } = await import("chess.js");

const cards = (s) => s.split(" ").map((c) => ({ value: { A: 1, T: 10, J: 11, Q: 12, K: 13 }[c[0]] || Number(c[0]), suit: { h: "hearts", s: "spades", c: "clubs", d: "diamonds" }[c[1]] }));

test("poker hands are named correctly", () => {
  const hands = {
    "Ah Kh Qh Jh Th 2c 3d": "Royal Straight Flush", "9h Kh Qh Jh Th 2c 3d": "Straight Flush", "Ah 2h 3h 4h 5h Kc Kd": "Straight Flush",
    "9h 9c 9d 9s Th 2c 3d": "Four of a Kind", "9h 9c 9d Ts Th 2c 3d": "Full House", "Ah Ac Ad Ks Kh Kc 3d": "Full House",
    "Ah 9h 3h 4h 5h Kc Kd": "Flush", "Ah 2c 3h 4h 5s Kc Kd": "Straight", "Ts 9c 9h 8h 7s 6c 2d": "Straight",
    "9h 9c 9d As Th 2c 3d": "Three of a Kind", "9h 9c Td Ts Ah Ac 3d": "Two Pair", "9h 9c Td 2s Ah Kc 3d": "Pair", "9h 7c Td 2s Ah Kc 3d": "High Card",
  };
  for (const [h, name] of Object.entries(hands)) assert.equal(handToString(cards(h).slice(0, 5), cards(h).slice(5)), name, h);
  assert.equal(getForce(cards("9h 9c 9d Ts Th"), cards("2c 3d")), 6);
});

test("poker ties and kickers", () => {
  const w = (board, ...hands) => getWinners(cards(board), hands.map(cards)).length;
  const first = (board, ...hands) => { const h = hands.map(cards); return h.indexOf(getWinners(cards(board), h)[0]); };
  assert.equal(w("Ah Kh Qc Jd Ts", "2c 3d", "4c 5d"), 2);
  assert.equal(first("Ah Ac Kd Ks 2h", "Qc 3d", "Jc 4d"), 0);
  assert.equal(first("Ah Ac Kd Kc Qh", "Qs Qd", "As 2d"), 1); // QQQ+AA loses to AAA+KK
  assert.equal(first("9h 8c 7d 9s 2h", "Tc 6d", "Jc Td"), 1);
});

const newTable = (stacks, bigBlind = 10) => {
  const t = poker.createTable({ maxPlayers: 9, bigBlind });
  stacks.forEach((chips, i) => poker.join(t, { username: `p${i}`, chips }, 0));
  return t;
};

test("poker: blinds, turn order and raise limits", () => {
  const t = newTable([500, 500, 500]);
  poker.startHand(t, 0, randomInt);
  assert.deepEqual(t.players.map((p) => p.bet), [0, 5, 10]);
  assert.equal(t.turn, 0);
  assert.throws(() => poker.act(t, "p1", "call", 0, 0), /not your turn/);
  assert.throws(() => poker.act(t, "p0", "check", 0, 0), /cannot check/);
  assert.throws(() => poker.act(t, "p0", "raise", 15, 0), /Raise to/);
  assert.throws(() => poker.act(t, "p0", "raise", 9999, 0), /Raise to/);
  poker.act(t, "p0", "call", 0, 0);
  poker.act(t, "p1", "call", 0, 0);
  assert.equal(t.phase, "preflop"); // the big blind still gets to act
  poker.act(t, "p2", "check", 0, 0);
  assert.equal(t.phase, "flop");
  assert.equal(t.community.length, 3);
  assert.equal(t.turn, 1);
});

test("poker: side pots go only to those who matched them", () => {
  const t = newTable([50, 200, 500]);
  poker.startHand(t, 0, randomInt);
  t.players[0].cards = cards("Ah Ac");
  t.players[1].cards = cards("Kh Kc");
  t.players[2].cards = cards("7h 2c");
  t.deck = cards("9d 9s 3s 4s 6d 3c 5d Td Qs"); // pops from the end
  poker.act(t, "p0", "raise", 50, 0);
  poker.act(t, "p1", "raise", 200, 0);
  poker.act(t, "p2", "call", 0, 0);
  assert.equal(t.phase, "showdown");
  assert.deepEqual(t.players.map((p) => p.chips), [150, 300, 300]);
});

test("poker: other players' cards stay hidden", () => {
  const t = newTable([500, 500]);
  poker.startHand(t, 0, randomInt);
  const v = poker.viewFor(t, "p0", 0);
  assert.equal(v.players[0].cards.every(Boolean), true);
  assert.deepEqual(v.players[1].cards, [null, null]);
  assert.equal("deck" in v, false);
});

test("poker: 400 random hands never create or lose chips", () => {
  for (let g = 0; g < 40; g++) {
    const t = newTable(Array.from({ length: 2 + randomInt(6) }, () => 50 + randomInt(900)));
    let total = t.players.reduce((s, p) => s + p.chips, 0);
    for (let h = 0; h < 10; h++) {
      poker.startHand(t, 0, randomInt);
      let steps = 0;
      while (!["waiting", "showdown"].includes(t.phase)) {
        assert.ok(++steps < 500, "hand never ends");
        const p = t.players[t.turn];
        if (randomInt(40) === 0) { total -= poker.leave(t, t.players.find((q) => !q.left).username, 0); }
        else {
          const o = poker.options(t, t.turn);
          const r = randomInt(10);
          if (r < 3 && o.canRaise) poker.act(t, p.username, "raise", o.minRaiseTo + randomInt(o.maxRaiseTo - o.minRaiseTo + 1), 0);
          else if (r === 9) poker.act(t, p.username, "fold", 0, 0);
          else poker.act(t, p.username, o.canCheck ? "check" : "call", 0, 0);
        }
        const now = t.players.reduce((s, q) => s + q.chips + q.committed, 0);
        assert.equal(now, total);
        assert.ok(t.players.every((q) => q.chips >= 0));
      }
    }
  }
});

test("poker: bots play whole hands by themselves", () => {
  const t = newTable([500]);
  poker.addBot(t, 0);
  poker.addBot(t, 0);
  let now = 5000;
  let hands = 0;
  for (let i = 0; i < 400 && hands < 5; i++) {
    now += 2000;
    if (t.turn >= 0 && !t.players[t.turn].isBot) poker.act(t, "p0", poker.options(t, t.turn).canCheck ? "check" : "fold", 0, now);
    const before = t.phase;
    poker.tick(t, now, randomInt);
    if (t.phase === "showdown" && before !== "showdown") hands++;
  }
  assert.ok(hands >= 1);
});

test("poker: an absent player is folded, then loses the seat but keeps the chips", () => {
  const t = newTable([500, 500]);
  let now = 5000;
  const refunds = [];
  for (let i = 0; i < 40 && !refunds.length; i++) { now += 50000; refunds.push(...poker.tick(t, now, randomInt).refunds); }
  assert.equal(refunds.length, 1);
  assert.ok(refunds[0].chips > 0);
});

test("blackjack values and results", () => {
  assert.deepEqual(bj.handValue(cards("Ah 6c")), { total: 17, soft: true });
  assert.equal(bj.handValue(cards("Ah 6c Kd")).total, 17);
  assert.equal(bj.handValue(cards("Ah Ac 9d")).total, 21);
  const play = (deck, action) => { const g = bj.deal(cards(deck).reverse(), 100); if (g.status === "playing") bj[action](g); return [g.result, g.payout]; };
  assert.deepEqual(play("Ah Kc 9d 9s", "stand"), ["blackjack", 250]);
  assert.deepEqual(play("Ah Kc Ad Ks", "stand"), ["push", 100]);
  assert.deepEqual(play("Th 9c Td 8s", "stand"), ["win", 200]);
  assert.deepEqual(play("Th 9c Td Ts", "stand"), ["lose", 0]);
  assert.deepEqual(play("Th 9c Td 6s Kh", "stand"), ["win", 200]);
  assert.deepEqual(play("Th 6c Td 8s Kh", "hit"), ["bust", 0]);
  assert.deepEqual(play("6h 5c Td 8s Kh", "double"), ["win", 400]);
  const hidden = bj.viewOf(bj.deal(cards("Th 9c Td 8s").reverse(), 100));
  assert.deepEqual([hidden.dealer[1], hidden.dealerTotal], [null, 10]);
});

test("roulette pays every bet with the same house edge", () => {
  assert.deepEqual([...roulette.WHEEL].sort((a, b) => a - b), Array.from({ length: 37 }, (_, i) => i));
  for (const id of ["red", "black", "odd", "even", "low", "high", "dozen1", "dozen2", "dozen3", "column1", "column2", "column3", "n0", "n17"])
    assert.equal(roulette.WHEEL.reduce((s, n) => s + roulette.payout({ [id]: 1 }, n), 0), 36, id);
  assert.equal(roulette.isBet("constructor"), false);
});

test("pool: 12 computer games finish, with balls always on the table", () => {
  for (let k = 0; k < 12; k++) {
    let game = pool.newGame();
    let shots = 0;
    while (game.winner === null) {
      assert.ok(++shots < 400, "game never ends");
      const { angle, power, place } = pool.computerShot(game);
      if (place) Object.assign(game.balls[0], place);
      const shot = pool.newShot();
      pool.shoot(game.balls, angle, power);
      let frames = 0;
      while (pool.isMoving(game.balls)) { pool.step(game.balls, shot); assert.ok(++frames < 5000, "balls never stop"); }
      for (const b of game.balls) if (!b.in) assert.ok(b.x > -5 && b.x < 1005 && b.y > -20 && b.y < 520, `ball ${b.n} at ${b.x},${b.y}`);
      game = pool.finishShot(game, shot);
      assert.equal(game.balls[0].in, false);
    }
  }
});

test("pool: fouls and winning", () => {
  const g = { ...pool.newGame(), breaking: false, groups: ["solids", "stripes"] };
  assert.equal(pool.finishShot(g, { firstHit: 9, potted: [], railAfterHit: true }).ballInHand, true);
  assert.equal(pool.finishShot(g, { firstHit: 1, potted: [], railAfterHit: true }).player, 1);
  assert.equal(pool.finishShot(g, { firstHit: 1, potted: [8], railAfterHit: true }).winner, 1);
  g.balls.forEach((b) => { if (b.n > 0 && b.n <= 8) b.in = true; });
  assert.equal(pool.finishShot(g, { firstHit: 8, potted: [8], railAfterHit: true }).winner, 0);
  assert.equal(pool.finishShot(g, { firstHit: 8, potted: [8, 0], railAfterHit: true }).winner, 1);
});

test("chess computer finds mate, takes free pieces, and answers in time", () => {
  assert.equal(bestMove(new Chess("6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1"), 2).san, "Rd8#");
  assert.equal(bestMove(new Chess("4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1"), 2).san, "exd5");
  const start = Date.now();
  bestMove(new Chess("r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3"), 4, 1000);
  assert.ok(Date.now() - start < 1500);
});
