# Guide Portal audit and implementation plan

## Existing pieces to reuse

- The Catalyst project already has the expected root layout: React/Vite Slate frontend and Node Advanced I/O Express function. No Catalyst reinitialization or root restructuring is needed.
- The frontend's visual system is in `frontend/src/design/tokens.css`, `accessibility.css`, and `App.css`. The parent shell, `StatusBadge`, page headings, cards, skeletons, dialogs and empty/error states are in `App.tsx`, `features/Pages.tsx`, and the existing styles. Parent gallery and notifications are in `features/Pages.tsx`; the dashboard receives `liveUpdate` through `lib/api.ts` and `mocks/seed.ts`.
- `frontend/src/lib/api.ts` validates responses with Zod and falls back to seeded demo data when mock mode is enabled. The guide portal should use a separate typed guide adapter that follows this pattern and keeps the ERP shape out of page components.
- The backend has Catalyst request initialization, Catalyst identity/profile resolution, permission guards, parent-link checks, rate limiting, and an append-only `audit_log` writer. `permissions.js` is the authoritative staff policy matrix; a guide should be added there without granting existing admin access.
- `docs/admin-data-store.md` specifies `audit_log`, but the repo does not define or seed `live_updates`, `gallery_media`, `trip_staff_assignments`, or guide assignment columns. There is no ERP adapter, Stratus/File Store integration, notification outbox, browser offline queue, or PWA setup.

## Additions

1. Add Guide as a distinct server role, trip assignment and active-trip-window middleware, an ERP `TripSource` interface (mock + environment-configured stub), guide API routes with Zod validation, audit events, idempotency, and authorization tests.
2. Add a mobile-first `/guide/*` shell, trip picker, Today/history/photos/help routes, accessible update composer, and a typed mock-backed guide API. Keep guide-facing data limited to trip itinerary, emergency contacts and first-name/class roster tags.
3. Connect mock-published updates to the parent's live card/feed/notifications and mock photos to the existing Gallery, preserving photo-specific place labels and omitting exact coordinates from parent payloads.
4. Add a retryable IndexedDB queue and app-shell PWA support. Production ERP, Catalyst OTP, private object storage, EXIF processing, push/email delivery, and approval operations remain service-adapter boundaries until credentials/endpoints and Catalyst configuration exist.

## Constraints and blockers

- No ERP URLs, credentials, data contract, or sync mechanism are present. The ERP adapter will be an explicit stub and the included mock adapter is the functional local data source.
- Catalyst OTP setup and the `Guide` role need to be configured in the Catalyst console. Existing server identity resolution only maps `staff_profiles`; Guide profiles and trip assignments need compatible rows.
- Catalyst Stratus/File Store buckets, signed upload configuration, image processing, and notification provider/outbox are not configured. Local mock mode can demonstrate the guide workflow; production upload and sends must fail closed until those services are set up.
- The supplied specification ends at the stated guide requirements; implementation will not add ERP/admin product areas beyond the requested guide tools.

## Working sequence

Implement schema/setup documentation and API boundaries first; then role/scope behavior and tests; then UI and parent mock integration; then offline queue/PWA and final checks. Do not present mock writes as persisted production records.
