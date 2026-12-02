"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Navigation, Route } from "lucide-react";
import SiteShell from "@/components/layout/SiteShell";
import PageHeader from "@/components/layout/PageHeader";
import RouteResult from "@/components/RouteResult";
import LocationInput from "./LocationInput";
import HowTo from "@/components/layout/HowTo";
import { api } from "@/lib/client";
import { popular, friendly } from "@/lib/places";

export default function FindLocation() {
  const [locations, setLocations] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [accessible, setAccessible] = useState(false);
  const [mode, setMode] = useState("demo");
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const result = useRef(null);

  useEffect(() => {
    api(`/api/locations?limit=200&mode=${mode}`)
      .then((r) => setLocations(r.data))
      .catch((e) => setError(friendly(e.message)));
  }, [mode]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const start = params.get("from");
      const destination = params.get("to");
      if (start) setFrom(start);
      if (destination) setTo(destination);
      if (params.has("accessible")) setAccessible(params.get("accessible") === "1");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (from) return;
    const gate = locations.find((location) => location.type === "gate");
    if (gate) {
      const timer = window.setTimeout(() => setFrom((current) => current || gate.name), 0);
      return () => window.clearTimeout(timer);
    }
  }, [locations, from]);

  useEffect(() => {
    if (route) result.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [route]);

  async function calculate(start, destination) {
    setError("");
    setRoute(null);
    setLoading(true);
    try {
      const q = new URLSearchParams({ from: start, to: destination, accessible: String(accessible), mode });
      const r = await api(`/api/routes?${q}`);
      setRoute(r.data);
    } catch (err) {
      setError(mode === "verified" ? "Verified campus locations and walking paths are not available for this destination yet." : friendly(err.message));
    } finally {
      setLoading(false);
    }
  }

  async function submit(event) { event.preventDefault(); await calculate(from, to); }

  const swap = () => {
    setFrom(to);
    setTo(from);
    setRoute(null);
  };

  async function reverseRoute() {
    const start = to; const destination = from;
    setFrom(start); setTo(destination);
    await calculate(start, destination);
  }

  function changeDestination() {
    setRoute(null); setError("");
    document.getElementById("to")?.focus();
  }

  function resetRoute() {
    setRoute(null); setError(""); setTo("");
    const gate = locations.find((location) => location.type === "gate");
    setFrom(gate?.name || "");
  }

  return (
    <SiteShell>
      <div className="pg-wrap">
        <PageHeader icon={Route} eyebrow="Find Location" title="Where to?" sub="Pick a start and a destination. We'll show the way." />
        <form className="pg-card" onSubmit={submit}>
          <div className="fl-row">
            <LocationInput id="from" label="From" value={from} onChange={setFrom} options={locations} placeholder="Gate 1" />
            <button type="button" className="swap" onClick={swap} aria-label="Swap start and destination"><ArrowLeftRight size={20} /></button>
            <LocationInput id="to" label="To" value={to} onChange={setTo} options={locations} placeholder="Block 34" />
          </div>
          {locations.length > 0 && (
            <div style={{ marginTop: 18 }}>
              <div className="chips-label">Popular</div>
              <div className="chips">
                {popular(locations).map((l) => (
                  <button type="button" key={l._id} className={`chip ${to === l.name ? "on" : ""}`} onClick={() => setTo(l.name)}>{l.name}</button>
                ))}
              </div>
            </div>
          )}
          <div className="fl-opts">
            <label className="pg-field"><span>Route data</span><select value={mode} onChange={(e) => setMode(e.target.value)}><option value="demo">Demonstration routes</option><option value="verified">Verified routes only</option></select></label>
            <label className="switch">
              <input type="checkbox" checked={accessible} onChange={(e) => setAccessible(e.target.checked)} />
              <span className="switch-ui" />
              Accessible routes only
            </label>
            <button className="pg-btn" disabled={loading}>
              {loading ? <span className="pg-spin" /> : <Navigation size={18} />}
              {loading ? "Finding" : "Get route"}
            </button>
          </div>
        </form>
        {error && <div className="pg-msg pg-err" role="alert">{error}</div>}
        <RouteResult route={route} innerRef={result} />
        {route && <div className="route-actions" aria-label="Route actions"><button type="button" className="pg-btn alt" onClick={reverseRoute} disabled={loading}>Reverse route</button><button type="button" className="pg-btn alt" onClick={changeDestination}>Change destination</button><button type="button" className="pg-btn alt" onClick={resetRoute}>Reset route</button></div>}
        {!route && <HowTo steps={[["Pick", "Choose where you are and where you want to go."], ["Go", "Get the shortest route with distance and time."], ["Walk", "Follow the numbered steps. Use the toggle for step-free paths."]]} />}
      </div>
    </SiteShell>
  );
}
