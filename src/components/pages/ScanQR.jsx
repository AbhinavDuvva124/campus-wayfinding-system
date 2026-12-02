"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, MapPin, Navigation, QrCode } from "lucide-react";
import SiteShell from "@/components/layout/SiteShell";
import PageHeader from "@/components/layout/PageHeader";
import RouteResult from "@/components/RouteResult";
import LocationInput from "./LocationInput";
import HowTo from "@/components/layout/HowTo";
import { api } from "@/lib/client";
import { popular, friendly } from "@/lib/places";

function extractCode(v) {
  try {
    return new URL(v).searchParams.get("code") || v;
  } catch {
    return v;
  }
}

export default function ScanQR() {
  const [code, setCode] = useState("");
  const [here, setHere] = useState(null);
  const [locations, setLocations] = useState([]);
  const [to, setTo] = useState("");
  const [route, setRoute] = useState(null);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scannerControlsRef = useRef(null);
  const scanActiveRef = useRef(false);
  const result = useRef(null);

  useEffect(() => {
    api("/api/locations?limit=200").then((r) => setLocations(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (route) result.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [route]);

  const lookup = useCallback(async (value) => {
    setError("");
    setRoute(null);
    if (!value.trim()) return;
    try {
      const r = await api(`/api/qr/${encodeURIComponent(extractCode(value).trim())}`);
      setHere(r.data);
    } catch (e) {
      setHere(null);
      setError(/invalid|not found/i.test(e.message) ? "That code isn't recognised. Check it and try again." : e.message);
    }
  }, []);

  useEffect(() => {
    const codeParam = new URLSearchParams(window.location.search).get("code");
    if (!codeParam) return;
    const lookupTimer = window.setTimeout(() => { setCode(codeParam); lookup(codeParam); }, 0);
    return () => window.clearTimeout(lookupTimer);
  }, [lookup]);

  function stop() {
    scanActiveRef.current = false;
    scannerControlsRef.current?.stop();
    scannerControlsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }

  useEffect(() => stop, []);

  async function startScan() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Camera scanning isn't available here. Type the QR code to continue.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      scanActiveRef.current = true;
      setScanning(true);
      await new Promise((r) => setTimeout(r, 50));
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play();
      if ("BarcodeDetector" in window) {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const tick = async () => {
          if (!scanActiveRef.current) return;
          try {
            const found = await detector.detect(video);
            if (found.length) {
              const value = extractCode(found[0].rawValue);
              setCode(value);
              stop();
              lookup(value);
              return;
            }
          } catch {}
          if (scanActiveRef.current) setTimeout(tick, 400);
        };
        tick();
      } else {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        if (!scanActiveRef.current) return;
        const reader = new BrowserQRCodeReader();
        scannerControlsRef.current = await reader.decodeFromVideoElement(video, (result) => {
          if (!result || !scanActiveRef.current) return;
          const value = extractCode(result.getText());
          setCode(value);
          stop();
          lookup(value);
        });
        if (!scanActiveRef.current) scannerControlsRef.current?.stop();
      }
    } catch {
      setError("Camera scanning couldn't start. Check camera permission or type the QR code instead.");
      stop();
    }
  }

  async function getRoute(e) {
    e.preventDefault();
    setError("");
    try {
      const r = await api(`/api/qr/${encodeURIComponent(here.qrCode || here.code)}?to=${encodeURIComponent(to)}`);
      setRoute(r.route);
    } catch (err) {
      setError(friendly(err.message));
    }
  }

  return (
    <SiteShell>
      <div className="pg-wrap">
        <PageHeader icon={QrCode} eyebrow="Scan QR" title="Scan, then walk" sub="Scan the code at any spot on campus to start from there." />
        <div className="pg-card">
          {scanning && <video ref={videoRef} className="qr-video" muted playsInline />}
          <div className="qr-actions">
            {scanning
              ? <button className="pg-btn alt" type="button" onClick={stop}>Stop camera</button>
              : <button className="pg-btn" type="button" onClick={startScan}><Camera size={19} /> Scan with camera</button>}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); lookup(code); }} style={{ marginTop: 18 }}>
            <div className="pg-field">
              <label htmlFor="code">Or type the code</label>
              <div style={{ display: "flex", gap: 10 }}>
                <input id="code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="block-34" style={{ flex: 1 }} />
                <button className="pg-btn alt">Find</button>
              </div>
            </div>
          </form>
        </div>
        {error && <div className="pg-msg pg-err" role="alert">{error}</div>}
        {here && (
          <form className="pg-card" onSubmit={getRoute}>
            <div className="here" style={{ marginBottom: 18 }}>
              <span className="here-pin"><MapPin size={22} /></span>
              <div>
                <div className="pg-eyebrow" style={{ margin: 0 }}>You are at</div>
                <h2>{here.name}</h2>
                {here.description && <p>{here.description}</p>}
              </div>
            </div>
            <LocationInput id="qr-to" label="Where to?" value={to} onChange={setTo} options={locations} placeholder="Block 34" />
            {locations.length > 0 && (
              <div className="chips" style={{ marginBottom: 18 }}>
                {popular(locations).map((l) => (
                  <button type="button" key={l._id} className={`chip ${to === l.name ? "on" : ""}`} onClick={() => setTo(l.name)}>{l.name}</button>
                ))}
              </div>
            )}
            <button className="pg-btn"><Navigation size={18} /> Get directions</button>
          </form>
        )}
        <RouteResult route={route} innerRef={result} />
        {!here && <HowTo steps={[["Scan", "Point your camera at a Campus Wayfinding QR code."], ["Choose", "Tell us where you want to go."], ["Walk", "Get directions starting from the exact spot you scanned."]]} />}
      </div>
    </SiteShell>
  );
}
