import mongoose from "mongoose";
import Location from "@/models/Location";

export const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return row[b.length];
}

export async function findLocation(q, mode = "demo") {
  const s = String(q).trim();
  const active = { isActive: { $ne: false } };
  const scope = mode === "verified" ? { verificationStatus: "verified", isSample: { $ne: true } } : { $or: [{ verificationStatus: "verified" }, { isSample: true }] };
  if (mongoose.isValidObjectId(s)) {
    const byId = await Location.findOne({ $and: [{ _id: s }, active, scope] }).lean();
    if (byId) return byId;
  }
  const normalized = s.replace(/^academic\s+/i, "").replace(/^block\s*[-#]?\s*/i, "");
  const exact = await Location.findOne({ $and: [active, scope,
    { $or: [{ code: s.toLowerCase() }, { qrCode: s }, { name: new RegExp(`^${esc(s)}$`, "i") }, { blockNumber: normalized }, { aliases: s }] },
  ] }).lean();
  if (exact) return exact;
  const partial = await Location.findOne({ $and: [active, scope, { $or: [{ name: new RegExp(esc(s), "i") }, { aliases: new RegExp(esc(s), "i") }, { keywords: new RegExp(esc(s), "i") }] }] }).lean();
  if (partial) return partial;
  if (/^\d+$/.test(s)) return null;
  const norm = (v) => String(v || "").toLowerCase().replace(/^(academic\s+)?block\s*[-#]?\s*/i, "block").replace(/[^a-z0-9]/g, "");
  const target = norm(s);
  const filter = { $and: [active, scope] };
  const candidates = await Location.find(filter).lean();
  const max = target.length >= 8 ? 2 : 1;
  return candidates.map((location) => ({ location, score: Math.min(...[location.name, location.code, ...(location.aliases || [])].map((value) => editDistance(target, norm(value)))) }))
    .filter((match) => match.score <= max)
    .sort((a, b) => a.score - b.score || (a.location.type === "block" ? -1 : 1))[0]?.location || null;
}
