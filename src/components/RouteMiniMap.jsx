"use client";

import { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

const style = { version: 8, sources: { osm: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, attribution: "© OpenStreetMap contributors" } }, layers: [{ id: "osm", type: "raster", source: "osm" }] };

export default function RouteMiniMap({ route }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  useEffect(() => {
    if (!route?.geometry || route.geometry.length < 2 || !el.current) return;
    let map, cancelled = false;
    import("maplibre-gl").then((mod) => {
      if (cancelled || !el.current) return;
      const ml = mod.default || mod;
      map = new ml.Map({ container: el.current, style, center: route.geometry[0], zoom: 15 });
      map.addControl(new ml.NavigationControl(), "top-right");
      map.on("load", () => {
        map.addSource("walk-route", { type: "geojson", data: { type: "Feature", geometry: { type: "LineString", coordinates: route.geometry }, properties: {} } });
        map.addLayer({ id: "walk-line", type: "line", source: "walk-route", paint: { "line-color": "#126e55", "line-width": 5 } });
        const bounds = route.geometry.reduce((b, point) => b.extend(point), new ml.LngLatBounds(route.geometry[0], route.geometry[0]));
        map.fitBounds(bounds, { padding: 48, maxZoom: 17 });
        for (const [coord, label] of [[route.geometry[0], "Start"], [route.geometry.at(-1), "Destination"]]) {
          const marker = document.createElement("div"); marker.textContent = label; marker.style.cssText = "background:#fff;border:2px solid #126e55;border-radius:5px;padding:3px 6px;font-size:12px;font-weight:700;white-space:nowrap";
          new ml.Marker({ element: marker }).setLngLat(coord).addTo(map);
        }
        for (const point of (route.path || []).slice(1, -1).filter((step) => Number.isFinite(step.lng) && Number.isFinite(step.lat))) {
          const marker = document.createElement("div"); marker.className = "route-intermediate-marker"; marker.title = point.name;
          new ml.Marker({ element: marker }).setLngLat([point.lng, point.lat]).addTo(map);
        }
      });
      mapRef.current = map;
    });
    return () => { cancelled = true; map?.remove(); mapRef.current = null; };
  }, [route]);
  if (!route?.geometry || route.geometry.length < 2) return <p className="pg-note">This route has no mapped path geometry yet.</p>;
  return <div aria-label="Map showing the walking route" style={{ height: 360, maxWidth: "100%", borderRadius: 8, overflow: "hidden", margin: "16px 0" }} ref={el} />;
}
