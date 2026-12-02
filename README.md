# LPU Campus Wayfinding

Next.js campus navigation app with a MongoDB/Mongoose backend.

## Run locally

1. Install dependencies with `npm install`.
2. Configure your own Atlas URI in `.env.local`. Set `MONGODB_DB_NAME=campus_wayfinding` and provide `JWT_SECRET`, `ADMIN_USER`, and `ADMIN_PASS`.
3. Follow [DATABASE_SETUP.md](./DATABASE_SETUP.md) to create the Atlas cluster, verify DNS/database connectivity, and optionally import the bundled location snapshot.
4. Start the development server with `npm run dev` and open <http://localhost:3000>.

Useful database commands:

```powershell
npm run db:check
npm run db:seed:dry
npm run db:seed
npm run db:backup
npm run db:migrate:locations
npm run db:seed:demo
npm run db:report
npm run verify:flows
```

`db:backup` writes a private, ignored JSON snapshot before a migration. `db:migrate:locations` archives the imported external/unconfirmed OSM records without deleting them. `db:seed:demo` adds clearly labeled sample blocks, gates, facilities, rooms and a connected demonstration route graph. These sample coordinates and paths are not safe for real navigation. Verified mode currently shows only records with source-backed verified status; see `DATA_STATUS.md`.

## Validation

```powershell
npm run lint
npm run build
```
