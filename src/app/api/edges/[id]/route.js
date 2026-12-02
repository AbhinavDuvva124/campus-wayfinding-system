import connectDB from "@/lib/mongodb";
import Edge from "@/models/Edge";
import Location from "@/models/Location";
import { handle, unauthorized, notFound } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { edgeValidation } from "@/lib/validation";

export const PUT = handle(async (req, { params }) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const { id } = await params;
  const body = await req.json();
  const current = await Edge.findById(id).lean();
  if (!current) return notFound();
  const validation = edgeValidation({ ...current, ...body });
  if (validation) return Response.json({ error: validation }, { status: 400 });
  const updated = { ...current, ...body };
  if (updated.verificationStatus === "verified") {
    const endpoints = await Location.find({ _id: { $in: [updated.from, updated.to] }, isActive: { $ne: false }, isSample: { $ne: true }, verificationStatus: "verified" }).select("_id").lean();
    if (endpoints.length !== 2) return Response.json({ error: "Verified routes can only connect two active verified locations." }, { status: 400 });
  }
  const data = await Edge.findByIdAndUpdate(id, body, { returnDocument: "after", runValidators: true });
  if (!data) return notFound();
  return Response.json({ data });
});

export const DELETE = handle(async (req, { params }) => {
  if (!requireAdmin(req)) return unauthorized();
  await connectDB();
  const { id } = await params;
  const data = await Edge.findByIdAndUpdate(id, { isActive: false }, { returnDocument: "after" });
  if (!data) return notFound();
  return Response.json({ success: true });
});
