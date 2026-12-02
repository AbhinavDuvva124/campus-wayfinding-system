import mongoose from "mongoose";
const uri = process.env.MONGODB_URI?.trim();
if (!uri) throw new Error("MONGODB_URI is missing.");
await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "campus_wayfinding", serverSelectionTimeoutMS: 10000 });
try {
  const db = mongoose.connection.db;
  const [locations, edges, requests, rateLimitBuckets] = await Promise.all([
    db.collection("locations").find({}).toArray(),
    db.collection("edges").find({}).toArray(),
    db.collection("visitorrequests").countDocuments(),
    db.collection("ratelimits").countDocuments(),
  ]);
  const group = (items, key) => Object.fromEntries([...new Set(items.map((item) => item[key] ?? "unset"))].sort().map((value) => [value, items.filter((item) => (item[key] ?? "unset") === value).length]));
  const activeEdges = edges.filter((e) => e.isActive !== false);
  const nodeIds = new Set(activeEdges.flatMap((edge) => [String(edge.from), String(edge.to)]));
  const codes = locations.map((l) => l.code);
  const nameGroups = new Map();
  for (const item of locations) { const key = String(item.name || "").trim().toLowerCase(); nameGroups.set(key, [...(nameGroups.get(key) || []), item]); }
  const duplicateNames = [...nameGroups].filter(([, items]) => items.length > 1).map(([name, items]) => ({ name, count: items.length, codes: items.map((item) => item.code) }));
  const edgePairs = activeEdges.map((edge) => [String(edge.from), String(edge.to)].sort().join(":"));
  console.log(JSON.stringify({
    database: mongoose.connection.name,
    locations: { total: locations.length, byType: group(locations, "type"), byVerification: group(locations, "verificationStatus"), byActive: group(locations.map((l) => ({ active: l.isActive === false ? "archived" : "active" })), "active"), sample: locations.filter((l) => l.isSample).length, withCoordinates: locations.filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lng)).length, duplicateCodes: codes.length - new Set(codes).size, duplicateNames },
    routing: { totalEdges: edges.length, activeEdges: activeEdges.length, verifiedEdges: activeEdges.filter((e) => e.verificationStatus === "verified" && !e.isSample).length, sampleEdges: activeEdges.filter((e) => e.isSample).length, connectedLocationNodes: nodeIds.size, duplicateUndirectedEdges: edgePairs.length - new Set(edgePairs).size },
    visitorRequests: requests,
    rateLimitBuckets,
  }, null, 2));
} finally { await mongoose.disconnect(); }
