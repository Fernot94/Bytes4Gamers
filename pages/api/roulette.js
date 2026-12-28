import { randomInt } from "crypto";
import { giveChips, takeChips } from "../../src/backend-data/users";
import { withUser } from "../../src/backend-services/api";
import { GameError } from "../../src/poker-engine";
import { isBet, payout } from "../../src/roulette";

export default withUser({
  POST: async (req, res, user) => {
    const bets = req.body.bets ?? {};
    const entries = Object.entries(bets);
    if (entries.length === 0) throw new GameError("Place a bet first.");
    if (!entries.every(([id, amount]) => isBet(id) && Number.isSafeInteger(amount) && amount > 0)) throw new GameError("Invalid bet.");
    const total = entries.reduce((sum, [, amount]) => sum + amount, 0);
    if (!(await takeChips(user.username, total))) throw new GameError("You do not have enough chips.");
    const number = randomInt(37);
    const won = payout(bets, number);
    await giveChips(user.username, won);
    return res.status(200).json({ number, total, won });
  },
});
