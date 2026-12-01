# Guide Console upgrade audit

## Current state

- The existing app is React + Vite under `frontend/`, with `/guide/*` routed to `src/guide/GuideApp.tsx`. The API client validates guide trips and roster names with Zod. Guide trip assignments are fetched through the existing `TripSource` adapter.
- The backend mounts `/api/guide/*` behind Catalyst authentication, the `Guide` role, and `requireGuideTripScope`. Trip mutations have assignment checks, a 24-hour pre-departure / 48-hour post-return window, idempotency keys, edit/delete windows, and audit events.
- Updates can be read, posted, edited, and deleted in the backend. The local mock mirrors posts into browser storage. Parent dashboard mock data reads a recent guide update; the trip feed currently reads a hard-coded Japan trip ID.
- The parent Gallery reads published guide photos from local IndexedDB and filters tags, but currently keeps demo gallery entries and does not obtain private media from the backend. Guide photo initialization and media routes return 503 because private storage is not configured.
- The current Guide screen has desktop-first console styles, a thin online label, no robust trip summary/empty/error states, and the Gallery navigation does not provide an add/upload flow at the root. The uploader stores local preview data; it is not a resumable production upload pipeline.
- `docs/admin-data-store.md` documents `live_updates`, `gallery_media`, ERP assignments, and a recommended notification outbox. It explicitly says the real notification worker and private media adapter are not configured.
- The service worker and manifest exist, but installability, shell/data caching, offline replay, and mobile accessibility still need verification.

## Gaps and risks

1. Parent update wiring is incomplete outside mock mode: dashboard fallback reads local storage, the Trip feed is hard-coded to Japan, and notifications need a durable parent-facing query path.
2. Photo upload is not production-capable: there is no signed upload, completion validation, private object storage, signed parent URL, or authorized parent media endpoint.
3. The guide API is missing a usable photo lifecycle beyond a fail-closed init endpoint; video/HEIC conversion, upload progress/retry/cancel, deletion windows, and parent authorization are absent.
4. The update composer does not yet provide the complete 3-tap type/location/note/photo/preview flow. Coordinates must stay internal and existing safe parent response projections must be preserved.
5. Trip list/history/help screens lack the required identity, sync, status, sort, recent-update, and real empty/error states. Trip data remains read-only and ERP-owned.
6. Production ERP, Catalyst identity, notification worker, geocoding credentials, and Stratus/File Store settings are environment integrations, not available in this workspace.

## Planned changes

1. Keep `/guide/*`, Guide role checks, trip scope, and the existing `TripSource`. Complete the audit before changing behavior.
2. Rework the Guide shell and trip list for mobile, using the existing orange/navy tokens and Plus Jakarta Sans / Inter. Add a compact header, sync state, usable trip cards, safe empty/loading/error states, and mobile tabs.
3. Build the trip Today view from assigned trip data: parent-visible current update, read-only itinerary, emergency contacts, recent posts, and two primary actions.
4. Complete update composition with type chips, location lookup/manual fallback, internal-only coordinates, preview, idempotent publish, bounded undo/edit, and sync queue states. Keep parent update cards/feed/notifications consistent.
5. Implement a private-media upload adapter boundary and complete the client photo workflow (multi-select, processing, tags, queue/retry, gallery). Do not represent local-only files as shared in production.
6. Verify parent gallery grouping/place/tag authorization, PWA offline shell behavior, accessibility, and focused tests. Update README setup notes and state any external configuration needed.

## Blockers / external setup

- No private Stratus/File Store bucket, signed URL service, or credentials are configured. Production photo sharing must remain fail-closed until that adapter and parent authorization are supplied.
- No notification delivery worker/provider or durable outbox is configured. In-app parent updates can be implemented; external notifications need the service integration.
- Real ERP assignments and roster fields require `ERP_API_BASE_URL` / `ERP_API_TOKEN` and a compatible ERP response. Do not substitute client-provided trip assignments.
- Real reverse geocoding needs the configured geocoder endpoint/key. Manual place entry and a mock provider can work without it.
- Catalyst Authentication roles and profile/assignment rows must exist in the deployed Catalyst environment. Deployment is not part of this code change.
