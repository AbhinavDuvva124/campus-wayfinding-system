// Shared tile source for every map so a provider change is applied consistently.
export const STREET_MAP_SOURCE = {
  type: "raster",
  tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
  tileSize: 256,
  attribution: "© OpenStreetMap contributors",
};

export const STREET_MAP_STYLE = {
  version: 8,
  sources: { streets: STREET_MAP_SOURCE },
  layers: [{ id: "streets", type: "raster", source: "streets" }],
};
