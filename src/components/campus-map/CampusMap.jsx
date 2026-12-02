"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Minimize2 } from "lucide-react";
import "maplibre-gl/dist/maplibre-gl.css";
import "./CampusMap.css";
import SiteShell from "@/components/layout/SiteShell";
import MapSidebar from "./MapSidebar";
import LocationDetails from "./LocationDetails";
import { api } from "@/lib/client";

const CENTER = [75.705, 31.255];
function editDistance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const above = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1)); diag = above; }
  }
  return row[b.length];
}
const STYLE = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

export default function CampusMap() {
  const [requestedQuery, setRequestedQuery] = useState("");
  const [locations, setLocations] = useState([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [mode, setMode] = useState("demo");
  const [selected, setSelected] = useState(null);
  const [children, setChildren] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const el = useRef(null);
  const mapRef = useRef(null);
  const markers = useRef([]);
  const currentMarker = useRef(null);
  const maplibre = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const autoSelected = useRef("");

  useEffect(() => {
    const loadingTimer = window.setTimeout(() => { setLoading(true); setError(""); }, 0);
    api(`/api/locations?limit=200&mode=${mode}`)
      .then((r) => setLocations(r.data.filter((l) => !l.parent)))
      .catch((e) => setError(e.message))
      .finally(() => { window.clearTimeout(loadingTimer); setLoading(false); });
  }, [mode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const requested = new URLSearchParams(window.location.search).get("q") || "";
      setQuery(requested);
      setRequestedQuery(requested);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const requested = requestedQuery;
    if (!requested || !mapReady || !locations.length || autoSelected.current === requested) return;
    const normalized = requested.toLowerCase().replace(/^academic\s+/, "").replace(/^block\s*[-#]?\s*/, "").trim();
    const match = locations.find((location) => location.blockNumber === normalized)
      || locations.find((location) => location.name.toLowerCase() === requested.toLowerCase())
      || locations.find((location) => location.name.toLowerCase().includes(requested.toLowerCase()));
    autoSelected.current = requested;
    if (!match) return;
    const timer = window.setTimeout(() => {
      setSelected(match);
      if (match.lat != null && match.lng != null) mapRef.current?.flyTo({ center: [match.lng, match.lat], zoom: 17 });
      api(`/api/locations/${match._id}`).then((result) => setChildren(result.children || [])).catch(() => setChildren([]));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedQuery, mapReady, locations]);

  useEffect(() => { mapRef.current?.resize(); }, [fullScreen]);

  useEffect(() => {
    if (!fullScreen) return;
    const closeOnEscape = (event) => { if (event.key === "Escape") setFullScreen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [fullScreen]);

  useEffect(() => {
    let map;
    let cancelled = false;
    import("maplibre-gl").then((m) => {
      if (cancelled || !el.current) return;
      maplibre.current = m.default || m;
      maplibre.current.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      map = new maplibre.current.Map({ container: el.current, style: STYLE, center: CENTER, zoom: 15 });
      map.addControl(new maplibre.current.NavigationControl(), "bottom-right");
      map.on("load", () => setMapReady(true));
      mapRef.current = map;
    });
    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return locations.filter((l) => {
      if (type !== "all" && l.type !== type) return false;
      const values = [l.name, l.code, l.blockNumber, ...(l.aliases || []), ...(l.keywords || [])].map((v) => String(v || "").toLowerCase());
      if (!q || values.some((v) => v.includes(q))) return true;
      if (q.length < 4) return false;
      const queryWords = q.split(/[\s-]+/).filter(Boolean);
      return values.some((v) => v.split(/[\s-]+/).some((word) => queryWords.some((queryWord) => Math.abs(word.length - queryWord.length) <= 1 && editDistance(word, queryWord) <= 1)));
    }).sort((a, b) => {
      const priority = (location) => location.type === "block" ? 0 : location.type === "gate" ? 1 : 2;
      return priority(a) - priority(b) || (a.type === "block" && b.type === "block" ? Number(a.blockNumber) - Number(b.blockNumber) : a.name.localeCompare(b.name));
    });
  }, [locations, query, type]);

  async function select(l) {
    setSelected(l);
    setChildren([]);
    if (l.lat != null && l.lng != null) mapRef.current?.flyTo({ center: [l.lng, l.lat], zoom: 17 });
    try {
      const r = await api(`/api/locations/${l._id}`);
      setChildren(r.children || []);
    } catch {}
  }

  useEffect(() => {
    if (!mapReady || !maplibre.current || !mapRef.current) return;
    markers.current.forEach((m) => m.remove());
    const map = mapRef.current;
    markers.current = filtered
      .filter((l) => l.lat != null && l.lng != null)
      .map((l) => {
        const pin = document.createElement("div");
        pin.className = `map-pin ${l.type}-pin ${selected?._id === l._id ? "selected-pin" : ""}`;
        pin.title = l.name;
        if (l.type === "block") pin.textContent = l.blockNumber || l.name.replace(/\D/g, "");
        else pin.textContent = ({ gate: "G", room: "R", classroom: "R", facility: "F", landmark: "L", administrative_building: "A", library: "L", laboratory: "L", auditorium: "A", medical: "M", sports: "S", hostel: "H", parking: "P", transport: "T" })[l.type] || "•";
        pin.addEventListener("click", () => select(l));
        return new maplibre.current.Marker({ element: pin }).setLngLat([l.lng, l.lat]).addTo(map);
      });
  }, [filtered, mapReady, selected]);

  function locateMe() {
    setError("");
    if (!maplibre.current || !mapRef.current) { setError("The map is still loading."); return; }
    if (!navigator.geolocation) { setError("This browser does not provide location access."); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      const point = [coords.longitude, coords.latitude];
      mapRef.current?.flyTo({ center: point, zoom: 17 });
      currentMarker.current?.remove();
      const dot = document.createElement("div"); dot.className = "current-location-pin"; dot.setAttribute("aria-label", "Your current location");
      currentMarker.current = new maplibre.current.Marker({ element: dot }).setLngLat(point).addTo(mapRef.current);
    }, () => setError("Current location is unavailable. Check browser location permission."), { enableHighAccuracy: true, timeout: 10000 });
  }

  function searchMap() {
    if (filtered.length) select(filtered[0]);
  }

  return (
    <SiteShell>
      <div className="map-layout">
        <MapSidebar items={filtered} query={query} setQuery={setQuery} type={type} setType={setType} selectedId={selected?._id} onSelect={select} onSearch={searchMap} loading={loading} emptyMessage={mode === "verified" ? "No source-verified campus locations are available yet." : undefined} />
        <div className={`map-area ${fullScreen ? "fullscreen" : ""}`}>
          <div className="map-toolbar">
            <label htmlFor="map-mode" style={{ marginRight: 8 }}>Map data</label>
            <select id="map-mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="demo">Demonstration (sample data)</option>
              <option value="verified">Verified only</option>
            </select>
            <button type="button" className="pg-btn sm alt" onClick={locateMe}>My location</button>
            <button type="button" className="pg-btn sm alt" onClick={() => { setSelected(null); mapRef.current?.flyTo({ center: CENTER, zoom: 15 }); }}>Reset view</button>
            <button type="button" className="pg-btn sm" aria-label={fullScreen ? "Exit full-screen map" : "Open full-screen map"} onClick={() => setFullScreen((value) => !value)}>{fullScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />} {fullScreen ? "Exit full screen" : "Full screen"}</button>
          </div>
          {mode === "demo" && <div style={{ position: "absolute", zIndex: 3, bottom: 16, left: 16, background: "#fff7df", padding: "8px 12px", borderRadius: 6 }}>Sample locations and routes are approximate and not verified for real navigation.</div>}
          <div className="map-legend" aria-label="Map legend"><strong>Map legend</strong><span><b className="legend-block">34</b> Academic block</span><span><b className="legend-gate">G</b> Campus gate</span><span><b className="legend-room">R</b> Room</span><span><b className="legend-facility">F</b> Facility or landmark</span></div>
          {mode === "verified" && <div style={{ position: "absolute", zIndex: 3, bottom: 16, left: 16, background: "white", padding: "8px 12px", borderRadius: 6 }}>No verified campus boundary or walking paths have been imported.</div>}
          <div ref={el} className="map-canvas" />
          {error && <div className="pg-err" style={{ position: "absolute", top: 12, left: 12, zIndex: 5 }}>{error}</div>}
          <LocationDetails location={selected} locationChildren={children} onClose={() => setSelected(null)} />
        </div>
      </div>
    </SiteShell>
  );
}
