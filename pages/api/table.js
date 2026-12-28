import { addTable } from "../../src/backend-data/tables";
import { giveChips, takeChips } from "../../src/backend-data/users";
import { withUser } from "../../src/backend-services/api";
import { playTable } from "../../src/backend-services/poker";
import { act, addBot, createTable, GameError, join, leave, seated, viewFor } from "../../src/poker-engine";

const BIG_BLINDS = [10, 50, 100, 250, 500, 1000, 1500, 3000, 10000];

async function joinTable(id, user, chips) {
  if (!Number.isInteger(chips) || chips <= 0) throw new GameError("Choose how many chips to bring.");
  if (!(await takeChips(user.username, chips))) throw new GameError("You do not have enough chips.");
  try {
    return await playTable(id, (t, now) => {
      if (chips < t.bigBlind * 10 || chips > t.bigBlind * 100)
        throw new GameError(`Bring between ${t.bigBlind * 10} and ${t.bigBlind * 100} chips.`);
      join(t, { username: user.username, chips }, now);
    });
  } catch (err) {
    await giveChips(user.username, chips);
    throw err;
  }
}

export default withUser({
  GET: async (req, res, user) => {
    const { table, now } = await playTable(req.query.id);
    return res.status(200).json({ table: viewFor(table, user.username, now) });
  },

  POST: async (req, res) => {
    const { maxPlayers, bigBlind } = req.body;
    if (!Number.isInteger(maxPlayers) || maxPlayers < 2 || maxPlayers > 9 || !BIG_BLINDS.includes(bigBlind))
      throw new GameError("Invalid table settings.");
    return res.status(201).json({ _id: await addTable(createTable({ maxPlayers, bigBlind })) });
  },

  PATCH: async (req, res, user) => {
    const { id, action, amount } = req.body;
    let played;
    if (action === "join") played = await joinTable(id, user, amount);
    else
      played = await playTable(id, (t, now) => {
        if (action === "leave") return [{ username: user.username, chips: leave(t, user.username, now) }];
        if (!seated(t).some((p) => p.username === user.username)) throw new GameError("You are not at this table.");
        if (action === "bot") return addBot(t, now);
        return act(t, user.username, action, amount, now);
      });
    return res.status(200).json({ table: viewFor(played.table, user.username, played.now) });
  },
});
