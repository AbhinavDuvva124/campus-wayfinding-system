import connectDB from "@/lib/mongodb";
import Location from "@/models/Location";
import { handle, unauthorized } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { esc } from "@/lib/find";
import { locationValidation } from "@/lib/validation";

export const GET = handle(async (req) => {
  await connectDB();
  const p = new URL(req.url).searchParams;
  const mode = p.get("mode") || "demo";
  if (!["demo", "verified", "all"].includes(mode)) {
    return Response.json({ error: "Invalid location visibility mode." }, { status: 400 });
  }
  if (mode === "all" && !requireAdmin(req)) return unauthorized();
  const clauses = [];
  if (mode !== "all") clauses.push({ isActive: { $ne: false } });
  if (mode === "verified") clauses.push({ verificationStatus: "verified", isSample: { $ne: true } });
  else if (mode === "demo") clauses.push({ $or: [{ verificationStatus: "verified" }, { isSample: true }] });
  const q = p.get("q");
  if (q) {
    const r = new RegExp(esc(q), "i");
    clauses.push({ $or: [{ name: r }, { code: r }, { keywords: r }, { aliases: r }, { blockNumber: r }] });
  }
  if (p.get("type")) clauses.push({ type: p.get("type") });
  if (p.get("parent")) clauses.push({ parent: p.get("parent") });
  const filter = clauses.length ? { $and: clauses } : {};
  const limit = Math.min(Number(p.get("limit")) || 50, 200);
  const data = await Location.find(filter).sort({ type: 1, blockNumber: 1, name: 1 }).limit(limit).lean();
  return Response.json({ data });
});

export const POST = handle(async (req) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const body = await req.json();
  body.dataSource ||= "admin entry";
  body.verificationStatus ||= "unverified";
  body.isSample ??= false;
  if (body.verificationStatus === "sample") body.isSample = true;
  const validation = locationValidation(body);
  if (validation) return Response.json({ error: validation }, { status: 400 });
  if (!body.qrCode && body.code) body.qrCode = String(body.code).toLowerCase();
  const data = await Location.create(body);
  return Response.json({ data }, { status: 201 });
}); 
