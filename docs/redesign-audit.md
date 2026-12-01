# Parent Portal redesign audit

## Existing project

- Catalyst project root is `D:\MTB`; `catalyst.json` already targets the `backend` function and the `frontend` Slate app. No root restructuring or `catalyst init` is needed.
- `frontend/` is a JavaScript React 18 + Vite 5.4.21 app. `package.json` currently has React/React DOM, `@vitejs/plugin-react`, and ESLint dependencies. The Vite plugin was changed from SWC during the preceding dependency conflict fix. Slate outputs to Vite's default `dist` directory.
- `frontend/src/` has only `App.jsx`, `App.css`, `index.css`, `main.jsx`, and the starter React SVG. The existing app is a single component with dashboard styling and placeholder page panels. There is no TypeScript config, router, Tailwind, API client, query library, form library, schema validation, unit test setup, or Playwright setup.
- The frontend makes one direct `fetch` to `/server/backend/api/students/:id/dashboard`; there is no centralized API layer, mock adapter, or response validation. The current UI also has fixed dates/status copy and an external Unsplash background image.
- `functions/backend/` is configured as an Advanced I/O function on Node 24. It now uses Express and `zcatalyst-sdk-node`; it exposes a health endpoint and a demo dashboard response. The student response is in-memory and explicitly gated by `DEMO_MODE=true`; there is no Data Store lookup, auth/parent-link authorization, or live feature API yet.
- `frontend/vite.config.js` currently sets its port from `ZC_SLATE_PORT` with a 3001 fallback, but has no backend proxy configured.

## Reuse and rebuild

- Preserve the Catalyst root/configuration and the current React/Vite/Slate setup.
- Reuse the existing dashboard's child and trip labels as seed copy where they match the brief, while replacing the monolithic component/styles with page shell, route modules, design tokens, formatters, journey logic, and shared UI pieces.
- Retain the existing dashboard endpoint shape as the starting point, but route browser requests through a typed API client with validated mock fallback.
- Rebuild the single-component page placeholders into the shared portal shell and route-level pages. Keep JS-to-TypeScript migration incremental; current modules are JS and no TS config exists.

## Client reference archive

- The user supplied `C:\Users\DELL\Downloads\MTB Parent Portal.zip`. It contains eight Chrome `view-source` captures for Documents, Gallery, Help, Notifications, Payments, Profile, Student, and Trip. These are useful as reference for the existing client site's route names, shared navigation, data labels, and page copy; they are not a runnable source project and most page bodies are client-rendered.
- The captures confirm the shared MTB/Parent Portal navigation and footer, Gallery's Japan/Singapore trip filters and captions, the Help contact/report issue structure, Notifications' caught-up state, and Profile's parent/children details. The captured Gallery also labels Kyoto photos as Tokyo, matching the brief's reported location bug.
- No dashboard screenshot file was included in the project or supplied alongside the archive. Use the redesign brief and client captures as the available design/content references.

## Assumptions and blockers

- Implement a polished, responsive mock-first frontend without requiring live Catalyst credentials or real payment/file service credentials.
- `VITE_USE_MOCK=true` should allow the app to render all routes without the backend; real Catalyst services remain a later integration boundary.
- Keep the current project layout and Node 24 Advanced I/O function. Avoid claiming production security/integrations until real authorization and service implementations exist.
