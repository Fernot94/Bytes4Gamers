import { addSession } from "../../src/backend-data/sessions";
import { getUserByEmail, getUserByUsername } from "../../src/backend-data/users";
import { publicUser, withUser } from "../../src/backend-services/api";
import { checkPassword } from "../../src/backend-services/passwords";

const getCurrentUser = withUser({
  GET: async (req, res, user) => res.status(200).json({ user: publicUser(user) }),
});

export default async function handler(req, res) {
  if (req.method !== "POST") return getCurrentUser(req, res);

  const usernameOrEmail = String(req.body.usernameOrEmail ?? "");
  const user = (await getUserByEmail(usernameOrEmail)) || (await getUserByUsername(usernameOrEmail));
  if (!user) return res.status(404).json({ message: "O utilizador não foi encontrado!" });
  if (!checkPassword(req.body.password, user.password))
    return res.status(401).json({ message: "A password introduzida é inválida!" });

  return res.status(200).json({ token: await addSession(user._id) });
}
