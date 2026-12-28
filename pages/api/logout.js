import { deleteSession } from "../../src/backend-data/sessions";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed." });
  await deleteSession(req.headers.token);
  return res.status(200).json({ message: "Sessão terminada." });
}
