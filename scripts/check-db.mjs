import dns from "node:dns/promises";
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI?.trim();
const dbName = process.env.MONGODB_DB_NAME?.trim() || "campus_wayfinding";
if (!uri) {
  console.error("MONGODB_URI is empty. Add your own Atlas URI to .env.local first.");
  process.exit(1);
}

if (!/^mongodb(?:\+srv)?:\/\//i.test(uri)) {
  console.error("MONGODB_URI must be a MongoDB connection string.");
  process.exit(1);
}

const isSrv = /^mongodb\+srv:\/\//i.test(uri);
let host;
try {
  if (isSrv) {
    host = new URL(uri).hostname;
  } else {
    const authority = uri.replace(/^mongodb:\/\//i, "").split(/[/?#]/, 1)[0];
    host = authority.slice(authority.lastIndexOf("@") + 1);
  }
  if (!host) throw new Error("Host is missing.");
} catch {
  console.error("MONGODB_URI is malformed. Re-copy the connection string from your own Atlas cluster.");
  process.exit(1);
}
try {
  if (isSrv) {
    const records = await dns.resolveSrv(`_mongodb._tcp.${host}`);
    if (!records.length) throw new Error("No SRV records returned.");
    console.log(`DNS SRV lookup succeeded (${records.length} record${records.length === 1 ? "" : "s"}).`);
    await dns.resolveTxt(host);
  } else {
    // MongoDB's standard connection format can contain a comma-separated
    // Atlas seed list. Check each hostname rather than passing the full list
    // to the OS resolver as if it were one host.
    const hosts = host.split(",").map((entry) => entry.replace(/^\[|\]$/g, "").split(":")[0]);
    await Promise.all(hosts.map((entry) => dns.lookup(entry)));
    console.log(`DNS host lookup succeeded (${hosts.length} host${hosts.length === 1 ? "" : "s"}).`);
  }
} catch (error) {
  console.error(`DNS lookup failed (${error.code || error.name}). Check the cluster hostname, local DNS/network, and that the Atlas cluster is active.`);
  process.exit(1);
}

try {
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10_000 });
  await mongoose.connection.db.admin().command({ ping: 1 });
  console.log(`MongoDB connection and ping succeeded for database "${dbName}".`);
} catch (error) {
  console.error(`MongoDB connection failed (${error.name || "MongoError"}${error.code ? `, ${error.code}` : ""}). Check the database user, Atlas IP access list, TLS/network access, and cluster state.`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
