import connectDB from "@/lib/mongodb";
import VisitorRequest from "@/models/VisitorRequest";
import RateLimit from "@/models/RateLimit";
import { handle, unauthorized } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { createHmac } from "node:crypto";

const WINDOW_MS = 10 * 60_000;
const MAX_REQUESTS = 5;
let rateLimitIndexes;

async function allowVisitorRequest(req, now = Date.now()) {
  rateLimitIndexes ||= RateLimit.init();
  await rateLimitIndexes;
  const ip = req.headers.get("x-real-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
  const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required for visitor request protection.");
  const key = createHmac("sha256", secret)
    .update(`${ip}:${windowStart}`)
    .digest("hex");
  const update = {
    $inc: { count: 1 },
    $setOnInsert: { expiresAt: new Date(windowStart + WINDOW_MS) },
  };

  try {
    const bucket = await RateLimit.findOneAndUpdate(
      { key },
      update,
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    ).lean();
    return bucket.count <= MAX_REQUESTS;
  } catch (error) {
    if (error.code !== 11000) throw error;
    const bucket = await RateLimit.findOneAndUpdate({ key }, { $inc: { count: 1 } }, { returnDocument: "after" }).lean();
    return bucket.count <= MAX_REQUESTS;
  }
}

export const POST = handle(async (req) => {
  await connectDB();
  const body = await req.json();
  const { name, email, phone, type, message, location, currentLocation, destination } = body;
  if (typeof message !== "string" || !message.trim()) return Response.json({ error: "A message is required." }, { status: 400 });
  if (message.length > 1000) return Response.json({ error: "Message is too long." }, { status: 400 });
  if (!(await allowVisitorRequest(req))) return Response.json({ error: "Too many requests. Please try again in a few minutes." }, { status: 429 });
  const data = await VisitorRequest.create({ name, email, phone, type, message: message.trim(), currentLocation, destination, location: location || null });
  return Response.json({ data }, { status: 201 });
});

export const GET = handle(async (req) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const status = new URL(req.url).searchParams.get("status");
  const data = await VisitorRequest.find(status ? { status } : {})
    .populate("location", "name code")
    .sort({ createdAt: -1 })
    .lean();
  return Response.json({ data });
});
