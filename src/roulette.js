// European roulette (single zero)
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];

export const colorOf = (n) => (n === 0 ? "green" : RED.includes(n) ? "red" : "black");

// Each bet is [does it win on n?, total returned per chip]
const BETS = {
  red: [(n) => colorOf(n) === "red", 2],
  black: [(n) => colorOf(n) === "black", 2],
  even: [(n) => n > 0 && n % 2 === 0, 2],
  odd: [(n) => n % 2 === 1, 2],
  low: [(n) => n >= 1 && n <= 18, 2],
  high: [(n) => n >= 19, 2],
};
[1, 2, 3].forEach((d) => {
  BETS[`dozen${d}`] = [(n) => n > (d - 1) * 12 && n <= d * 12, 3];
  BETS[`column${d}`] = [(n) => n > 0 && (n - d) % 3 === 0, 3];
});
WHEEL.forEach((number) => (BETS[`n${number}`] = [(n) => n === number, 36]));

export const isBet = (id) => Object.prototype.hasOwnProperty.call(BETS, id);

// bets: { betId: amount }
export function payout(bets, number) {
  return Object.entries(bets).reduce((sum, [id, amount]) => sum + (BETS[id][0](number) ? amount * BETS[id][1] : 0), 0);
}
