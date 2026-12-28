import { ObjectId } from "mongodb";
import { getMongoCollection } from "./mongodb";

const DATABASE = "mongo-bytes4gamers";
const TABLE_COLLECTION = "tables";

const tables = () => getMongoCollection(DATABASE, TABLE_COLLECTION);

async function addTable(table) {
  const result = await (await tables()).insertOne(table);
  return result.insertedId;
}
async function getTableById(id) {
  if (!ObjectId.isValid(id)) return null;
  return (await tables()).findOne({ _id: new ObjectId(id) });
}
async function getAllTables() {
  return (await tables()).find().toArray();
}
// Saves only if nobody else changed the table since it was read
async function saveTable(table) {
  const { _id, version, ...data } = table;
  const result = await (await tables()).updateOne({ _id, version }, { $set: { ...data, version: version + 1 } });
  return result.modifiedCount === 1;
}
async function deleteTable(table) {
  const result = await (await tables()).deleteOne({ _id: table._id, version: table.version });
  return result.deletedCount === 1;
}

export { getTableById, getAllTables, saveTable, addTable, deleteTable };
