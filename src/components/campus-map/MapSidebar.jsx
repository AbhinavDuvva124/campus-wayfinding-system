import { Search } from "lucide-react";

const types = ["all", "block", "gate", "administrative_building", "classroom", "laboratory", "library", "auditorium", "examination_center", "student_service", "hostel", "sports", "medical", "parking", "transport", "facility", "landmark"];
const labels = { all: "All categories", block: "Academic blocks", gate: "Demo gates", administrative_building: "Administration", classroom: "Classrooms", laboratory: "Laboratories", library: "Libraries", auditorium: "Auditoriums", examination_center: "Examination centres", student_service: "Student services", hostel: "Hostels", sports: "Sports", medical: "Medical", parking: "Parking", transport: "Transport", facility: "Facilities", landmark: "Landmarks" };

export default function MapSidebar({ items, query, setQuery, type, setType, selectedId, onSelect, emptyMessage, onSearch, loading }) {
  return (
    <aside className="map-side">
      <div className="map-side-top">
        <form className="map-search-form" onSubmit={(event) => { event.preventDefault(); onSearch?.(); }}>
          <label className="sr-only" htmlFor="map-search">Search blocks and facilities</label>
          <input id="map-search" className="map-search" type="search" placeholder="Try 34 or Block 34" value={query} onChange={(e) => setQuery(e.target.value)} />
          <button className="pg-btn sm" aria-label="Search map"><Search size={17} /></button>
        </form>
        <label className="map-filter-label" htmlFor="map-category">Filter by category</label>
        <select id="map-category" className="map-category-select" value={type} onChange={(e) => setType(e.target.value)}>
          {types.map((value) => <option key={value} value={value}>{labels[value]}</option>)}
        </select>
      </div>
      <div className="map-list">
        {loading && <p className="pg-empty" role="status">Loading demo locations…</p>}
        {!loading && items.map((l) => (
          <button type="button" key={l._id} className={`map-item ${selectedId === l._id ? "on" : ""}`} onClick={() => onSelect(l)}>
            <span className={`map-list-marker ${l.type}-list-marker`}>{l.type === "block" ? l.blockNumber : ""}</span>
            <span className="map-item-text"><strong>{l.name}</strong><small>{l.isSample ? "Demo · " : ""}{labels[l.type] || l.type}</small></span>
          </button>
        ))}
        {!loading && !items.length && <div className="pg-empty">{emptyMessage || "No matching locations. Try a block number."}</div>}
      </div>
    </aside>
  );
}
