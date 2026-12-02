# Campus data status

This is a student wayfinding prototype, not an LPU-endorsed navigation service. The campus CSV contains a synthetic coordinate grid; its records and routes are labeled as samples in MongoDB and in the interface.

## Sources and classifications

- `scripts/data/osm.json`: the 58-record OpenStreetMap snapshot received with the project. The audit found nearby restaurants, gyms, apartments, PGs and roads mixed with a small number of LPU-related features. The migration archived 52 records without deleting them. Six possible LPU features remain active for admin review, but are `unverified` and hidden from the public verified map. Their OSM snapshot coordinates are not treated as campus-verified.
- `scripts/data/campus.csv`: 38 numbered blocks, four gates and nine facilities/landmarks positioned on a regular synthetic grid. Every record has `isSample: true`, `verificationStatus: sample`, and source metadata. The four gates are demo labels, not official gate claims.
- Block 30 is named in LPU's [official ethical compliance page](https://www.lpu.in/SUSTAINABLE/sdg8/grievance-procedure.php) (Block 30, Room 302). Block 34 is named in an [LPU campus article](https://happenings.lpu.in/everything-a-fresher-needs-to-keep-in-mind/) and in an [LPU event notice](https://happenings.lpu.in/present-your-business-idea-in-100-seconds/) (Room 213, Block 34). Those sources verify the names only; this project's block coordinates remain synthetic and the corresponding records therefore remain `sample`.
- The LPU [SDG 11 campus information](https://www.lpu.in/SUSTAINABLE/sdg11/sustainable-cities-and-communities.php) describes campus pedestrian paths and walkways, but supplies no usable route geometry or machine-readable campus boundary in the materials inspected for this project.
- No verified campus gate coordinates, room floor plan, campus boundary polygon, building footprints, or walkable path graph were available in the supplied snapshot. Do not treat sample locations as real directions.

## Current database state

Run `npm run db:report` for live counts. The last successful import produced 58 archived/reviewable OSM records, 51 synthetic demo destinations, three expressly fictional demo rooms, and 76 sample graph edges. There are no verified route edges. Verified map mode intentionally excludes all sample data.

`npm run db:backup` creates an EJSON backup under ignored `.db-backups/` before manual database migrations. The first pre-migration backup is under `.db-backups/campus_wayfinding-2026-12-02T14-19-11-241Z`.

## Data to collect for real navigation

An authorized campus representative should provide an approved campus boundary, official gate names and coordinates, building entrances and exact block identifiers, department/floor/room lists, accessible entrances, and traced pedestrian paths with distance and access notes. Admin can add or import records, set source and verification status, edit coordinates and route geometry, and export the campus directory. Verified path edges require a source and mapped coordinate geometry.
