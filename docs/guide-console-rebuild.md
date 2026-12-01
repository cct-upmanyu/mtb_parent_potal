# Guide Console rebuild audit

The separate `mtb-guide-console.html` prototype mentioned in the brief is not present in the workspace or attachment. This rebuild follows the supplied written specification and the Guide references already shared in the conversation.

## What exists

- `frontend/src/guide/GuideApp.tsx` owns the guide shell, trip selection, update composer, photo processing, offline queue sync, update history, and gallery in one component. It already calls the `/server/backend/api/guide/*` boundary and uses the local mock adapters for end-to-end demos.
- `frontend/src/lib/tripPhase.ts` provides IST calendar date phases and posting-window reasons. The Parent Portal imports the same client rule; `functions/backend/src/guide/trip-phase.js` mirrors it for API enforcement.
- `functions/backend/src/guide/routes.js` has role-protected assigned-trip, roster, updates, reverse-geocode, and photo list/init routes. Updates validate input, use idempotency keys, rate-limit location check-ins, and write audit events. Private photo init deliberately returns 503 until private storage is configured.
- Parent Dashboard, Trip feed, Notifications, and Gallery read the mock guide update/photo stores. This is same-browser mock wiring, not durable cross-account delivery.
- `docs/admin-data-store.md` documents the ERP assignment adapter and the missing private media and notification-worker integrations.

## Dead action root cause

The guide route is registered as `/guide/*`, so React Router's `useParams()` does not contain a named `tripId`. The old Guide component relied on that missing param and rendered the trip list for `/guide/trips/:id` too. The card buttons did navigate and append an action query, but no trip screen mounted to consume it. Once trip-ID parsing was corrected, action handling also had to wait for trip details before mounting/focusing its sheet. Separately, the backend correctly rejects writes outside the 24-hour pre-departure / 48-hour post-return window; previously the UI hid that reason. A third production-only limitation is that photo initialization intentionally fails closed without a private storage adapter.

## Reuse and replacement

- Reuse: Guide role/auth guards, ERP-owned read-only TripSource, assigned trip/detail/roster APIs, update validation/audit/idempotency, geocoding boundary, indexedDB update/photo queue, IST trip-phase functions, and the mock parent integration.
- Replace: the previous overloaded console/gallery tabs and inline, low-visibility composer/uploader navigation with the reference's Today / Updates / Photos shell, compact trip switcher, two-column Today view, explicit phase hero, responsive bottom tabs, update/photo timelines, and clearly visible sheets/dialogs.
- Preserve: no guide trip creation, finance, documents, visa, admin, or private student records. Only first-name/class roster fields may be used for optional mock photo tags; private media delivery remains disabled until the server adapter is configured.

## Remaining service boundaries

Private Stratus/File Store upload/complete/signing and parent authorization, durable notification delivery/polling, real ERP-linked parent records, and real browser identity are not configured. Mock mode proves the guide-to-parent view in one browser profile only.
