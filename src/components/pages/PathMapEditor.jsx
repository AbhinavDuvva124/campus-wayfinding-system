"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

const style = { version: 8, sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap contributors" } }, layers: [{ id: "osm", type: "raster", source: "osm" }] };
const emptyGeoJson = { type: "FeatureCollection", features: [] };

export default function PathMapEditor({ locations, from, to, geometry, onChange }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const library = useRef(null);
  const clickPoints = useRef([]);
  const onChangeRef = useRef(onChange);
  const pins = useRef([]);
  const [ready, setReady] = useState(false);
  const points = useMemo(() => { try { const parsed = JSON.parse(geometry || "[]"); return Array.isArray(parsed) ? parsed : []; } catch { return []; } }, [geometry]);
  const start = locations.find((location) => String(location._id) === String(from));
  const end = locations.find((location) => String(location._id) === String(to));

  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => { clickPoints.current = points; }, [points]);

  useEffect(() => {
    let map; let cancelled = false;
    import("maplibre-gl").then((mod) => {
      if (cancelled || !container.current) return;
      const ml = mod.default || mod;
      library.current = ml;
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new ml.Map({ container: container.current, style, center: [75.705, 31.255], zoom: 15 });
      map.addControl(new ml.NavigationControl(), "bottom-right");
      map.on("click", (event) => {
        const next = [...clickPoints.current, [Number(event.lngLat.lng.toFixed(6)), Number(event.lngLat.lat.toFixed(6))]];
        clickPoints.current = next;
        onChangeRef.current(JSON.stringify(next));
      });
      map.on("load", () => {
        map.addSource("editable-walk-path", { type: "geojson", data: emptyGeoJson });
        map.addLayer({ id: "editable-walk-line", type: "line", source: "editable-walk-path", paint: { "line-color": "#126e55", "line-width": 5, "line-dasharray": [1.5, 1] } });
        setReady(true);
      });
      mapRef.current = map;
    });
    return () => { cancelled = true; pins.current.forEach((pin) => pin.remove()); map?.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const source = mapRef.current?.getSource("editable-walk-path");
    if (!ready || !source) return;
    const features = [];
    if (points.length >= 2) features.push({ type: "Feature", properties: { role: "route" }, geometry: { type: "LineString", coordinates: points } });
    points.forEach((coordinates, index) => features.push({ type: "Feature", properties: { role: "point", index: String(index + 1) }, geometry: { type: "Point", coordinates } }));
    source.setData({ type: "FeatureCollection", features });
  }, [points, ready]);

  useEffect(() => {
    if (!ready || !library.current || !mapRef.current) return;
    pins.current.forEach((pin) => pin.remove());
    pins.current = locations.filter((location) => !location.parent && Number.isFinite(location.lat) && Number.isFinite(location.lng)).map((location) => {
      const marker = document.createElement("div");
      marker.className = `path-editor-marker ${location.type === "block" ? "path-editor-block" : ""}`;
      marker.textContent = location.type === "block" ? location.blockNumber || "B" : location.type === "gate" ? "G" : "F";
      marker.title = location.name;
      return new library.current.Marker({ element: marker }).setLngLat([location.lng, location.lat]).addTo(mapRef.current);
    });
  }, [locations, ready]);

  useEffect(() => {
    if (!ready || !start?.lat || !end?.lat || !mapRef.current) return;
    const bounds = new library.current.LngLatBounds([start.lng, start.lat], [end.lng, end.lat]);
    mapRef.current.fitBounds(bounds, { padding: 55, maxZoom: 17 });
  }, [from, to, start, end, ready]);

  function setEndpoints() {
    if (!start || !end || !Number.isFinite(start.lng) || !Number.isFinite(start.lat) || !Number.isFinite(end.lng) || !Number.isFinite(end.lat)) return;
    const middle = points.length > 2 ? points.slice(1, -1) : points;
    const next = [[start.lng, start.lat], ...middle, [end.lng, end.lat]];
    clickPoints.current = next;
    onChange(JSON.stringify(next));
  }
  function undo() { const next = points.slice(0, -1); clickPoints.current = next; onChange(JSON.stringify(next)); }
  function clear() { clickPoints.current = []; onChange("[]"); }

  return <section className="path-editor">
    <div className="path-editor-heading"><div><strong>Draw the walking path</strong><p>Select the start and destination above, then click along the real path on the map.</p></div><span>{points.length} points</span></div>
    <div ref={container} className="path-editor-map" aria-label="Click to draw route geometry" />
    <div className="path-editor-actions"><button type="button" className="pg-btn alt sm" onClick={setEndpoints} disabled={!start?.lat || !end?.lat}>Add selected endpoints</button><button type="button" className="pg-btn alt sm" onClick={undo} disabled={!points.length}>Undo point</button><button type="button" className="pg-btn alt sm" onClick={clear} disabled={!points.length}>Clear path</button><span>Start: {start?.name || "not selected"} · End: {end?.name || "not selected"}</span></div>
  </section>;
}
