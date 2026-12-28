import { getSessionByToken } from "../backend-data/sessions";
import { getUserById } from "../backend-data/users";
import { GameError } from "../poker-engine";

export async function getUser(req) {
  const token = req.headers.token;
  const session = token ? await getSessionByToken(token) : null;
  return session ? getUserById(session.userId) : null;
}

export function publicUser(user) {
  return { _id: user._id, username: user.username, email: user.email, chips: user.chips };
}

// handlers: { GET: async (req, res, user) => {...}, ... }. Only for logged in users.
export function withUser(handlers) {
  return async function handler(req, res) {
    const run = handlers[req.method];
    if (!run) return res.status(405).json({ message: "Method not allowed." });
    try {
      const user = await getUser(req);
      if (!user) return res.status(401).json({ message: "Please log in first." });
      return await run(req, res, user);
    } catch (err) {
      if (err instanceof GameError) return res.status(400).json({ message: err.message });
      console.error(err);
      return res.status(500).json({ message: "Something went wrong on the server." });
    }
  };
}
