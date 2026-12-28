import { getMongoCollection } from "./mongodb";

const DATABASE = "mongo-bytes4gamers";
const USER_COLLECTION = "users";

const users = () => getMongoCollection(DATABASE, USER_COLLECTION);

async function getUserByUsername(username) {
  return (await users()).findOne({ username });
}
async function getUserByEmail(email) {
  return (await users()).findOne({ email });
}
async function getUserById(userId) {
  return (await users()).findOne({ _id: userId });
}

async function addUser(user) {
  const result = await (await users()).insertOne(user);
  return result.insertedId;
}

// Takes chips only if the user has enough; returns whether it worked
async function takeChips(username, amount) {
  const result = await (await users()).updateOne({ username, chips: { $gte: amount } }, { $inc: { chips: -amount } });
  return result.modifiedCount === 1;
}
async function giveChips(username, amount) {
  if (amount > 0) await (await users()).updateOne({ username }, { $inc: { chips: amount } });
}
// Tops up a player who is nearly out of chips; returns whether it applied
async function refillChips(username, below, to) {
  const result = await (await users()).updateOne({ username, chips: { $lt: below } }, { $set: { chips: to } });
  return result.modifiedCount === 1;
}

export { getUserByUsername, getUserByEmail, addUser, getUserById, takeChips, giveChips, refillChips };
