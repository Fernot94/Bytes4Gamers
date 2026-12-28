// Blackjack rules: one deck per hand, dealer stands on 17, blackjack pays 3:2.
export function handValue(cards) {
  let total = cards.reduce((sum, c) => sum + Math.min(c.value, 10), 0);
  const soft = cards.some((c) => c.value === 1) && total <= 11;
  if (soft) total += 10;
  return { total, soft };
}

export const isBlackjack = (cards) => cards.length === 2 && handValue(cards).total === 21;

export function deal(deck, bet) {
  const game = { deck, bet, player: [deck.pop(), deck.pop()], dealer: [deck.pop(), deck.pop()], status: "playing", result: null, payout: 0 };
  if (isBlackjack(game.player) || isBlackjack(game.dealer)) finish(game);
  return game;
}

export function hit(game) {
  game.player.push(game.deck.pop());
  if (handValue(game.player).total >= 21) stand(game);
}

export function stand(game) {
  if (handValue(game.player).total <= 21) {
    while (handValue(game.dealer).total < 17) game.dealer.push(game.deck.pop());
  }
  finish(game);
}

// The extra bet must already have been charged
export function double(game) {
  game.bet *= 2;
  game.player.push(game.deck.pop());
  stand(game);
}

function finish(game) {
  const player = handValue(game.player).total;
  const dealer = handValue(game.dealer).total;
  game.status = "done";
  if (isBlackjack(game.player) && !isBlackjack(game.dealer)) game.result = "blackjack";
  else if (player > 21) game.result = "bust";
  else if (isBlackjack(game.dealer) && !isBlackjack(game.player)) game.result = "lose";
  else if (dealer > 21 || player > dealer) game.result = "win";
  else game.result = player === dealer ? "push" : "lose";
  game.payout = { blackjack: Math.floor(game.bet * 2.5), win: game.bet * 2, push: game.bet, lose: 0, bust: 0 }[game.result];
}

export function viewOf(game) {
  if (!game) return null;
  const playing = game.status === "playing";
  return {
    bet: game.bet, player: game.player, playerTotal: handValue(game.player).total, status: game.status, result: game.result, payout: game.payout,
    dealer: playing ? [game.dealer[0], null] : game.dealer,
    dealerTotal: handValue(playing ? [game.dealer[0]] : game.dealer).total,
    canDouble: playing && game.player.length === 2,
  };
}
