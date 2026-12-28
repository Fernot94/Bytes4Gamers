import { randomInt } from "crypto";
import { deleteTable, getTableById, saveTable } from "../backend-data/tables";
import { giveChips } from "../backend-data/users";
import { GameError, seated, tick } from "../poker-engine";

// Runs change(table, now) and saves. If someone else saved first, reads again and retries.
// change returns the refunds to pay, or undefined.
export async function playTable(id, change) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const table = await getTableById(id);
    if (!table) throw new GameError("This table no longer exists.");
    const now = Date.now();
    let { changed, refunds } = tick(table, now, randomInt);
    if (change) {
      refunds = refunds.concat(change(table, now) || []);
      changed = true;
    }
    if (!changed) return { table, now };
    const empty = !seated(table).some((p) => !p.isBot) && refunds.length > 0;
    if (await (empty ? deleteTable(table) : saveTable(table))) {
      for (const r of refunds) await giveChips(r.username, r.chips);
      return { table, now };
    }
  }
  throw new GameError("The table is busy, please try again.");
}
