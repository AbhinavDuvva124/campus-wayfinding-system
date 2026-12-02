import mongoose from "mongoose";

const uri = process.env.MONGODB_URI?.trim();
if (!uri) throw new Error("MONGODB_URI is missing.");
await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "campus_wayfinding", serverSelectionTimeoutMS: 10000 });
try {
  const col = mongoose.connection.collection("locations");
  const all = await col.find({}).toArray();
  const activeNames = /^(LPU|Lovely Professional University|Lovely Institute of (Management|Technology|Pharmacy)|LPU Ground)$/i;
  let archived = 0;
  for (const item of all) {
    const name = String(item.name || "");
    const possiblyOnCampus = activeNames.test(name);
    const update = {
      dataSource: item.dataSource || "OpenStreetMap snapshot; source element tags retained in original scripts/data/osm.json",
      verificationStatus: item.verificationStatus || "unverified",
      isSample: item.isSample ?? false,
      isActive: item.isSample ? true : (possiblyOnCampus && item.isActive !== false),
      aliases: item.aliases || [],
      accessible: item.isSample ? item.accessible : null,
      coordinateSource: item.isSample ? item.coordinateSource : "OpenStreetMap snapshot coordinate; not campus-boundary verified",
    };
    if (!update.isActive) archived++;
    await col.updateOne({ _id: item._id }, { $set: update });
  }
  await col.createIndex({ isActive: 1, verificationStatus: 1, isSample: 1 });
  console.log(`Reviewed ${all.length} existing locations; archived/excluded ${archived} external or unconfirmed snapshot records. Kept all records.`);
} finally { await mongoose.disconnect(); }
