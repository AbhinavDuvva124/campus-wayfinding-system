export function locationValidation(location) {
  const hasLat = location.lat !== undefined && location.lat !== null && location.lat !== "";
  const hasLng = location.lng !== undefined && location.lng !== null && location.lng !== "";
  if (hasLat !== hasLng) return "Latitude and longitude must be provided together.";
  if (hasLat && (!Number.isFinite(Number(location.lat)) || Number(location.lat) < -90 || Number(location.lat) > 90 || !Number.isFinite(Number(location.lng)) || Number(location.lng) < -180 || Number(location.lng) > 180)) return "Coordinates are outside valid latitude/longitude ranges.";
  if (location.verificationStatus === "sample" && !location.isSample) return "Sample status must be paired with isSample=true.";
  if (location.isSample && location.verificationStatus !== "sample") return "Sample records must retain sample verification status.";
  if (location.verificationStatus === "verified" && (location.isSample || !String(location.dataSource || "").trim() || ((hasLat || hasLng) && !String(location.coordinateSource || "").trim()) || /sample|demo|synthetic/i.test(String(location.coordinateSource || "")) || /sample|demo|synthetic/i.test(String(location.dataSource || "")))) return "Verified locations need reliable source metadata and cannot use sample coordinates.";
  return null;
}

export function edgeValidation(edge) {
  if (edge.from && edge.to && String(edge.from) === String(edge.to)) return "A route edge must connect two different locations.";
  if (edge.geometry && (!Array.isArray(edge.geometry) || edge.geometry.some((p) => !Array.isArray(p) || p.length !== 2 || !Number.isFinite(Number(p[0])) || !Number.isFinite(Number(p[1])) || Number(p[0]) < -180 || Number(p[0]) > 180 || Number(p[1]) < -90 || Number(p[1]) > 90))) return "Path geometry must contain valid [longitude, latitude] coordinate pairs.";
  if (edge.verificationStatus === "verified" && (edge.isSample || !String(edge.dataSource || "").trim() || /sample|demo|synthetic/i.test(String(edge.dataSource || "")) || !Array.isArray(edge.geometry) || edge.geometry.length < 2)) return "Verified paths need a reliable source and at least two mapped coordinates, and cannot be sample edges.";
  return null;
}
