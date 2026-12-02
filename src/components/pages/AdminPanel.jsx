"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SiteShell from "@/components/layout/SiteShell";
import PageHeader from "@/components/layout/PageHeader";
import MapPicker from "./MapPicker";
import { api, authHeader, clearToken, getToken } from "@/lib/client";
import QrManager from "./QrManager";
import PathMapEditor from "./PathMapEditor";

const blankLoc = { name: "", code: "", type: "block", parent: "", floor: "", lat: "", lng: "", description: "", dataSource: "admin entry", coordinateSource: "", verificationStatus: "unverified", isSample: false };
const blankEdge = { from: "", to: "", distance: "", accessible: true, instruction: "", geometry: "", verificationStatus: "unverified", dataSource: "" };

export default function AdminPanel() {
  const router = useRouter();
  const [tab, setTab] = useState("requests");
  const [requests, setRequests] = useState([]);
  const [locations, setLocations] = useState([]);
  const [edges, setEdges] = useState([]);
  const [loc, setLoc] = useState(blankLoc);
  const [edge, setEdge] = useState(blankEdge);
  const [editingId, setEditingId] = useState(null);
  const [editingEdgeId, setEditingEdgeId] = useState(null);
  const [notes, setNotes] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);

  const call = useCallback(async (path, opts = {}) => {
    try {
      return await api(path, { ...opts, headers: authHeader() });
    } catch (e) {
      if (e.status === 401) {
        clearToken();
        router.replace("/admin/login");
      }
      throw e;
    }
  }, [router]);

  const load = useCallback(async () => {
    try {
      const [r, l, e] = await Promise.all([call("/api/requests"), call("/api/locations?limit=200&mode=all"), call("/api/edges")]);
      setRequests(r.data);
      setLocations(l.data);
      setEdges(e.data);
    } catch (e) {
      setError(e.message);
    }
  }, [call]);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/admin/login");
      return;
    }
    const readyTimer = window.setTimeout(() => {
      setReady(true);
      load();
    }, 0);
    return () => window.clearTimeout(readyTimer);
  }, [router, load]);

  async function run(fn) {
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setNotice(""); setError("");
    try {
      const text = await file.text();
      const rows = file.name.toLowerCase().endsWith(".json") ? JSON.parse(text) : (() => {
        const [head, ...lines] = text.trim().split(/\r?\n/);
        const keys = head.split(",").map((v) => v.trim());
        return lines.map((line) => Object.fromEntries(line.split(",").map((value, i) => [keys[i], value.trim()])));
      })();
      if (!Array.isArray(rows) || rows.length > 500) throw new Error("Import a JSON array or CSV with up to 500 locations.");
      let imported = 0;
      for (const row of rows) {
        if (!row?.name || !row?.code || !["gate", "block", "room", "classroom", "laboratory", "library", "auditorium", "examination_center", "student_service", "hostel", "sports", "medical", "landmark", "parking", "transport", "administrative_building", "facility"].includes(row.type)) throw new Error("Each row needs name, unique code, and a supported type.");
        const body = { ...row, dataSource: row.dataSource || "admin import; source must be reviewed", verificationStatus: row.verificationStatus || "unverified" };
        for (const key of ["lat", "lng", "floor"]) if (body[key] !== undefined && body[key] !== "") body[key] = Number(body[key]);
        await call("/api/locations", { method: "POST", body: JSON.stringify(body) }); imported++;
      }
      await load(); setNotice(`Imported ${imported} locations. Review their source and verification status before publishing.`);
    } catch (e) { setError(e.message); }
  }

  function exportLocations() {
    const blob = new Blob([JSON.stringify(locations, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = "campus-locations.json"; a.click(); URL.revokeObjectURL(url);
  }

  const addLocation = (e) => {
    e.preventDefault();
    const body = { ...loc };
    ["parent", "floor", "lat", "lng", "description"].forEach((k) => body[k] === "" && delete body[k]);
    ["floor", "lat", "lng"].forEach((k) => body[k] !== undefined && (body[k] = Number(body[k])));
    run(async () => {
      await call(editingId ? `/api/locations/${editingId}` : "/api/locations", { method: editingId ? "PUT" : "POST", body: JSON.stringify(body) });
      setEditingId(null);
      setLoc(blankLoc);
    });
  };

  const addEdge = (e) => {
    e.preventDefault();
    run(async () => {
      const geometry = edge.geometry ? JSON.parse(edge.geometry) : [];
      await call(editingEdgeId ? `/api/edges/${editingEdgeId}` : "/api/edges", { method: editingEdgeId ? "PUT" : "POST", body: JSON.stringify({ ...edge, distance: Number(edge.distance), geometry, isSample: edge.verificationStatus === "sample" }) });
      setEditingEdgeId(null);
      setEdge(blankEdge);
    });
  };

  const nodes = locations.filter((l) => !l.parent && l.isActive !== false);
  const blocks = locations.filter((l) => l.type === "block" && l.isActive !== false);

  if (!ready) return null;

  const openCount = requests.filter((r) => !["resolved"].includes(r.status)).length;
  const tabs = [["requests", `Requests${openCount ? ` (${openCount})` : ""}`], ["locations", "Locations"], ["edges", "Connections"], ["qr", "QR codes"]];

  return (
    <SiteShell>
      <div className="pg-wrap">
        <div className="adm-top">
          <PageHeader eyebrow="Admin" title="Dashboard" />
          <button className="pg-btn alt" style={{ marginBottom: 26 }} onClick={() => { clearToken(); router.push("/admin/login"); }}>Log out</button>
        </div>
        <div className="adm-stats">
          <div className="adm-stat"><b>{openCount}</b><span>Open requests</span></div>
          <div className="adm-stat"><b>{locations.length}</b><span>Locations</span></div>
          <div className="adm-stat"><b>{edges.length}</b><span>Connections</span></div>
        </div>
        <div className="tabs" role="tablist">
          {tabs.map(([k, v]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{v}</button>
          ))}
        </div>
        {error && <div className="pg-msg pg-err" role="alert">{error}</div>}
        {notice && <div className="pg-msg" role="status">{notice}</div>}

        {tab === "requests" && (
          <div className="pg-card pg-table-wrap">
            <table className="pg-table">
              <thead><tr><th>Visitor</th><th>Type</th><th>Message</th><th>Place</th><th>Status</th><th>Response</th></tr></thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td>{r.name}<br /><small>{r.email} {r.phone}</small></td>
                    <td style={{ textTransform: "capitalize" }}>{r.type}</td>
                    <td>{r.message}</td>
                    <td>{r.location?.name || r.currentLocation || "-"}{r.destination && <><br /><small>To: {r.destination}</small></>}</td>
                    <td>
                      <span className={`badge b-${r.status}`}>{r.status.replace("_", " ")}</span>
                      <select aria-label="Change status" value={r.status} style={{ display: "block", marginTop: 6, borderRadius: 8, padding: "4px 6px" }} onChange={(e) => run(() => call(`/api/requests/${r._id}`, { method: "PATCH", body: JSON.stringify({ status: e.target.value }) }))}>
                        <option value="open">Open</option>
                        <option value="pending">Pending</option>
                        <option value="in_progress">In progress</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </td>
                    <td><textarea aria-label={`Response to ${r.name || "visitor"}`} rows={2} value={notes[r._id] ?? r.adminNote ?? ""} onChange={(e) => setNotes((prev) => ({ ...prev, [r._id]: e.target.value }))} /><button className="pg-btn sm" onClick={() => run(() => call(`/api/requests/${r._id}`, { method: "PATCH", body: JSON.stringify({ adminNote: notes[r._id] ?? r.adminNote ?? "" }) }))}>Save response</button></td>
                  </tr>
                ))}
                {!requests.length && <tr><td colSpan={6} className="pg-empty">No requests yet.</td></tr>}
              </tbody>
            </table>
          </div>
        )}

        {tab === "locations" && (
          <>
            <div className="pg-card" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><label className="pg-btn alt">Import CSV/JSON<input type="file" accept=".csv,.json,application/json,text/csv" onChange={importFile} hidden /></label><button className="pg-btn alt" type="button" onClick={exportLocations}>Export locations JSON</button></div>
            <MapPicker
              locations={locations}
              point={{ lat: parseFloat(loc.lat), lng: parseFloat(loc.lng) }}
              onPick={(lat, lng) => setLoc((p) => ({ ...p, lat: lat.toFixed(6), lng: lng.toFixed(6) }))}
            />
            <form className="pg-card" onSubmit={addLocation}>
              <h2>Add a place</h2>
              <div className="pg-grid">
                <div className="pg-field"><label>Name</label><input value={loc.name} onChange={(e) => setLoc({ ...loc, name: e.target.value })} required /></div>
                <div className="pg-field"><label>Code (unique)</label><input value={loc.code} onChange={(e) => setLoc({ ...loc, code: e.target.value })} required /></div>
                <div className="pg-field"><label>Type</label>
                  <select value={loc.type} onChange={(e) => setLoc({ ...loc, type: e.target.value })}>
                    {["gate", "block", "room", "classroom", "laboratory", "library", "auditorium", "examination_center", "student_service", "hostel", "sports", "medical", "landmark", "parking", "transport", "administrative_building", "facility"].map((t) => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="pg-field"><label>Parent block (rooms only)</label>
                  <select value={loc.parent} onChange={(e) => setLoc({ ...loc, parent: e.target.value })}>
                    <option value="">None</option>
                    {blocks.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
                  </select>
                </div>
                <div className="pg-field"><label>Floor</label><input type="number" value={loc.floor} onChange={(e) => setLoc({ ...loc, floor: e.target.value })} /></div>
                <div className="pg-field"><label>Description</label><input value={loc.description} onChange={(e) => setLoc({ ...loc, description: e.target.value })} /></div>
                <div className="pg-field"><label>Data source</label><input value={loc.dataSource || ""} onChange={(e) => setLoc({ ...loc, dataSource: e.target.value })} required /></div>
                <div className="pg-field"><label>Coordinate source</label><input value={loc.coordinateSource || ""} onChange={(e) => setLoc({ ...loc, coordinateSource: e.target.value })} /></div>
                <div className="pg-field"><label>Verification status</label><select value={loc.verificationStatus} onChange={(e) => setLoc({ ...loc, verificationStatus: e.target.value, isSample: e.target.value === "sample" })}><option value="unverified">Unverified</option><option value="verified">Verified</option><option value="sample">Sample</option></select></div>
                <div className="pg-field"><label>Latitude</label><input type="number" step="any" value={loc.lat} onChange={(e) => setLoc({ ...loc, lat: e.target.value })} /></div>
                <div className="pg-field"><label>Longitude</label><input type="number" step="any" value={loc.lng} onChange={(e) => setLoc({ ...loc, lng: e.target.value })} /></div>
              </div>
              <button className="pg-btn">{editingId ? "Save place" : "Add place"}</button>{editingId && <button className="pg-btn alt" type="button" onClick={() => { setEditingId(null); setLoc(blankLoc); }}>Cancel edit</button>}
            </form>
            <div className="pg-card pg-table-wrap">
              <table className="pg-table">
                <thead><tr><th>Name</th><th>Code</th><th>Type</th><th>Floor</th><th></th></tr></thead>
                <tbody>
                  {locations.map((l) => (
                    <tr key={l._id}>
                      <td>{l.name}</td><td>{l.code}</td><td style={{ textTransform: "capitalize" }}>{l.type}</td><td>{l.floor ?? "-"}</td>
                      <td><span>{l.isSample ? "Sample" : l.verificationStatus || "Unverified"}{l.isActive === false ? " · Archived" : ""}</span><br /><button className="pg-btn sm" onClick={() => { setEditingId(l._id); setLoc({ ...blankLoc, ...l, parent: l.parent || "", floor: l.floor ?? "", lat: l.lat ?? "", lng: l.lng ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button> <button className="pg-btn sm danger" onClick={() => run(() => call(`/api/locations/${l._id}`, { method: "PUT", body: JSON.stringify({ isActive: l.isActive === false }) }))}>{l.isActive === false ? "Restore" : "Archive"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === "edges" && (
          <>
            <form className="pg-card" onSubmit={addEdge}>
              <h2>Add a connection</h2>
              <div className="pg-grid">
                <div className="pg-field"><label>From</label>
                  <select value={edge.from} onChange={(e) => setEdge({ ...edge, from: e.target.value })} required>
                    <option value="">Select</option>
                    {nodes.map((n) => <option key={n._id} value={n._id}>{n.name}</option>)}
                  </select>
                </div>
                <div className="pg-field"><label>To</label>
                  <select value={edge.to} onChange={(e) => setEdge({ ...edge, to: e.target.value })} required>
                    <option value="">Select</option>
                    {nodes.map((n) => <option key={n._id} value={n._id}>{n.name}</option>)}
                  </select>
                </div>
                <div className="pg-field"><label>Distance (m)</label><input type="number" min="1" value={edge.distance} onChange={(e) => setEdge({ ...edge, distance: e.target.value })} required /></div>
                <div className="pg-field"><label>Instruction (optional)</label><input value={edge.instruction} onChange={(e) => setEdge({ ...edge, instruction: e.target.value })} /></div>
                <div className="pg-field"><label>Verification status</label><select value={edge.verificationStatus} onChange={(e) => setEdge({ ...edge, verificationStatus: e.target.value })}><option value="unverified">Unverified</option><option value="verified">Verified</option><option value="sample">Sample</option></select></div>
                {edge.verificationStatus === "verified" && <div className="pg-field"><label>Path data source</label><input value={edge.dataSource} onChange={(e) => setEdge({ ...edge, dataSource: e.target.value })} required /></div>}
              </div>
              <PathMapEditor locations={nodes} from={edge.from} to={edge.to} geometry={edge.geometry} onChange={(geometry) => setEdge((previous) => ({ ...previous, geometry }))} />
              <label className="switch" style={{ marginBottom: 18 }}>
                <input type="checkbox" checked={edge.accessible} onChange={(e) => setEdge({ ...edge, accessible: e.target.checked })} />
                <span className="switch-ui" />
                Accessible path
              </label>
              <button className="pg-btn">{editingEdgeId ? "Save connection" : "Add connection"}</button>{editingEdgeId && <button className="pg-btn alt" type="button" onClick={() => { setEditingEdgeId(null); setEdge(blankEdge); }}>Cancel edit</button>}
            </form>
            <div className="pg-card pg-table-wrap">
              <table className="pg-table">
                <thead><tr><th>From</th><th>To</th><th>Distance</th><th>Accessible</th><th></th></tr></thead>
                <tbody>
                  {edges.map((x) => (
                    <tr key={x._id}>
                      <td>{x.from?.name}</td><td>{x.to?.name}</td><td>{x.distance} m</td><td>{x.accessible ? "Yes" : "No"}<br /><small>{x.isSample ? "Sample" : x.verificationStatus}</small></td>
                      <td><button className="pg-btn sm" onClick={() => { setEditingEdgeId(x._id); setEdge({ from: x.from?._id || "", to: x.to?._id || "", distance: String(x.distance), accessible: x.accessible, instruction: x.instruction || "", geometry: JSON.stringify(x.geometry || []), verificationStatus: x.verificationStatus || "unverified", dataSource: x.dataSource || "" }); }}>Edit</button> <button className="pg-btn sm danger" onClick={() => run(() => call(`/api/edges/${x._id}`, { method: "PUT", body: JSON.stringify({ isActive: x.isActive === false }) }))}>{x.isActive === false ? "Restore" : "Archive"}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === "qr" && <QrManager locations={locations} />}
      </div>
    </SiteShell>
  );
}
