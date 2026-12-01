# Staff console implementation audit

## Existing repository

- Catalyst root configuration is already present. `catalyst.json` targets the existing `backend` function and `frontend` Slate app. The backend is Advanced I/O on Node 24. The project root and Catalyst setup will remain unchanged.
- The frontend is React 18, TypeScript strict mode, Vite 5, React Router, TanStack Query, Zod, date-fns, and lucide-react. `frontend/src/App.tsx` contains the parent shell and routes under `/app`; `features/Pages.tsx` contains parent-facing pages. There are no `/admin` routes, role guards, or staff screens.
- Shared visual foundations exist in `src/design/tokens.css`, `accessibility.css`, and `src/App.css`. Parent UI patterns include `StatusBadge`, page heading, skeleton/error/empty states, and card/table styles. There is not yet a shared exported DataTable/Toast/Drawer component system.
- `src/lib/api.ts` has a Zod-validated dashboard response and a development mock fallback. It is not yet a generic role-aware API client; `src/mocks/seed.ts` contains parent demo data. No server-side pagination contract or staff mock adapter exists.
- `functions/backend/index.js` is an Express Advanced I/O handler with a health endpoint and an in-memory parent dashboard response guarded by `DEMO_MODE`. It initializes the Catalyst SDK but has no verified identity middleware, role resolution, trip scope checks, parent link checks, route modules, rate limiting, audit writer, or real Data Store access.
- The root README contains a proposed Data Store schema table, but the schema has not been created by code. No `functions/backend/src/auth/permissions.js`, auth middleware, staff profile model, or seed script exists.
- Existing tests cover formatters, journey logic, and a few parent components using Vitest. No admin, permission, server, or Playwright tests exist.

## Reuse

- Keep the parent routes and shell behavior under `/app` intact.
- Reuse `tokens.css`, shared spacing/type/color tokens, and existing parent StatusBadge/card/table patterns for a denser staff console; add shared staff table and detail panel primitives instead of creating another design system.
- Extend the existing Zod/TanStack Query API conventions, and add mock staff data behind the same typed API boundary for a local demo.
- Keep the Catalyst `backend` Advanced I/O function and add server modules beneath `functions/backend/src/`.

## Planned additions

- A single resource/action/role permission matrix, frontend mirror plus parity test, server authentication and role guards, trip assignment scoping, parent-child scoping, sensitive reveal auditing, append-only audit event interface, and rate-limited write boundaries.
- Staff `AdminShell`, role-based route handling, Super Admin command center, trips, roster, payments, documents, visa, live trip, and audit-log views based on the supplied product requirements.
- Typed mock staff data and Data Store setup/schema notes where live Catalyst configuration is not available.

## Scope limitation in supplied brief

The pasted request ends at the heading `3.7 Live` and contains no content after that heading. This audit treats the detailed requirements through Visa (3.6) as the supplied scope and assumes a basic live updates screen from the earlier parent portal brief; it does not invent unprovided requirements for later sections.

## Security and integration boundary

No Catalyst Authentication app configuration, live user identities, Data Store tables, Razorpay credentials, or mail/file service configuration are available in the repository. Demo UI roles are not authorization. Production data must remain unavailable until identity is verified from Catalyst's trusted request context and staff roles/trip assignments are loaded server-side. Never trust a frontend role header or query parameter.
