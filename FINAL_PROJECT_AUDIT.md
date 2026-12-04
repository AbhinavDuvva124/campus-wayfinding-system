# Final Project Audit

Audit continued and completed: 2026-12-03

## Follow-up Stabilization: 2026-12-04

- Found a high-severity advisory affecting the locked Mongoose 9.12.1 release. Updated the lockfile to Mongoose 9.13.2 and its compatible MongoDB driver dependencies; the package manifest and application features are unchanged.
- `npm audit` now reports zero vulnerabilities. `npm run lint`, `npm run build`, and `npm run verify:flows` pass with the updated lockfile.
- The first database and flow checks failed with `EACCES` when the restricted execution environment attempted Atlas TCP connections. Retrying with network-enabled execution connected and pinged the existing `campus_wayfinding` database, and the full API flow check passed. This was an execution sandbox restriction, not an application or Atlas authentication defect.
- No application files or features were removed. The only project change in this follow-up is `package-lock.json`; temporary flow fixtures were cleaned up by the verification script.

## Project Audit Summary

- Project directory: `CampusWayfinding/Campus-Wayfinding-System`
- Source files: 58 under `src/`; 10 API route files inventoried. ESLint and the production build covered the source tree.
- Issues fixed: 6 reproducible application/configuration defects. The API flow suite was expanded to cover previously untested edge cases.
- Remaining limitations: physical camera/location hardware and an actual printer were not used; npm currently warns that ESLint 9 is unsupported, while the installed Next lint plugins still declare support only through ESLint 9. One hydration warning appeared once during an earlier rapid browser sweep and did not reproduce in the final repeated 63-visit scan.
- Files added by this audit: `FINAL_PROJECT_AUDIT.md`.
- Files removed: none. Temporary browser screenshots were removed after visual inspection.
- Dependency changes: none in the final package manifest or lockfile. An ESLint 10 compatibility trial was reverted after clean install exposed peer conflicts with Next's current ESLint plugins.
- `.env.local` remains ignored by Git. I removed only its leading UTF-8 BOM; no environment values were changed or printed. The Atlas host shown in `DATABASE_SETUP.md` was replaced by a placeholder; no credentials were present there.
- Pre-existing workspace changes were preserved. At audit start these included `package.json`, `scripts/check-db.mjs`, `src/app/privacy/page.js`, `src/components/RouteMiniMap.jsx`, `src/components/campus-map/CampusMap.jsx`, `src/components/pages/MapPicker.jsx`, `src/components/pages/PathMapEditor.jsx`, `src/lib/route.js`, and untracked `src/lib/map-style.js`.

## Error Resolution Report

| # | Finding and root cause | Fix | Verification |
|---|---|---|---|
| 1 | Unknown `mode` values on `/api/locations` skipped both visibility filters. Before the fix, `mode=unexpected` returned three unverified records. | Validate mode as `demo`, `verified`, or `all`; reject unknown values with HTTP 400. | Reproduced the disclosure using counts only; after the fix returned 400 and no data. Added a regression assertion to `scripts/verify-flows.mjs`; it passed. |
| 2 | `.env.local` had a UTF-8 BOM before the first `JWT_SECRET` key. Next.js read it, but Node `--env-file` scripts skipped the first variable. This caused the test runner to derive the wrong rate-limit cleanup key. | Removed only the BOM bytes. | Node env-file check now reports the secret configured without displaying its value. Database check and repeatable rate-limit flow pass; temporary bucket cleanup works. |
| 3 | `RouteMiniMap` did not use the local MapLibre worker URL, unlike the Campus Map and map editors. This produced “Worker failed to load” in route results. | Configure the bundled `/maplibre/maplibre-gl-worker.mjs` before creating the route map. | Playwright rendered the route-map canvas; no worker error, failed request, or browser error remained. |
| 4 | LPU logo CSS changed its rendered width while rounding its height to the intrinsic attribute, triggering Next Image's aspect-ratio warning. | Keep the header logo at intrinsic width with a max-width constraint; preserve automatic height. | Final browser viewport scan showed no logo dimension warning. Visual desktop/mobile screenshots were inspected and removed. |
| 5 | Turbopack detected the parent workspace lockfile outside the application Git root. | Set `turbopack.root` to the project working directory. | Final dev/build startup no longer reports the outside-lockfile warning. |
| 6 | Bootstrap applies smooth scrolling to `<html>`, and Next.js warned that route transitions lacked the matching marker. | Add `data-scroll-behavior="smooth"` to the root `<html>`. | Final repeated browser scan found no scroll-behavior warning. |

A React hydration mismatch appeared once during an earlier rapid browser run. It did not reproduce in a subsequent repeated sequence or the final 63-page/viewport console scan (`hydration: []`, `other: []`), so I did not suppress it or make a speculative code change.

## Module Verification

- **Campus Map Service:** Playwright loaded the map canvas and 51 sample/destination markers at 390px; no app request failed. Search/select for Block 34, verified-only empty state, and full-screen enter/exit passed. Horizontal overflow was absent at all requested widths.
- **Route Planning Service:** API tests passed Gate 1 → Block 34, Gate 1 → Block 38, Block 1 → Block 38, Block 34 → Block 1, same point (zero distance), missing start/destination, disconnected nodes, and verified mode with no verified paths. UI route, reverse, and reset controls passed.
- **Visitor Assistance Service:** QR lookup and invalid-code response passed. Browser manual QR entry passed. Camera-unavailable and permission-denied fallback messages passed with local browser mocks; no camera permission was granted. Help form submission succeeded and its uniquely marked request was deleted.
- **QR management:** Admin UI generated a Block 34 QR, downloaded `demo-block-34-qr.png`, and opened the print popup with the matching QR image. No physical printer was invoked.
- **Admin Dashboard:** Login, role and expiry rejection, protected routes, location create/edit/archive/restore, edge create/edit/archive/restore, and visitor request response/resolution passed. Test fixtures were cleaned up and baseline location/edge counts matched.
- **Authentication:** Valid login succeeded; missing auth, wrong role, and expired token were rejected with 401. Credentials and token values were not logged.
- **Database:** Atlas DNS resolved three hosts; connection and ping to `campus_wayfinding` succeeded. The flow suite confirmed 38 sample blocks, 4 gates, 3 sample rooms, and at least 76 active sample edges.

## Final Command Results

| Command | Result |
|---|---|
| `npm install` | Passed earlier with existing lockfile. |
| `npm ci` | Passed from the final original lockfile: 444 packages installed, 0 vulnerabilities. npm emitted its ESLint 9 deprecation notice (see remaining limitations). |
| `npm run lint` | Passed with no lint diagnostics. |
| `npm run build` | Passed; all discovered app and API routes compiled. |
| `npm run db:check` | Passed: DNS, connection, and ping. |
| `npm run verify:flows` | Passed, including invalid mode, routing edge cases, auth, location/edge CRUD, visitor statuses, rate limiting, and cleanup. |
| `npm audit` | Passed: 0 vulnerabilities. |
| `npm run dev` | Passed; ready at `http://localhost:3000`. The dev server is currently running. |
| `npm run start -- -p 3001` | Passed; production server started separately and was stopped after verification. |

The installed `eslint-config-next@16.4.6` accepts ESLint 9+, but its React, import, and accessibility plugins still cap declared peer support at ESLint 9. ESLint 10 was tested and then reverted because a clean install produced peer-conflict warnings. The current npm deprecation notice is documented rather than hidden.

## Browser Verification

- Browser host/CUA was unavailable; Playwright Chromium was used as the requested local fallback and was not added to project dependencies.
- All 9 pages were checked at widths 1920, 1440, 1280, 1024, 768, 390, and 360px (63 page/viewport visits): zero horizontal overflow, page errors, failed requests, or HTTP errors.
- Interactions verified: mobile menu, Campus Map search/filter/fullscreen, route/reverse/reset, manual QR lookup, help request submission/cleanup, admin login, QR generation/download/print-popup.
- Final repeated page/viewport console scan found no hydration or application errors. Headless Chromium emitted OpenGL readback warnings while rendering MapLibre; tile and worker requests succeeded.
- Physical camera capture, real geolocation permission, and physical printing remain manual hardware checks.

## Final Status

- Development URL: `http://localhost:3000` (currently running).
- Database: connected successfully to the existing `campus_wayfinding` database; no cluster was recreated and no campus data was reset.
- Production build and startup: verified. The production server was stopped after checks.
- Remaining external/manual checks: real camera device, real geolocation permission, and physical printer; npm's ESLint 9 deprecation notice remains until the Next ESLint plugin peer ranges support a newer major version.
- Run locally from the project directory with `npm run dev` and open `http://localhost:3000`.
