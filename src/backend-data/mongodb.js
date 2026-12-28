import { MongoClient } from "mongodb";

const URL = process.env.MONGO_URL ?? "mongodb://127.0.0.1:27017";

// Kept on global so that hot reloads in development reuse the connection
function connectToMongo() {
  if (!global._mongoClient) {
    global._mongoClient = new MongoClient(URL, { serverSelectionTimeoutMS: 5000 }).connect().catch((err) => {
      global._mongoClient = undefined;
      throw err;
    });
  }
  return global._mongoClient;
}

async function getMongoCollection(dbName, collectionName) {
  const client = await connectToMongo();
  return client.db(dbName).collection(collectionName);
}

export { getMongoCollection };
