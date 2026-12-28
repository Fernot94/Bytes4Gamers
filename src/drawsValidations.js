import { compareScores, scoreHand } from "./rules";

//recebe cartas comunitarias e um array das cartas dos jogadores e retorna um array dos vencedores
export function getWinners(communityCards, playersCards) {
  const scores = playersCards.map((cards) => scoreHand(communityCards.concat(cards)));
  const best = scores.reduce((a, b) => (compareScores(a, b) >= 0 ? a : b));
  return playersCards.filter((_, i) => compareScores(scores[i], best) === 0);
}
