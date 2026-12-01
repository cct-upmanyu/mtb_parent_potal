# MyTravelBox Parent Portal

Responsive parent portal for school trips, built inside the existing Zoho Catalyst project. The current frontend is React 18, TypeScript (strict), Vite 5, React Router, TanStack Query, Zod and a mock-first data adapter. It retains the Catalyst root layout: `frontend/` Slate app and `functions/backend/` Node 24 Advanced I/O function.

## Run locally

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev -- --port $env:ZC_SLATE_PORT
```

Or run `catalyst serve` from the project root. Slate's development server uses the port Catalyst assigns. Browser API requests use `/server/backend/api/...`; the Vite proxy targets `VITE_BACKEND_URL` (default `http://localhost:3000`) and strips the `/server/backend` prefix. Set `VITE_BACKEND_URL` to your local Catalyst function URL if it differs.

When using `catalyst serve`, open the CLI's **frontend URL** (usually `http://localhost:3001/login`). The portal login is app-managed and does not redirect to Catalyst Hosted Authentication.

The backend target uses Node 24. If `catalyst serve` reports that Node 24 is missing, install a side-by-side Node 24 binary (the project frontend can continue using your current Node version), then configure Catalyst with `catalyst config:set node24.bin=C:\\tools\\node24\\node.exe`. Verify with `catalyst config:get node24.bin` and rerun plain `catalyst serve` from the project root. The only named function target in this project's `catalyst.json` is `backend`; do not add `client` to `--only` filters.

`VITE_USE_MOCK=true` loads the in-memory demo adapter and keeps the frontend usable without Catalyst services. Parent dashboard, linked-student, payment, document, and trip reads use the Data Store-backed APIs when mock mode is off. The typed API client validates responses with Zod. Production does not silently replace API errors with demo records.

## Parent and Guide authentication

The `/login` page is a custom email/password form. Catalyst Authentication and Catalyst User Management are not used by portal sign-in; Catalyst is used for Data Store access and CORS. Passwords are stored only as salted PBKDF2 hashes in the new `Portal_Credentials` table. App sessions are signed with `MTB_AUTH_JWT_SECRET` and sent in the `X-Portal-Session` header. Create the table and configure the required server secrets before deploying custom auth; see [auth setup and manual testing](docs/auth-testing.md).

The deployed Slate host does not proxy `/server/backend` to the project's Advanced I/O function: the SPA returns `index.html` for that path. Set `VITE_CATALYST_FUNCTION_URL` to `https://mtb-connect-60090948904.development.catalystserverless.in/server/backend` for the Development build. Browser API calls carry only the app session in `X-Portal-Session` (no Catalyst auth token or cookies). Backend CORS uses the exact-origin `ALLOWED_ORIGINS` allow-list in `functions/backend/catalyst-config.json`.

Create the first Super Admin using the one-time `/auth/bootstrap-admin` endpoint with `MTB_AUTH_BOOTSTRAP_SECRET`, then set a password using the returned single-use token. The endpoint refuses to run after any Super Admin exists. New Parent and Guide accounts are created by a Super Admin as Pending and receive one-time setup tokens; email delivery remains disabled until a provider adapter and its secrets are configured. Link existing parent profiles by setting `parents.user_id` to the corresponding `Portal_Credentials.ROWID`. Never store passwords in plaintext.

Portal account APIs are backend-only at `/server/backend/auth/login`, `/server/backend/auth/set-password`, `/server/backend/auth/forgot-password`, `/server/backend/auth/bootstrap-admin`, `/server/backend/create-user`, `/server/backend/check-role`, `/server/backend/user-profile`, and `/server/backend/users/:id/status`. See [auth setup and manual testing](docs/auth-testing.md), [auth changes](docs/auth-changes.md), and [Postman collection](docs/MTB-Auth.postman_collection.json).

## Useful commands

```powershell
npm run build       # emits frontend/dist for Slate
npm run typecheck   # strict TypeScript check
npm test            # Vitest unit and component tests
npm run lint
```

Run `catalyst deploy --only slate:frontend` from the project root to deploy the existing frontend Slate app; this does not initialize a new Catalyst project. After deployment, open its **Slate Access URL** from the deployment overview, then append `/login`, `/app`, or `/guide`. This app is configured as Slate, so the project API domain ending in `development.catalystserverless.in` is not the frontend's Slate Access URL. Parent and Guide users are redirected to `/app` and `/guide` after `/check-role` succeeds.

## Routes

- `/login`
- `/app/student/:studentId` (dashboard)
- `/app/student/:studentId/payments`
- `/app/student/:studentId/documents`
- `/app/student/:studentId/trip`
- `/app/gallery`, `/app/notifications`, `/app/profile`, `/app/help`
- `/app/design-system` (development only)
- `/admin` (staff command centre; role-aware staff routes live under `/admin/...`)
- `/guide/login`, `/guide`, `/guide/trips/:tripId` (mobile guide field portal)

The admin console supports a local role preview when `VITE_USE_MOCK=true`. These roles only change the mock UI; the server resolves the signed-in Catalyst identity and profile independently. The roster, payment ledger, document review queue, and empty visa queue have Data Store-backed read APIs. Document review and payment reconciliation APIs are audited and fail closed until `audit_log` exists. Other operational screens remain mock or fail-closed where their backing tables and services are unavailable. See [admin Data Store setup](docs/admin-data-store.md) and [the supplied schema inventory](docs/data-store-schema.md).

The Guide Portal's local flow uses date-relative seed trips, the offline queue, and the parent mock integration when `VITE_USE_MOCK=true`. Start it from `frontend/` with `npm run dev`; use `/guide` for the trip list and `/guide/gallery` for the gallery. The Japan seed trip is open for guide updates, Singapore opens six days from today, and an older trip appears under Past trips. Run frontend checks with `npm run typecheck` and `npm test`; backend route checks run with `npm test` from `functions/backend/`.

Create a distinct `Guide` role in Catalyst Authentication and assign guides to trips in the ERP with `role_on_trip='guide'`. For backend ERP reads set `GUIDE_USE_MOCK=false`, `ERP_API_BASE_URL` and `ERP_API_TOKEN`; reverse geocoding uses server-only `GEOCODING_API_BASE_URL` and `GEOCODING_API_KEY`. Guide writes open 24 hours before departure and close 48 hours after return, using Asia/Kolkata trip calendar dates. The backend defaults can be configured with `GUIDE_POSTING_PRE_DEPARTURE_HOURS` and `GUIDE_POSTING_POST_RETURN_HOURS`. Configure `GUIDE_PHOTOS_NEED_APPROVAL=true` to hold media pending approval. The app shell is installable from a supported mobile browser's Install/Add to Home Screen menu. Deploy with `catalyst deploy` from the project root.

Production guide OTP login, durable notification delivery, Stratus/File Store photo uploads, server thumbnail/EXIF processing, and the photo approval worker need Catalyst/ERP service configuration. The current guide photo API fails closed when private storage is unavailable; local mock photos are stored in IndexedDB for preview only.

Add a page in `frontend/src/features/Pages.tsx`, register its route in `frontend/src/App.tsx`, then add its nav or contextual link. Put shared UI styles in `frontend/src/App.css`, tokens in `frontend/src/design/tokens.css`, date formatting in `frontend/src/lib/format.ts`, and journey rules in `frontend/src/lib/journey.ts`.

## Architecture

### Starting the local Catalyst app

The `backend` Advanced I/O function requires Node.js 24. If `catalyst serve` reports that the required Node.js v24 is missing, install a side-by-side Node 24 build and configure Catalyst to use its `node.exe` (this does not require replacing the system Node version):

```powershell
catalyst config:set node24.bin=C:\tools\node24\node.exe
catalyst config:get node24.bin
cd D:\MTB
catalyst serve
```

Run `catalyst serve` from the project root to start the configured backend and Slate frontend together. This project's `catalyst.json` has a `backend` target, not a `client` target, so do not pass `--only functions:backend,client`. Open the frontend URL printed by Catalyst; Vite's internal port is not the public Catalyst URL.

- `frontend/src/App.tsx`: routes, responsive shell, dashboard and shared domain components.
- `frontend/src/features/Pages.tsx`: payments, documents, trip, gallery, notifications, profile, help and design system.
- `frontend/src/lib/api.ts`: typed API boundary and Zod response validation.
- `frontend/src/mocks/seed.ts`: demo children, trip, payments, documents, gallery and notifications.
- `frontend/src/lib/format.ts` and `journey.ts`: pure date, currency, pluralization, journey, next-action and passport validity logic.
- `frontend/src/design/tokens.css`: self-hosted Fontsource fonts, color/shape/elevation tokens, focus and reduced-motion rules.
- `frontend/src/admin/`: staff console, dense table/workspace styling, typed Zod adapters and local mock datasets.
- `frontend/src/guide/`: mobile guide screens, mock trip/geocoding adapters, local gallery/update bridge, and IndexedDB outbox.
- `functions/backend/src/auth/permissions.js`: authoritative server role/resource permission matrix. Its frontend mirror is checked by Vitest.
- `functions/backend/src/auth/middleware.js`: Catalyst identity/profile resolution and role, trip-scope and parent-link guards.
- `functions/backend/src/audit/`: append-only audit writer used by the audit export and sensitive contact reveal routes.

The parent dashboard and linked parent pages now read the supplied Catalyst Data Store tables and retain parent-to-student link authorization. Payment checkout, private document upload/preview, visa applications, live updates, itinerary, and notifications remain unconnected where their backing services or tables are unavailable. Staff writes that require the missing audit log fail closed.

See [the redesign audit](docs/redesign-audit.md) and [design token contrast notes](frontend/src/design/README.md).
See [the admin implementation audit](docs/admin-audit.md) for current scope and [admin Data Store setup](docs/admin-data-store.md) for required Catalyst tables and role configuration.
