import { randomBytes } from "crypto";
import { getMongoCollection } from "./mongodb";

const DATABASE = "mongo-bytes4gamers";
const SESSION_COLLECTION = "sessions";

const sessions = () => getMongoCollection(DATABASE, SESSION_COLLECTION);

async function addSession(userId) {
  const token = randomBytes(32).toString("hex");
  await (await sessions()).insertOne({ _id: token, userId });
  return token;
}
async function getSessionByToken(token) {
  return (await sessions()).findOne({ _id: String(token) });
}
async function deleteSession(token) {
  return (await sessions()).deleteOne({ _id: String(token) });
}

export { addSession, getSessionByToken, deleteSession };
