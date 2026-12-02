import fs from "node:fs";
import mongoose from "mongoose";

const rows = fs.readFileSync("scripts/data/campus.csv", "utf8").trim().split(/\r?\n/).slice(1);
const locations = rows.map((row) => {
  const [name, type, lat, lng] = row.split(",").map((x) => x.trim());
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const officialNameSource = name === "Block 30" ? "https://www.lpu.in/SUSTAINABLE/sdg8/grievance-procedure.php" : name === "Block 34" ? "https://happenings.lpu.in/everything-a-fresher-needs-to-keep-in-mind/" : null;
  return { name, type, lat: Number(lat), lng: Number(lng), code: `demo-${slug}`, qrCode: `demo-${slug}`, aliases: type === "block" ? [name.replace("Block ", ""), `Academic ${name}`] : [], blockNumber: type === "block" ? name.replace(/^Block\s*/i, "") : null, dataSource: "Bundled campus.csv demonstration fixture; synthetic coordinates", nameSource: officialNameSource, coordinateSource: "Synthetic grid values in scripts/data/campus.csv", verificationStatus: "sample", isSample: true, isActive: true, description: "Demonstration record. Confirm name and coordinates with authorized campus information before real-world use." };
});
const uri = process.env.MONGODB_URI?.trim();
if (!uri) throw new Error("MONGODB_URI is missing.");
await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "campus_wayfinding", serverSelectionTimeoutMS: 10000 });
try {
  const locCol = mongoose.connection.collection("locations");
  const edgeCol = mongoose.connection.collection("edges");
  await locCol.createIndex({ code: 1 }, { unique: true });
  await locCol.bulkWrite(locations.map((l) => ({ updateOne: { filter: { code: l.code }, update: { $setOnInsert: { ...l, createdAt: new Date(), updatedAt: new Date(), __v: 0 } }, upsert: true } })), { ordered: false });
  await locCol.updateMany({ code: { $in: locations.map((l) => l.code) } }, { $set: { coordinateSource: "Synthetic grid values in scripts/data/campus.csv" } });
  for (const item of locations.filter((l) => l.nameSource)) await locCol.updateOne({ code: item.code }, { $set: { nameSource: item.nameSource } });
  const ids = new Map((await locCol.find({ code: { $in: locations.map((l) => l.code) } }).toArray()).map((l) => [l.code, l]));
  const parent = ids.get("demo-block-34");
  if (parent) {
    for (const [room, floor] of [["A", 0], ["B", 1], ["C", 2]]) {
      const name = `Demo Room 34-${room}`;
      const code = `demo-room-34-${room.toLowerCase()}`;
      await locCol.updateOne({ code }, { $setOnInsert: { name, code, qrCode: code, type: "room", parent: parent._id, floor, dataSource: "Synthetic academic evaluation fixture", verificationStatus: "sample", isSample: true, isActive: true, description: "Example room only; not an actual LPU room listing.", createdAt: new Date(), updatedAt: new Date(), __v: 0 } }, { upsert: true });
    }
  }
  const edges = [];
  const add = (a, b, desc) => {
    const A = ids.get(a.code), B = ids.get(b.code);
    if (!A || !B || String(A._id) === String(B._id)) return;
    const meters = Math.max(25, Math.round(Math.hypot((a.lng - b.lng) * 95000, (a.lat - b.lat) * 111000)));
    edges.push({ from: A._id, to: B._id, distance: meters, accessible: true, instruction: desc, pathType: "sample-grid", verificationStatus: "sample", isSample: true, geometry: [[a.lng, a.lat], [b.lng, b.lat]], createdAt: new Date(), updatedAt: new Date(), __v: 0 });
  };
  const blocks = locations.filter((x) => x.type === "block");
  for (const b of blocks) {
    const n = Number(b.blockNumber);
    if (n % 6 !== 0 && n < blocks.length) add(b, blocks[n], "Follow the sample campus grid to the next numbered block.");
    if (n <= 32) add(b, blocks[n + 5], "Follow the sample campus grid to the adjacent row.");
  }
  for (const other of locations.filter((x) => x.type !== "block")) {
    const nearest = [...blocks].sort((a, b) => Math.hypot(a.lat-other.lat, a.lng-other.lng)-Math.hypot(b.lat-other.lat,b.lng-other.lng)).slice(0, 1)[0];
    add(other, nearest, "Follow the sample connector to the nearest numbered block.");
  }
  let inserted = 0;
  for (const edge of edges) {
    const filter = { from: edge.from, to: edge.to, isSample: true };
    const exists = await edgeCol.findOne(filter);
    if (!exists) { await edgeCol.insertOne(edge); inserted++; }
  }
  await edgeCol.createIndex({ from: 1, to: 1, isSample: 1 });
  console.log(`Demo locations: ${locations.length}; route edges added: ${inserted}. Repeated runs do not duplicate records.`);
} finally { await mongoose.disconnect(); }
