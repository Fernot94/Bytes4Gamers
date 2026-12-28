// Texas Hold'em: pure table logic. Every function changes the table it is given.
// The server is the only one to run it, so nobody sees or edits another player's cards.
import { Deck } from "./deck";
import { getWinners } from "./drawsValidations";
import { compareScores, handToString, scoreHand } from "./rules";

export const TURN_MS = 45000;
export const NEXT_HAND_MS = 7000;
export const BOT_MS = 1200;
const BOT_NAMES = ["Ace", "Bluff", "Chip", "Dealer Dan", "Echo", "Flush", "Gambit", "River"];

export class GameError extends Error {}

export function createTable({ maxPlayers, bigBlind }) {
  return {
    maxPlayers, bigBlind, players: [], dealer: -1, phase: "waiting", community: [], deck: [],
    currentBet: 0, minRaise: bigBlind, turn: -1, turnStartedAt: 0, nextHandAt: 0, result: null, version: 0,
  };
}

export const seated = (t) => t.players.filter((p) => !p.left);
const live = (t) => t.players.filter((p) => p.inRound);
const inHand = (t) => !["waiting", "showdown"].includes(t.phase);
const canPlay = (p) => !p.left && p.chips > 0;
const findIndex = (t, username) => t.players.findIndex((p) => !p.left && p.username === username);

export function join(t, { username, chips, isBot = false }, now) {
  if (findIndex(t, username) !== -1) throw new GameError("You are already at this table.");
  if (seated(t).length >= t.maxPlayers) throw new GameError("This table is full.");
  t.players.push({ username, isBot, chips, cards: [], bet: 0, committed: 0, inRound: false, allIn: false, acted: false, missed: 0, left: false });
  if (t.phase === "waiting") t.nextHandAt = now + 3000;
}

export function addBot(t, now) {
  const name = BOT_NAMES.map((n) => `${n} (bot)`).find((n) => !t.players.some((p) => p.username === n));
  if (!name) throw new GameError("No more bots available.");
  join(t, { username: name, chips: t.bigBlind * 50, isBot: true }, now);
}

// Returns the chips to give back to the player
export function leave(t, username, now) {
  const i = findIndex(t, username);
  if (i === -1) throw new GameError("You are not at this table.");
  const p = t.players[i];
  const refund = p.chips;
  p.chips = 0;
  p.left = true;
  if (p.inRound && inHand(t)) {
    p.inRound = false;
    if (live(t).length === 1 || t.turn === i) proceed(t, i, now);
  }
  return refund;
}

function nextIndex(t, from, test) {
  for (let k = 1; k <= t.players.length; k++) {
    const i = (from + k + t.players.length) % t.players.length;
    if (test(t.players[i])) return i;
  }
  return -1;
}

function pay(t, p, amount) {
  const paid = Math.min(amount, p.chips);
  p.chips -= paid;
  p.bet += paid;
  p.committed += paid;
  if (p.chips === 0) p.allIn = true;
}

export function startHand(t, now, randomInt) {
  const goneBefore = t.players.filter((p, i) => p.left && i <= t.dealer).length;
  t.dealer -= goneBefore;
  t.players = t.players.filter((p) => !p.left && !(p.isBot && p.chips === 0));
  Object.assign(t, { community: [], result: null, turn: -1, currentBet: t.bigBlind, minRaise: t.bigBlind, nextHandAt: 0 });
  t.players.forEach((p) => Object.assign(p, { cards: [], bet: 0, committed: 0, allIn: false, acted: false, inRound: canPlay(p) }));
  if (live(t).length < 2) {
    t.players.forEach((p) => (p.inRound = false));
    t.phase = "waiting";
    return;
  }
  t.deck = new Deck().shuffle(randomInt).getDeck();
  t.phase = "preflop";
  t.dealer = nextIndex(t, t.dealer, (p) => p.inRound);
  const inRound = (p) => p.inRound;
  // Heads-up, the dealer posts the small blind
  const sb = live(t).length === 2 ? t.dealer : nextIndex(t, t.dealer, inRound);
  const bb = nextIndex(t, sb, inRound);
  t.smallBlindIndex = sb;
  t.bigBlindIndex = bb;
  live(t).forEach((p) => (p.cards = [t.deck.pop(), t.deck.pop()]));
  pay(t, t.players[sb], Math.floor(t.bigBlind / 2));
  pay(t, t.players[bb], t.bigBlind);
  proceed(t, bb, now);
}

function needsToAct(t, p) {
  if (!p.inRound || p.allIn) return false;
  return p.bet < t.currentBet || (!p.acted && live(t).filter((q) => !q.allIn).length > 1);
}

function proceed(t, from, now) {
  if (live(t).length === 1) return settle(t, now);
  const next = nextIndex(t, from, (p) => needsToAct(t, p));
  if (next !== -1) {
    t.turn = next;
    t.turnStartedAt = now;
    return;
  }
  nextStreet(t, now);
}

function nextStreet(t, now) {
  t.players.forEach((p) => Object.assign(p, { bet: 0, acted: false }));
  t.currentBet = 0;
  t.minRaise = t.bigBlind;
  if (t.phase === "river") return settle(t, now);
  t.phase = { preflop: "flop", flop: "turn", turn: "river" }[t.phase];
  t.deck.pop(); // burn
  for (let i = t.phase === "flop" ? 3 : 1; i > 0; i--) t.community.push(t.deck.pop());
  proceed(t, t.dealer, now);
}

export function pot(t) {
  return t.players.reduce((sum, p) => sum + p.committed, 0);
}

function settle(t, now) {
  const contenders = live(t);
  const showdown = contenders.length > 1;
  const won = new Map();
  const give = (p, amount) => won.set(p, (won.get(p) || 0) + amount);
  const owed = t.players.map((p) => p.committed);
  let lastWinner = contenders[0];

  // One pass per side pot: each all-in player can only win what they matched
  while (contenders.some((p) => owed[t.players.indexOf(p)] > 0)) {
    const eligible = contenders.filter((p) => owed[t.players.indexOf(p)] > 0);
    const level = Math.min(...eligible.map((p) => owed[t.players.indexOf(p)]));
    let amount = 0;
    owed.forEach((o, i) => {
      const part = Math.min(o, level);
      owed[i] -= part;
      amount += part;
    });
    let winners = eligible;
    if (eligible.length > 1) {
      const hands = getWinners(t.community, eligible.map((p) => p.cards));
      winners = eligible.filter((p) => hands.includes(p.cards));
    }
    // Odd chips go to the first winner after the dealer
    const n = t.players.length;
    const distance = (p) => (t.players.indexOf(p) - t.dealer - 1 + n) % n;
    winners = [...winners].sort((a, b) => distance(a) - distance(b));
    const share = Math.floor(amount / winners.length);
    winners.forEach((p, i) => give(p, share + (i < amount % winners.length ? 1 : 0)));
    lastWinner = winners[0];
  }
  const leftover = owed.reduce((a, b) => a + b, 0);
  if (leftover) give(lastWinner, leftover);

  won.forEach((amount, p) => (p.chips += amount));
  t.result = {
    showdown,
    winners: [...won].map(([p, amount]) => ({
      username: p.username, amount, hand: showdown ? handToString(t.community, p.cards) : null,
    })),
  };
  t.players.forEach((p) => Object.assign(p, { bet: 0, committed: 0 }));
  Object.assign(t, { phase: "showdown", turn: -1, currentBet: 0, nextHandAt: now + NEXT_HAND_MS });
}

export function options(t, i) {
  const p = t.players[i];
  const max = p.bet + p.chips;
  const toCall = Math.min(t.currentBet - p.bet, p.chips);
  return {
    toCall,
    canCheck: p.bet >= t.currentBet,
    // A player who already acted may only call a short all-in, not raise again
    canRaise: !p.acted && max > t.currentBet && live(t).some((q) => q !== p && !q.allIn),
    minRaiseTo: Math.min(t.currentBet + t.minRaise, max),
    maxRaiseTo: max,
  };
}

export function act(t, username, action, amount, now) {
  const i = findIndex(t, username);
  if (!inHand(t) || i === -1 || t.turn !== i) throw new GameError("It is not your turn.");
  const p = t.players[i];
  const o = options(t, i);
  if (action === "fold") {
    p.inRound = false;
  } else if (action === "check") {
    if (!o.canCheck) throw new GameError("You cannot check, there is a bet to call.");
  } else if (action === "call") {
    pay(t, p, t.currentBet - p.bet);
  } else if (action === "raise") {
    if (!o.canRaise) throw new GameError("You cannot raise now.");
    if (!Number.isInteger(amount) || amount < o.minRaiseTo || amount > o.maxRaiseTo || amount <= t.currentBet)
      throw new GameError(`Raise to between ${o.minRaiseTo} and ${o.maxRaiseTo}.`);
    const by = amount - t.currentBet;
    pay(t, p, amount - p.bet);
    if (by >= t.minRaise) {
      t.minRaise = by;
      t.players.forEach((q) => (q.acted = false));
    }
    t.currentBet = amount;
  } else throw new GameError("Unknown action.");
  p.acted = true;
  p.missed = 0;
  proceed(t, i, now);
}

// Estimated chance to win, by dealing random boards and opponents
function winChance(t, me, rounds = 80) {
  const known = [...me.cards, ...t.community];
  const rest = new Deck().getDeck().filter((c) => !known.some((k) => k.value === c.value && k.suit === c.suit));
  const opponents = live(t).length - 1;
  let wins = 0;
  for (let r = 0; r < rounds; r++) {
    const need = 5 - t.community.length + opponents * 2;
    for (let i = 0; i < need; i++) {
      const j = i + Math.floor(Math.random() * (rest.length - i));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    const board = t.community.concat(rest.slice(opponents * 2, need));
    const mine = scoreHand(board.concat(me.cards));
    let best = 1;
    for (let k = 0; k < opponents; k++) {
      const c = compareScores(mine, scoreHand(board.concat(rest.slice(k * 2, k * 2 + 2))));
      if (c < 0) best = 0;
      else if (c === 0 && best === 1) best = 0.5;
    }
    wins += best;
  }
  return wins / rounds;
}

function botAct(t, i, now) {
  const p = t.players[i];
  const o = options(t, i);
  const chance = winChance(t, p);
  const total = pot(t);
  const price = o.toCall / (total + o.toCall || 1);
  const strong = chance > 0.5 + 0.4 / live(t).length;
  if (o.canRaise && ((strong && Math.random() < 0.6) || Math.random() < 0.05)) {
    const size = t.currentBet + Math.floor(total * (0.4 + Math.random() * 0.4));
    const to = Math.max(o.minRaiseTo, Math.min(o.maxRaiseTo, size));
    return act(t, p.username, "raise", to, now);
  }
  if (o.canCheck) return act(t, p.username, "check", 0, now);
  return act(t, p.username, chance > price + 0.03 ? "call" : "fold", 0, now);
}

// Moves the table on with time: bots, players who ran out of time, next hand.
// Returns { changed, refunds: [{ username, chips }] }
export function tick(t, now, randomInt) {
  const refunds = [];
  if (inHand(t)) {
    const p = t.players[t.turn];
    if (p.isBot && now - t.turnStartedAt >= BOT_MS) botAct(t, t.turn, now);
    else if (!p.isBot && now - t.turnStartedAt >= TURN_MS) {
      const missed = p.missed + 1;
      act(t, p.username, options(t, t.turn).canCheck ? "check" : "fold", 0, now);
      p.missed = missed;
      if (missed >= 2) refunds.push({ username: p.username, chips: leave(t, p.username, now) });
    } else return { changed: false, refunds };
    return { changed: true, refunds };
  }
  const ready = t.players.filter(canPlay);
  if (now >= t.nextHandAt && ready.length >= 2 && ready.some((p) => !p.isBot)) {
    startHand(t, now, randomInt);
    return { changed: true, refunds };
  }
  return { changed: false, refunds };
}

// What one player is allowed to see
export function viewFor(t, username, now) {
  const me = findIndex(t, username);
  const reveal = t.phase === "showdown" && t.result?.showdown;
  return {
    _id: t._id, maxPlayers: t.maxPlayers, bigBlind: t.bigBlind, phase: t.phase, community: t.community,
    pot: pot(t), currentBet: t.currentBet, result: t.result,
    secondsLeft: inHand(t) ? Math.max(0, Math.ceil((t.turnStartedAt + TURN_MS - now) / 1000)) : null,
    seated: me !== -1,
    options: inHand(t) && me !== -1 && t.turn === me ? options(t, me) : null,
    players: t.players
      .map((p, i) => ({
        username: p.username, isBot: p.isBot, chips: p.chips, bet: p.bet, inRound: p.inRound, allIn: p.allIn, left: p.left,
        isMe: i === me, isTurn: t.turn === i, isDealer: t.phase !== "waiting" && t.dealer === i,
        cards: !p.inRound ? [] : i === me || reveal ? p.cards : p.cards.map(() => null),
      }))
      .filter((p) => !p.left),
  };
}
