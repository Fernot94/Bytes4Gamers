// Avaliação de mãos de poker. As cartas são { value: 1..13, suit }, com o ás = 1.

const NAMES = ["High Card", "Pair", "Two Pair", "Three of a Kind", "Straight", "Flush", "Full House", "Four of a Kind", "Straight Flush"];

// Carta mais alta da melhor sequência em values (ás = 14), ou 0 se não houver
function straightHigh(values) {
  const set = new Set(values);
  if (set.has(14)) set.add(1);
  for (let high = 14; high >= 5; high--) {
    if ([0, 1, 2, 3, 4].every((d) => set.has(high - d))) return high;
  }
  return 0;
}

// Devolve [força, ...desempates]; compara-se posição a posição com compareScores
export function scoreHand(cards) {
  const all = cards.map((c) => ({ value: c.value === 1 ? 14 : c.value, suit: c.suit }));
  const values = all.map((c) => c.value).sort((a, b) => b - a);

  const bySuit = {};
  all.forEach((c) => (bySuit[c.suit] = bySuit[c.suit] || []).push(c.value));
  const flush = Object.values(bySuit).find((s) => s.length >= 5)?.sort((a, b) => b - a);
  if (flush && straightHigh(flush)) return [8, straightHigh(flush)];

  const counts = {};
  values.forEach((v) => (counts[v] = (counts[v] || 0) + 1));
  const withCount = (min) => Object.keys(counts).map(Number).filter((v) => counts[v] >= min).sort((a, b) => b - a);
  const kickers = (used, n) => withCount(1).filter((v) => !used.includes(v)).slice(0, n);

  const [four] = withCount(4);
  if (four) return [7, four, ...kickers([four], 1)];
  const [three] = withCount(3);
  const pairs = withCount(2).filter((v) => v !== three);
  if (three && pairs.length) return [6, three, pairs[0]];
  if (flush) return [5, ...flush.slice(0, 5)];
  if (straightHigh(values)) return [4, straightHigh(values)];
  if (three) return [3, three, ...kickers([three], 2)];
  if (pairs.length >= 2) return [2, pairs[0], pairs[1], ...kickers(pairs.slice(0, 2), 1)];
  if (pairs.length === 1) return [1, pairs[0], ...kickers(pairs, 3)];
  return [0, ...values.slice(0, 5)];
}

export function compareScores(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0);
  }
  return 0;
}

//Retorna a força da mão de um jogador, varia de 0 a 8
export function getForce(communityCards, playerCards) {
  return scoreHand(communityCards.concat(playerCards))[0];
}

export function handToString(communityCards, playerCards) {
  const score = scoreHand(communityCards.concat(playerCards));
  return score[0] === 8 && score[1] === 14 ? "Royal Straight Flush" : NAMES[score[0]];
}
