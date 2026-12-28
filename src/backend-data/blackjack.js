import { getMongoCollection } from "./mongodb";

const games = () => getMongoCollection("mongo-bytes4gamers", "blackjack");

// One hand per user
async function getHand(userId) {
  return (await games()).findOne({ _id: userId });
}

// Saves only if the hand has not changed since it was read; returns whether it worked
async function saveHand(userId, previous, game) {
  const { _id, version, ...data } = game;
  if (!previous) {
    try {
      await (await games()).insertOne({ _id: userId, version: 1, ...data });
      return true;
    } catch (err) {
      if (err.code === 11000) return false;
      throw err;
    }
  }
  const result = await (await games()).replaceOne({ _id: userId, version: previous.version }, { version: previous.version + 1, ...data });
  return result.modifiedCount === 1;
}

export { getHand, saveHand };
