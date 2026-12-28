import { addUser } from "../../src/backend-data/users";
import { hashPassword } from "../../src/backend-services/passwords";
import { validateFields } from "../../src/backend-services/validations";

const STARTING_CHIPS = 10000;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ message: "Method not allowed." });

  const { acceptsTerms, acceptsCommunications } = req.body;
  const [username, email, password, passwordConfirmation] = ["username", "email", "password", "passwordConfirmation"].map((k) => String(req.body[k] ?? ""));
  const validation = await validateFields({ username, email, password, passwordConfirmation, acceptsTerms });
  if (!validation.success)
    return res.status(400).json({ message: "Os dados introduzidos não são válidos.", errors: validation.errors });

  const id = await addUser({
    username, email, password: hashPassword(password),
    acceptsTerms: true, acceptsCommunications: Boolean(acceptsCommunications), chips: STARTING_CHIPS,
  });
  return res.status(201).json({ message: "Utilizador Criado com Sucesso!", _id: id });
}
