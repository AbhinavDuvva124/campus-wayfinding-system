# Vercel and MongoDB Atlas deployment

## Vercel project settings

- Import the private GitHub repository as a **Next.js** project.
- Keep the repository root as the project root; it contains `package.json`.
- Use the standard `npm run build` production build. No custom server or Docker image is needed.
- Add production environment variables in Vercel Project Settings. Never add real values to this repository or expose them with a `NEXT_PUBLIC_` prefix.

Required production variables:

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | New Atlas connection URI for a dedicated application database user |
| `MONGODB_DB_NAME` | `campus_wayfinding` |
| `JWT_SECRET` | A unique random secret (at least 32 random bytes) |
| `ADMIN_USER` | A unique administrator username |
| `ADMIN_PASS` | A unique administrator password |

Set these in **Production**. Preview deployments should not receive production database credentials unless they are intentionally allowed to read and write the live campus database.

## Atlas user and network access

Use a dedicated database user with only `readWrite` on `campus_wayfinding`. Rotate the previously exposed database user's password, then remove or disable that old user after the new deployment is verified. Do not use an Atlas Admin role for the application.

Vercel functions use dynamic outbound IP addresses. Atlas/Vercel's integration documentation says Atlas access lists must allow `0.0.0.0/0` for Vercel connectivity, which opens the network endpoint to connection attempts from any IP. This project does not enable that broad rule automatically. If strict IP allowlisting is required, use a hosting option with static egress IPs. If using Vercel Hobby, obtain explicit approval before adding the broad Atlas access-list entry and mitigate it with the restricted database user, strong rotated credentials, and TLS.

## Application behavior

- API routes use the Node.js runtime and the shared Mongoose connection cache in `src/lib/mongodb.js`.
- QR links use the current browser origin, and application API requests are relative URLs; no production host is hardcoded.
- Visitor request throttling is stored in MongoDB, so it applies across serverless instances. Only an HMAC of the source IP is stored, with a ten-minute TTL.
- Existing demo locations and routes are retained. They remain marked and disclosed as sample data.

## Checks before publishing

1. Run `npm run lint` and `npm run build`.
2. After adding the rotated Atlas URI locally, run `npm run db:check` and `npm run verify:flows`.
3. Add the five production variables in Vercel and deploy from the private repository.
4. Verify the deployed homepage, Block 34 search, Gate 1 route, QR destination, visitor request, and administrator login.
5. Confirm Atlas collections still contain 38 sample blocks, four sample gates, and 76 sample route edges. Do not run seed or migration scripts as part of deployment.
