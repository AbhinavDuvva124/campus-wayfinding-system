import connectDB from "@/lib/mongodb";
import Location from "@/models/Location";
import Edge from "@/models/Edge";
import { findLocation } from "@/lib/find";

const WALK_M_PER_MIN = 80;

export async function planRoute(fromQ, toQ, accessibleOnly = false, mode = "demo") {
  await connectDB();
  const from = await findLocation(fromQ, mode);
  const to = await findLocation(toQ, mode);
  if (!from || !to) return { error: "Location not found", status: 404 };

  // Keep the routing graph inside the same visibility boundary as the search
  // results. Otherwise a verified route could pass through demo-only nodes.
  const locationFilter = mode === "verified"
    ? { isActive: { $ne: false }, verificationStatus: "verified", isSample: { $ne: true } }
    : { isActive: { $ne: false }, $or: [{ verificationStatus: "verified" }, { isSample: true }] };
  const locs = await Location.find(locationFilter).lean();
  const byId = new Map(locs.map((l) => [String(l._id), l]));
  const nodeOf = (l) => (l.parent ? String(l.parent) : String(l._id));
  const s = nodeOf(from);
  const t = nodeOf(to);
  if (!byId.has(s) || !byId.has(t)) return { error: "Invalid location hierarchy", status: 400 };

  const routeFilter = mode === "verified" ? { isActive: { $ne: false }, verificationStatus: "verified", isSample: { $ne: true } } : { isActive: { $ne: false }, $or: [{ verificationStatus: "verified" }, { isSample: true }] };
  if (accessibleOnly) routeFilter.accessible = true;
  const edges = await Edge.find(routeFilter).lean();
  const adj = new Map();
  const add = (a, b, dist, instruction, geometry, isSample) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push({ from: a, to: b, dist, instruction, geometry, isSample });
  };
  for (const e of edges) {
    // Ignore stale edges whose endpoint has since been archived or moved out
    // of the selected data mode.
    if (!byId.has(String(e.from)) || !byId.has(String(e.to))) continue;
    add(String(e.from), String(e.to), e.distance, e.instruction, e.geometry, e.isSample);
    add(String(e.to), String(e.from), e.distance, null, e.geometry?.slice().reverse(), e.isSample);
  }

  const dist = new Map([[s, 0]]);
  const prev = new Map();
  const done = new Set();
  while (true) {
    let u = null;
    let best = Infinity;
    for (const [k, d] of dist) if (!done.has(k) && d < best) { best = d; u = k; }
    if (u === null || u === t) break;
    done.add(u);
    for (const e of adj.get(u) || []) {
      const nd = best + e.dist;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { from: u, edge: e });
      }
    }
  }
  if (!dist.has(t)) return { error: "No route found", status: 404 };

  const path = [];
  const routeEdges = [];
  const steps = [];
  let cur = t;
  while (cur !== s) {
    const p = prev.get(cur);
    routeEdges.unshift(p.edge);
    path.unshift(cur);
    steps.unshift({
      instruction: p.edge.instruction || `Walk ${Math.round(p.edge.dist)} m to ${byId.get(cur).name}`,
      distance: p.edge.dist,
      to: byId.get(cur).name,
    });
    cur = p.from;
  }
  path.unshift(s);

  const startNode = byId.get(s);
  const endNode = byId.get(t);
  const out = [];
  if (from.parent) out.push({ instruction: `Exit ${from.name} and head out of ${startNode.name}`, distance: 0, to: startNode.name });
  out.push(...steps);
  if (to.parent) {
    const fl = to.floor != null ? `, go to floor ${to.floor}` : "";
    out.push({ instruction: `Enter ${endNode.name}${fl} and find ${to.name}`, distance: 0, to: to.name });
  }

  const total = dist.get(t);
  const geometry = routeEdges.length && routeEdges.every((edge) => Array.isArray(edge.geometry) && edge.geometry.length >= 2)
    ? routeEdges.flatMap((edge, index) => {
        const points = edge.geometry;
        const forward = String(edge.from) === path[index];
        const ordered = forward ? points : [...points].reverse();
        return index ? ordered.slice(1) : ordered;
      })
    : [];
  return {
    from: { id: from._id, name: from.name, code: from.code },
    to: { id: to._id, name: to.name, code: to.code, floor: to.floor ?? null },
    accessibleOnly,
    isSample: path.some((id) => byId.get(id)?.isSample) || routeEdges.some((edge) => edge.isSample),
    routeLabel: mode === "verified" ? "Verified Route" : "Demo Route — Not Verified for Real Navigation",
    geometry,
    totalDistance: total,
    estimatedMinutes: Math.max(1, Math.ceil(total / WALK_M_PER_MIN)),
    path: path.map((id) => ({ id, name: byId.get(id).name, lat: byId.get(id).lat ?? null, lng: byId.get(id).lng ?? null })),
    steps: out,
  };
}
