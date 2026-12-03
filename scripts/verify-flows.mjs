import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const uri = process.env.MONGODB_URI?.trim();
if (!uri) throw new Error("MONGODB_URI is missing.");
const testIp = "198.51.100.42";
const testWindowMs = 10 * 60_000;
const testWindowStart = Math.floor(Date.now() / testWindowMs) * testWindowMs;
const testRateKey = createHmac("sha256", process.env.JWT_SECRET || "")
  .update(`${testIp}:${testWindowStart}`)
  .digest("hex");
const json = async (path, options = {}) => {
  const response = await fetch(`${base}${path}`, { ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
  return { status: response.status, body: await response.json() };
};

// Remove only records carrying this script's explicit temporary fixture markers.
// This also recovers fixtures left behind if a previous run was interrupted.
const cleanupTemporaryFixtures = async () => {
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "campus_wayfinding", serverSelectionTimeoutMS: 10000 });
  try {
    const db = mongoose.connection.db;
    const locations = await db.collection("locations").find(
      { code: /^fixture-test-\d+-(?:A|B)$/i, dataSource: "temporary API verification fixture" },
      { projection: { _id: 1 } }
    ).toArray();
    const ids = locations.map(({ _id }) => _id);
    await db.collection("edges").deleteMany({
      $or: [
        { dataSource: "temporary API verification fixture" },
        ...(ids.length ? [{ $or: [{ from: { $in: ids } }, { to: { $in: ids } }] }] : []),
      ],
    });
    if (ids.length) await db.collection("locations").deleteMany({ _id: { $in: ids } });
    await db.collection("visitorrequests").deleteMany({
      $or: [
        { name: "Temporary verification", message: /^temporary workflow fixture test-\d+$/ },
        { name: "Rate limit verification", message: /^temporary request rate fixture test-\d+-\d+$/ },
      ],
    });
    await db.collection("ratelimits").deleteOne({ key: testRateKey });
  } finally {
    await mongoose.disconnect();
  }
};

await cleanupTemporaryFixtures();

const results = [];
let token;
let tempLocationIds = [];
let tempEdgeId;
let tempRequestId;
let baselineLocationCount;
let baselineEdgeCount;
try {
  const pages = ["/", "/campus-map", "/find-location", "/scan-qr", "/help", "/admin/login", "/admin", "/privacy", "/terms"];
  for (const page of pages) {
    const response = await fetch(`${base}${page}`);
    assert.equal(response.status, 200, `${page} returned HTTP ${response.status}`);
  }
  results.push("Pages: home, campus map, find location, QR, help and admin login returned 200.");

  const stats = await json("/api/stats");
  assert.equal(stats.status, 200);
  assert.equal(stats.body.data.blocks, 38);
  assert.equal(stats.body.data.gates, 4);
  assert(stats.body.data.edges >= 76, "The demo network must include its 76 seeded route edges.");
  assert.equal(stats.body.data.services, 3);
  results.push("Homepage counts: 38 sample blocks, 4 sample gates, 76 active demo edges and 3 integrated services.");

  const locations = await json("/api/locations?limit=200&mode=demo");
  assert.equal(locations.status, 200);
  const blocks = locations.body.data.filter((l) => l.isSample && l.type === "block");
  assert.equal(blocks.length, 38);
  assert(blocks.some((l) => l.name === "Block 34"));
  assert.equal(locations.body.data.filter((l) => l.type === "room").length, 3);
  const verified = await json("/api/locations?mode=verified&limit=200");
  assert.equal(verified.body.data.length, 0, "No locations are presently verified.");
  const invalidMode = await json("/api/locations?mode=unexpected");
  assert.equal(invalidMode.status, 400, "Unknown visibility modes must not expose unverified locations.");
  const numeric = await json("/api/locations?q=34&limit=200");
  assert(numeric.body.data.some((l) => l.name === "Block 34"));
  const hyphenated = await json("/api/locations?q=Block-34&limit=200");
  assert(hyphenated.body.data.some((l) => l.name === "Block 34"));
  assert.equal((await json("/api/locations?mode=all")).status, 401);
  const external = await json("/api/locations?q=Law%20Gate&limit=200");
  assert(!external.body.data.some((l) => /law gate/i.test(l.name)));
  const block34 = locations.body.data.find((l) => l.name === "Block 34");
  const detail = await json(`/api/locations/${block34._id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.body.children.length, 3);
  results.push("Location search: numeric Block 34, 38 sample blocks, 3 explicitly fictional sample rooms; verified mode is empty.");

  const gateRoute = await json(`/api/routes?from=${encodeURIComponent("Gate 1")}&to=34&mode=demo`);
  assert.equal(gateRoute.status, 200);
  assert.equal(gateRoute.body.data.to.name, "Block 34");
  assert(gateRoute.body.data.geometry.length >= 2);
  assert(gateRoute.body.data.isSample);
  const blockRoute = await json("/api/routes?from=Block%201&to=Block%2038&mode=demo");
  assert.equal(blockRoute.status, 200);
  assert(blockRoute.body.data.totalDistance > 0);
  const reverseBlockRoute = await json("/api/routes?from=Block%2034&to=Block%201&mode=demo");
  assert.equal(reverseBlockRoute.status, 200);
  assert(reverseBlockRoute.body.data.totalDistance > 0);
  const samePointRoute = await json("/api/routes?from=Block%2034&to=Block%2034&mode=demo");
  assert.equal(samePointRoute.status, 200);
  assert.equal(samePointRoute.body.data.totalDistance, 0);
  assert.equal((await json("/api/routes?from=Gate%201&to=Block%2034&mode=verified")).status, 404);
  assert.equal((await json("/api/routes?from=missing-start-zzzz&to=Block%2034&mode=demo")).status, 404);
  assert.equal((await json("/api/routes?from=Gate%201&to=missing-destination-zzzz&mode=demo")).status, 404);
  assert.equal((await json("/api/routes?from=Gate%201&mode=demo")).status, 400);
  const fuzzyRoute = await json(`/api/routes?from=${encodeURIComponent("Gate 1")}&to=${encodeURIComponent("Blok 34")}&mode=demo`);
  assert.equal(fuzzyRoute.status, 200);
  results.push("Demo routing: Gate 1 to Block 34 and Block 1 to Block 38 return sample routes with mapped coordinates.");

  const qr = await json("/api/qr/demo-block-34");
  assert.equal(qr.status, 200);
  assert.equal(qr.body.data.name, "Block 34");
  assert.equal((await json("/api/qr/invalid-code-fixture")).status, 404);
  results.push("QR lookup: Block 34 code resolves to its destination.");

  const login = await json("/api/admin/login", { method: "POST", body: JSON.stringify({ username: process.env.ADMIN_USER, password: process.env.ADMIN_PASS }) });
  assert.equal(login.status, 200, "Admin credentials configured in .env.local must authenticate.");
  token = login.body.token;
  const auth = { authorization: `Bearer ${token}` };
  const wrongRole = jwt.sign({ role: "visitor" }, process.env.JWT_SECRET, { expiresIn: "1h" });
  assert.equal((await json("/api/edges", { headers: { authorization: `Bearer ${wrongRole}` } })).status, 401);
  assert.equal((await json("/api/edges")).status, 401);
  const expiredToken = jwt.sign({ role: "admin" }, process.env.JWT_SECRET, { expiresIn: "-1s" });
  assert.equal((await json("/api/edges", { headers: { authorization: `Bearer ${expiredToken}` } })).status, 401);
  const adminLocations = await json("/api/locations?mode=all&limit=200", { headers: auth });
  assert.equal(adminLocations.status, 200);
  baselineLocationCount = adminLocations.body.data.length;
  assert.equal((await json("/api/locations?mode=all&limit=200")).status, 401);
  const adminEdges = await json("/api/edges", { headers: auth });
  assert.equal(adminEdges.status, 200);
  baselineEdgeCount = adminEdges.body.data.length;
  const requests = await json("/api/requests", { headers: auth });
  assert.equal(requests.status, 200);
  const invalidRequest = await json("/api/requests", { method: "POST", body: JSON.stringify({ message: " " }) });
  assert.equal(invalidRequest.status, 400);
  const suffix = `test-${Date.now()}`;
  const createLoc = async (name) => {
    const r = await json("/api/locations", { method: "POST", headers: auth, body: JSON.stringify({ name, code: `fixture-${suffix}-${name}`, type: "landmark", isSample: true, verificationStatus: "sample", dataSource: "temporary API verification fixture" }) });
    assert.equal(r.status, 201);
    tempLocationIds.push(r.body.data._id);
    return r.body.data;
  };
  const a = await createLoc("A");
  const b = await createLoc("B");
  const disconnected = await json(`/api/routes?from=${a._id}&to=${b._id}&mode=demo`);
  assert.equal(disconnected.status, 404, "Disconnected demonstration nodes must not get imaginary routes.");
  let locationEdit = await json(`/api/locations/${a._id}`, { method: "PUT", headers: auth, body: JSON.stringify({ description: "temporary API verification edit" }) });
  assert.equal(locationEdit.status, 200);
  assert.equal(locationEdit.body.data.description, "temporary API verification edit");
  locationEdit = await json(`/api/locations/${a._id}`, { method: "DELETE", headers: auth });
  assert.equal(locationEdit.status, 200);
  assert.equal((await json(`/api/locations/${a._id}`)).status, 404);
  locationEdit = await json(`/api/locations/${a._id}`, { method: "PUT", headers: auth, body: JSON.stringify({ isActive: true }) });
  assert.equal(locationEdit.status, 200);
  let edge = await json("/api/edges", { method: "POST", headers: auth, body: JSON.stringify({ from: a._id, to: b._id, distance: 42, geometry: [[75.7,31.25],[75.7004,31.2504]], verificationStatus: "sample", isSample: true, dataSource: "temporary API verification fixture" }) });
  assert.equal(edge.status, 201);
  tempEdgeId = edge.body.data._id;
  edge = await json(`/api/edges/${tempEdgeId}`, { method: "PUT", headers: auth, body: JSON.stringify({ distance: 50 }) });
  assert.equal(edge.status, 200);
  edge = await json(`/api/edges/${tempEdgeId}`, { method: "PUT", headers: auth, body: JSON.stringify({ isActive: false }) });
  assert.equal(edge.status, 200);
  edge = await json(`/api/edges/${tempEdgeId}`, { method: "PUT", headers: auth, body: JSON.stringify({ isActive: true }) });
  assert.equal(edge.status, 200);

  let request = await json("/api/requests", { method: "POST", body: JSON.stringify({ name: "Temporary verification", type: "help", message: `temporary workflow fixture ${suffix}`, currentLocation: "Test current location", destination: "Test destination" }) });
  assert.equal(request.status, 201);
  tempRequestId = request.body.data._id;
  request = await json(`/api/requests/${tempRequestId}`, { method: "PATCH", headers: auth, body: JSON.stringify({ status: "in_progress", adminNote: "Temporary fixture response" }) });
  assert.equal(request.status, 200);
  request = await json(`/api/requests/${tempRequestId}`, { method: "PATCH", headers: auth, body: JSON.stringify({ status: "resolved" }) });
  assert.equal(request.status, 200);
  results.push("Admin: authentication, temporary location create, edge create/edit/archive/restore, visitor submit/respond/resolve succeeded.");

  const limitStatuses = [];
  for (let i = 0; i < 6; i++) {
    const limited = await json("/api/requests", {
      method: "POST",
      headers: { "x-real-ip": testIp },
      body: JSON.stringify({ name: "Rate limit verification", type: "help", message: `temporary request rate fixture ${suffix}-${i}` }),
    });
    limitStatuses.push(limited.status);
  }
  assert.deepEqual(limitStatuses, [201, 201, 201, 201, 201, 429]);
  results.push("Visitor rate limit: five requests per IP per 10-minute window are accepted; the sixth receives HTTP 429.");
} finally {
  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME || "campus_wayfinding", serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;
  if (tempEdgeId) await db.collection("edges").deleteOne({ _id: new mongoose.Types.ObjectId(tempEdgeId) });
  if (tempLocationIds.length) await db.collection("locations").deleteMany({ _id: { $in: tempLocationIds.map((id) => new mongoose.Types.ObjectId(id)) } });
  if (tempRequestId) await db.collection("visitorrequests").deleteOne({ _id: new mongoose.Types.ObjectId(tempRequestId) });
  await db.collection("visitorrequests").deleteMany({
    name: "Rate limit verification",
    message: /^temporary request rate fixture test-\d+-\d+$/,
  });
  await db.collection("ratelimits").deleteOne({ key: testRateKey });
  const [locationCount, edgeCount] = await Promise.all([
    db.collection("locations").countDocuments(),
    db.collection("edges").countDocuments(),
  ]);
  if (baselineLocationCount !== undefined) assert.equal(locationCount, baselineLocationCount, "Temporary location fixtures were cleaned up.");
  if (baselineEdgeCount !== undefined) assert.equal(edgeCount, baselineEdgeCount, "Temporary route fixtures were cleaned up.");
  await mongoose.disconnect();
}
console.log(results.join("\n"));
console.log("Temporary API test records were cleaned up.");
