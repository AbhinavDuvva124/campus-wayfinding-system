import connectDB from "@/lib/mongodb";
import Edge from "@/models/Edge";
import Location from "@/models/Location";
import { handle } from "@/lib/api";

export const GET = handle(async () => {
  await connectDB();
  const sample = { isSample: true, isActive: { $ne: false } };
  const [blocks, gates, edges] = await Promise.all([
    Location.countDocuments({ ...sample, type: "block" }),
    Location.countDocuments({ ...sample, type: "gate" }),
    Edge.countDocuments({ isSample: true, isActive: { $ne: false } }),
  ]);
  return Response.json({ data: { blocks, gates, edges, services: 3, mode: "demo" } });
});
