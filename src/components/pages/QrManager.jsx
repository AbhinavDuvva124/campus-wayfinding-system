"use client";

import { useState } from "react";
import QRCode from "qrcode";
import Image from "next/image";

export default function QrManager({ locations }) {
  const [qr, setQr] = useState(null);
  const [error, setError] = useState("");
  async function generate(location) {
    setError("");
    try {
      const url = `${window.location.origin}/scan-qr?code=${encodeURIComponent(location.qrCode || location.code)}`;
      const dataUrl = await QRCode.toDataURL(url, { width: 320, margin: 2, errorCorrectionLevel: "M" });
      setQr({ ...location, dataUrl });
    } catch { setError("Could not create that QR code."); }
  }
  function download() {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr.dataUrl;
    a.download = `${qr.code}-qr.png`;
    a.click();
  }
  function printQr() {
    if (!qr) return;
    const win = window.open("", "_blank");
    if (!win) { setError("Allow pop-ups to print the QR code."); return; }
    win.opener = null;
    const title = win.document.createElement("h2"); title.textContent = qr.name;
    const img = win.document.createElement("img"); img.src = qr.dataUrl; img.alt = `QR code for ${qr.name}`; img.width = 320; img.height = 320;
    const code = win.document.createElement("p"); code.textContent = qr.qrCode || qr.code;
    win.document.body.replaceChildren(title, img, code);
    win.document.title = `QR code — ${qr.name}`;
    img.onload = () => win.print();
  }
  return <div className="pg-card">
    <h2>Destination QR codes</h2>
    <p>Codes open the destination in this app. Sample locations remain clearly labeled.</p>
    {error && <div className="pg-msg pg-err" role="alert">{error}</div>}
    <div className="pg-grid">
      <div className="pg-field"><label htmlFor="qr-location">Destination</label><select id="qr-location" defaultValue="" onChange={(e) => { const loc = locations.find((x) => x._id === e.target.value); if (loc) generate(loc); }}><option value="" disabled>Select a campus location</option>{locations.filter((l) => l.isActive !== false).map((l) => <option key={l._id} value={l._id}>{l.name}{l.isSample ? " · Sample" : ""}</option>)}</select></div>
    </div>
    {qr && <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", marginTop: 18 }}><div><strong>{qr.name}</strong><div><small>{qr.qrCode || qr.code}</small></div>{qr.isSample && <p className="pg-note">Sample destination</p>}</div><Image src={qr.dataUrl} alt={`QR code for ${qr.name}`} width={180} height={180} unoptimized/><button className="pg-btn" type="button" onClick={download}>Download PNG</button><button className="pg-btn alt" type="button" onClick={printQr}>Print</button></div>}
  </div>;
}
