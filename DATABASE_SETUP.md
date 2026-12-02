# MongoDB Atlas setup

## Create your own Atlas database

1. Create or sign in to your MongoDB account at [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a project for Campus Wayfinding, then create an **Atlas Free** cluster. Atlas's free cluster is sufficient for local development; choose a nearby supported region.
3. In **Security → Database & Network Access → Database Users**, create a database user with password authentication. Under **Specific Privileges**, grant `readWrite` on `campus_wayfinding`. This database user is separate from your Atlas website login.
4. In **Security → Network Access**, add your laptop's current public IP address. Avoid allowing access from every IP. If your public IP changes, update this entry.
5. From the cluster's **Connect → Drivers** panel, copy the Node.js connection string. Use the username and password for the database user from step 3.
6. Open `.env.local` in the project root and set `MONGODB_URI` to the copied string. Keep `MONGODB_DB_NAME=campus_wayfinding`. Do not send the URI or password in chat or commit `.env.local`.

If the database password contains URI-reserved characters (`$ : / ? # [ ] @`), percent-encode those characters in the URI. Keep the raw password in Atlas; only the URI form is encoded.

## Verify and initialize

```powershell
npm run db:check
npm run db:seed:dry
npm run db:seed
npm run dev
```

`db:check` performs a DNS lookup, connects, and pings the configured database without printing the URI. `db:seed:dry` reads the bundled project data and makes no database connection. `db:seed` upserts only records missing by `code`; it does not delete or overwrite existing records.

The bundled `scripts/data/osm.json` contains 58 named, geolocated OpenStreetMap features. It includes nearby points of interest as well as campus-related features. It does not contain room-level data or a verified walkable path network. The seed adds locations only; it does not fabricate rooms, gates, or route edges. Route planning needs verified `edges` records, which can be added using the Admin interface after locations are loaded.

## Project data model

| Collection | Schema/model | Used by |
| --- | --- | --- |
| `locations` | `Location`: name, unique code, type, parent, floor, coordinates, descriptions, keywords, accessibility, QR code | Campus map, search, QR lookup, routing endpoints |
| `edges` | `Edge`: from/to location references, distance, accessibility, instruction | Route planning and Admin route management |
| `visitorrequests` | `VisitorRequest`: visitor contact details, request type/message, optional location, status and admin note | Visitor assistance and Admin requests |

Routes are calculated from `locations` and `edges`; there is no separate route collection. Admin login uses `ADMIN_USER` and `ADMIN_PASS` from `.env.local`, and its signed session uses `JWT_SECRET`. This project has no separate visitor account system.

## DNS troubleshooting

The application and import scripts use the operating system's DNS resolver; they do not force public DNS servers. For an Atlas URI using `mongodb+srv://`, check the hostname from PowerShell:

```powershell
Resolve-DnsName -Type SRV _mongodb._tcp.YOUR_CLUSTER.mongodb.net
```

If this times out, confirm the Atlas cluster is active and the hostname is copied exactly. Then try another network or ask the network administrator whether DNS SRV/TXT lookups and outbound MongoDB TLS connections are permitted. Atlas access-list and database-user problems occur after DNS resolution and produce different errors.
