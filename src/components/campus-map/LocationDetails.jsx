import Link from "next/link";
import { Navigation } from "lucide-react";

export default function LocationDetails({ location, locationChildren = [], onClose }) {
  if (!location) return null;
  return (
    <div className="map-details">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <h2>{location.name}</h2>
        <button className="map-close" onClick={onClose} aria-label="Close">×</button>
      </div>
      <p className="meta">{location.type} · {location.code}</p>
      {location.blockNumber && <p><strong>Block {location.blockNumber}</strong></p>}
      {location.nameSource && <p className="meta">Block designation source: <a href={location.nameSource} target="_blank" rel="noreferrer">source</a></p>}
      {location.coordinateSource && <p className="meta">Coordinate source: {location.coordinateSource}</p>}
      {location.department && <p>{location.department}</p>}
      <p className="meta">{location.isSample ? "Sample location · not verified" : `${location.verificationStatus || "unverified"} · ${location.dataSource || "Source unavailable"}`}</p>
      {Array.isArray(location.floors) && location.floors.length > 0 && <p>Floors: {location.floors.join(", ")}</p>}
      {location.accessible != null && <p>Accessibility: {location.accessible ? "Marked accessible" : "Not marked accessible"}</p>}
      {location.description && <p>{location.description}</p>}
      {!location.description && <p className="meta">Entrance and department details are not available in this record.</p>}
      {locationChildren.length > 0 && (
        <>
          <strong>Rooms</strong>
          <ul>{locationChildren.map((c) => <li key={c._id}>{c.name}{c.floor != null ? ` · floor ${c.floor}` : ""}</li>)}</ul>
        </>
      )}
      <Link className="pg-btn block" style={{ color: "#fff" }} href={`/find-location?to=${encodeURIComponent(location.code)}`}>
        <Navigation size={18} /> Directions
      </Link>
    </div>
  );
}
