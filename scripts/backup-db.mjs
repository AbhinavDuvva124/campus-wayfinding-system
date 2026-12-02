import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI?.trim();
const expectedName = process.env.MONGODB_DB_NAME?.trim() || "campus_wayfinding";
if (!uri) throw new Error("MONGODB_URI is empty; no database was accessed.");

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupDir = path.resolve(".db-backups", `${expectedName}-${timestamp}`);

try {
  await mongoose.connect(uri, { dbName: expectedName, serverSelectionTimeoutMS: 10_000 });
  if (mongoose.connection.name !== expectedName) {
    throw new Error("Connected database does not match the requested backup database.");
  }

  await fs.mkdir(backupDir, { recursive: true });
  const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
  const manifest = {
    database: expectedName,
    createdAt: new Date().toISOString(),
    format: "MongoDB Extended JSON v2",
    collections: [],
  };

  for (const { name } of collections) {
    if (name.startsWith("system.")) continue;
    const collection = mongoose.connection.db.collection(name);
    const documents = await collection.find({}).toArray();
    const indexes = await collection.indexes();
    const stem = name.replace(/[^a-zA-Z0-9_-]/g, "_");
    await fs.writeFile(
      path.join(backupDir, `${stem}.ejson`),
      mongoose.mongo.BSON.EJSON.stringify(documents, null, 2, { relaxed: false }),
      "utf8"
    );
    await fs.writeFile(
      path.join(backupDir, `${stem}.indexes.ejson`),
      mongoose.mongo.BSON.EJSON.stringify(indexes, null, 2, { relaxed: false }),
      "utf8"
    );
    manifest.collections.push({ name, documents: documents.length, indexes: indexes.length });
  }

  await fs.writeFile(path.join(backupDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
  console.log(`Backed up ${manifest.collections.length} collections to ${path.relative(process.cwd(), backupDir)}.`);
  for (const item of manifest.collections) console.log(`${item.name}: ${item.documents} documents, ${item.indexes} indexes`);
} catch (error) {
  console.error(`Database backup failed (${error.name || "Error"}${error.code ? `, ${error.code}` : ""}).`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
