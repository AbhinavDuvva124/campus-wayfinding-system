
import connectDB from "@/lib/mongodb";
import Edge from "@/models/Edge";
import Location from "@/models/Location";
import { handle, unauthorized } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { edgeValidation } from "@/lib/validation";

export const GET = handle(async (req) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const data = await Edge.find().populate("from to", "name code").lean();
  return Response.json({ data });
});

export const POST = handle(async (req) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const body = await req.json();
  const validation = edgeValidation(body);
  if (validation) return Response.json({ error: validation }, { status: 400 });
  if (body.verificationStatus === "verified") {
    const endpoints = await Location.find({ _id: { $in: [body.from, body.to] }, isActive: { $ne: false }, isSample: { $ne: true }, verificationStatus: "verified" }).select("_id").lean();
    if (endpoints.length !== 2) return Response.json({ error: "Verified routes can only connect two active verified locations." }, { status: 400 });
  }
  const data = await Edge.create(body);
  return Response.json({ data }, { status: 201 });
});
