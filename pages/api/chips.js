import { refillChips } from "../../src/backend-data/users";
import { withUser } from "../../src/backend-services/api";

// Free chips for a player who has run out
export default withUser({
  POST: async (req, res, user) => {
    const refilled = await refillChips(user.username, 100, 1000);
    if (!refilled) return res.status(400).json({ message: "You still have chips to play with." });
    return res.status(200).json({ chips: 1000 });
  },
});
