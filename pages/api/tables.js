import { getAllTables } from "../../src/backend-data/tables";
import { withUser } from "../../src/backend-services/api";
import { seated } from "../../src/poker-engine";

export default withUser({
  GET: async (req, res) => {
    const tables = (await getAllTables()).map((t) => ({
      _id: t._id, players: seated(t).length, maxPlayers: t.maxPlayers, bigBlind: t.bigBlind,
    }));
    return res.status(200).json({ tables });
  },
});
