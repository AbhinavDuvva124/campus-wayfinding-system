import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run") || args.includes("--dry");
const input = args.find((arg) => !arg.startsWith("--")) || "scripts/data/osm.json";
const file = path.resolve(input);

function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  return lines
    .filter((line) => line && !line.startsWith("#") && !/^name\s*,/i.test(line))
    .map((line, index) => {
      const [name, type, lat, lng] = line.split(",").map((part) => part.trim());
      if (!name || !["gate", "block", "room", "landmark", "facility"].includes(type)) {
        throw new Error(`Invalid CSV location on data row ${index + 1}. Expected name,type,lat,lng.`);
      }
      return { tags: { name, _type: type }, lat: Number(lat), lon: Number(lng) };
    });
}

function asElements(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.elements)) return raw.elements;
  if (Array.isArray(raw.features)) {
    return raw.features.map((feature, index) => ({
      id: feature.id ?? index,
      type: "feature",
      tags: feature.properties || {},
      lat: feature.geometry?.coordinates?.[1],
      lon: feature.geometry?.coordinates?.[0],
    }));
  }
  throw new Error("Input must be an OSM elements file or a GeoJSON FeatureCollection.");
}

function classify(name, tags) {
  if (["gate", "block", "room", "landmark", "facility"].includes(tags._type)) return tags._type;
  if (/\bgate\b/i.test(name) || tags.barrier === "gate" || tags.entrance === "gate") return "gate";
  if (/\b(room|classroom)\b/i.test(name)) return "room";
  if (/\bblock\b/i.test(name)) return "block";
  if (tags.amenity || tags.leisure || tags.shop || tags.office || tags.healthcare || tags.tourism) return "facility";
  return "landmark";
}

const slug = (value) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

if (!fs.existsSync(file)) throw new Error(`Location source file not found: ${path.relative(process.cwd(), file)}`);
const sourceText = fs.readFileSync(file, "utf8");
const raw = file.toLowerCase().endsWith(".csv") ? null : JSON.parse(sourceText);
const elements = raw ? asElements(raw) : parseCsv(sourceText);
const seen = new Set();
const locations = [];

for (const [index, element] of elements.entries()) {
  const tags = element.tags || element.properties || {};
  const name = String(tags.name || "").trim();
  const lat = Number(element.lat ?? element.center?.lat ?? element.geometry?.coordinates?.[1]);
  const lng = Number(element.lon ?? element.center?.lon ?? element.geometry?.coordinates?.[0]);
  if (!name || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;

  const base = slug(name) || `location-${element.type || "item"}-${element.id ?? index}`;
  const code = seen.has(base) ? `${base}-${element.id ?? index}` : base;
  seen.add(base);
  const keywords = [tags.amenity, tags.building, tags["name:en"], tags.alt_name]
    .filter((value) => typeof value === "string" && value.trim())
    .map((value) => value.trim());
  const location = {
    name,
    code,
    type: classify(name, tags),
    parent: null,
    lat,
    lng,
    accessible: tags.wheelchair === "yes" ? true : tags.wheelchair === "no" ? false : null,
    qrCode: code,
    aliases: [...new Set([tags["name:en"], tags.alt_name].filter((value) => typeof value === "string" && value.trim()).map((value) => value.trim()))],
    dataSource: "OpenStreetMap snapshot; element data in scripts/data/osm.json",
    verificationStatus: "unverified",
    isSample: false,
    isActive: /^(LPU|Lovely Professional University|Lovely Institute of (Management|Technology|Pharmacy)|LPU Ground)$/i.test(name),
  };
  if (typeof tags.description === "string" && tags.description.trim()) location.description = tags.description.trim();
  if (keywords.length) location.keywords = [...new Set(keywords)];
  locations.push(location);
}

if (!locations.length) throw new Error("No named locations with valid coordinates were found in the source file.");
const counts = locations.reduce((acc, location) => {
  acc[location.type] = (acc[location.type] || 0) + 1;
  return acc;
}, {});
console.log(`Source: ${path.relative(process.cwd(), file)}`);
console.log(`Locations ready: ${locations.length} (${Object.entries(counts).map(([type, count]) => `${type} ${count}`).join(", ")})`);
console.log("Route edges: 0; no verified walking-path network is present in the supplied source data.");

if (dryRun) {
  console.log("Dry run complete; no database connection or writes were made.");
} else {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is empty. Add your own Atlas URI to .env.local before seeding.");
  if (!/^mongodb(?:\+srv)?:\/\//i.test(uri)) throw new Error("MONGODB_URI must be a MongoDB connection string.");

  try {
    await mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB_NAME?.trim() || "campus_wayfinding",
      serverSelectionTimeoutMS: 10_000,
    });
    const collection = mongoose.connection.collection("locations");
    await collection.createIndex({ code: 1 }, { unique: true });
    await collection.createIndex({ qrCode: 1 }, { unique: true, sparse: true });
    const now = new Date();
    const result = await collection.bulkWrite(
      locations.map((location) => ({
        updateOne: {
          filter: { code: location.code },
          update: { $setOnInsert: { ...location, createdAt: now, updatedAt: now, __v: 0 } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    console.log(`Database: ${mongoose.connection.name}`);
    console.log(`Inserted ${result.upsertedCount} new locations; existing records were preserved.`);
    console.log("No edges or visitor requests were added. Add verified paths through Admin after importing locations.");
  } catch (error) {
    console.error(`Seed failed (${error.name || "MongoError"}${error.code ? `, ${error.code}` : ""}). Check your URI, Atlas IP access list, and DNS/network access.`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
