import { randomInt } from "crypto";
import { getHand, saveHand } from "../../src/backend-data/blackjack";
import { giveChips, takeChips } from "../../src/backend-data/users";
import { withUser } from "../../src/backend-services/api";
import { deal, double, hit, stand, viewOf } from "../../src/blackjack";
import { Deck } from "../../src/deck";
import { GameError } from "../../src/poker-engine";

export default withUser({
  GET: async (req, res, user) => res.status(200).json({ game: viewOf(await getHand(user._id)) }),

  POST: async (req, res, user) => {
    const { action, bet } = req.body;
    const previous = await getHand(user._id);
    const playing = previous?.status === "playing";
    let game = previous && structuredClone({ ...previous, _id: undefined });
    let charge = 0;

    if (action === "deal") {
      if (playing) throw new GameError("Finish the current hand first.");
      if (!Number.isSafeInteger(bet) || bet <= 0) throw new GameError("Place a bet first.");
      charge = bet;
    } else {
      if (!playing) throw new GameError("Deal a new hand first.");
      if (action === "double") {
        if (previous.player.length !== 2) throw new GameError("You can only double on your first two cards.");
        charge = previous.bet;
      }
    }
    if (charge && !(await takeChips(user.username, charge))) throw new GameError("You do not have enough chips.");

    if (action === "deal") game = deal(new Deck().shuffle(randomInt).getDeck(), bet);
    else if (action === "hit") hit(game);
    else if (action === "stand") stand(game);
    else if (action === "double") double(game);
    else throw new GameError("Unknown action.");

    if (!(await saveHand(user._id, previous, game))) {
      await giveChips(user.username, charge);
      throw new GameError("That hand has already moved on, please try again.");
    }
    if (game.status === "done") await giveChips(user.username, game.payout);
    return res.status(200).json({ game: viewOf(game) });
  },
});
