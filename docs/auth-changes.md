# Authentication implementation change log

This ledger is maintained before edits so each implementation change is easy to review or revert. No Git is used.

## Changes

- `frontend/.env.production` - point the deployed Slate bundle at the Development Advanced I/O function URL and disable mock mode.
- `frontend/src/auth/catalyst.ts` - obtain a short-lived Catalyst Functions token and use the configured function URL for portal auth requests.
- `frontend/src/lib/api.ts` - route Parent dashboard requests through authenticated Catalyst function calls.
- `frontend/src/admin/api.ts` - route staff API requests through authenticated Catalyst function calls.
- `frontend/src/admin/AdminApp.tsx` - route audit export through authenticated Catalyst function calls.
- `frontend/src/guide/api.ts` - route Guide data reads through authenticated Catalyst function calls.
- `frontend/src/guide/geocoding.ts` - route reverse-geocode requests through authenticated Catalyst function calls.
- `frontend/src/guide/GuideApp.tsx` - route Guide update and photo-init requests through authenticated Catalyst function calls.
- `frontend/.env.example` - document the optional function URL override while leaving local Catalyst proxy routing as the default.
- `docs/auth-testing.md` - document Catalyst function-token, function URL, CORS and domain-whitelist requirements.
- `README.md` - document the frontend-to-backend deployment configuration.
- `functions/backend/index.js` - replace the prior single-origin CORS check with the exact-origin `ALLOWED_ORIGINS` middleware and permit Guide DELETE preflights.
- `docs/auth-debug.md` - record pre-fix code inspection, live OPTIONS/GET headers, route deployment evidence, service-worker behavior, and authentication configuration findings before making this fix.
- `functions/backend/src/middleware/cors.js` - centralize an exact-origin CORS allow-list read from `ALLOWED_ORIGINS`, with Authorization and Guide DELETE preflight support.
- `functions/backend/index.js` - replace the stale hard-coded/`FRONTEND_ORIGIN` CORS check with the shared allow-list middleware.
- `functions/backend/test/cors.test.js` - verify exact-origin preflight behavior, allowed Authorization headers, DELETE support, and rejection of unlisted origins without wildcard CORS.
- `functions/backend/catalyst-config.json` - configure the exact deployed Slate and observed local development origins in `ALLOWED_ORIGINS` for the Development backend.
- `.env.example` - document the backend CORS allow-list variable and current exact origins.
- `frontend/src/auth/catalyst.ts` - map 401, Pending, Inactive, missing-profile, role-mismatch, and network/CORS failures to friendly messages.
- `frontend/src/auth/AuthContext.tsx` - keep raw technical failures in the browser console, expose friendly auth states, and make retry repeat the failed action.
- `frontend/src/auth/ProtectedPortal.tsx` - show distinct Pending and Inactive messages with a retry action.
- `frontend/src/auth/auth-errors.test.ts` - cover the expected friendly messages for auth and network errors.
- `frontend/src/App.tsx` - remove the unused email field, clarify that credentials are entered on Catalyst's hosted sign-in page, and show a friendly error with retry.
- `docs/auth-testing.md` - replace `FRONTEND_ORIGIN` with `ALLOWED_ORIGINS` and document exact Catalyst origin/auth configuration requirements.
- `README.md` - document the exact-origin CORS setting and current frontend-to-function wiring.
- `frontend/dist/index.html` - generated production entry point referencing the updated auth bundle.
- `frontend/dist/assets/index-BJMVESya.js` - generated app bundle with friendly auth errors, retry behavior, and the Hosted sign-in messaging.
- `frontend/dist/assets/AdminApp-B_avOsQh.js` - rebuilt authenticated staff API bundle.
- `frontend/dist/assets/GuideApp-CESMqqRm.js` - rebuilt authenticated Guide API bundle.
- `frontend/dist/assets/guide-data-Dd_VbcFW.js` - rebuilt guide data chunk.
- `frontend/dist/assets/Pages-kYN9bWIv.js` - rebuilt page chunk.
- `frontend/dist/assets/search-EALqR4d8.js` - rebuilt search chunk.
- `frontend/dist/assets/send-BCmkXmkT.js` - rebuilt send chunk.
- `frontend/dist/index.html` - generated production entry point updated to reference the rebuilt auth-enabled frontend bundle.
- `frontend/dist/assets/index-C_ITc9kw.js` - generated production bundle with direct function URL and Catalyst Functions token support.
- `frontend/dist/assets/AdminApp-Bu0PaF_C.js` - rebuilt staff API bundle using authenticated function calls.
- `frontend/dist/assets/GuideApp-Bqy_VkJo.js` - rebuilt Guide API bundle using authenticated function calls.

- `README.md` - document the Slate deployment target, where to find its generated access URL, and the Parent/Guide routes.

- `functions/backend/src/auth/middleware.js` - normalize the Catalyst Console role labels `Parent portal` and `guide portal` to Parent/Guide for identity resolution; existing Portal_Users guards continue to enforce exact role and account status.
- `functions/backend/test/portal-auth.test.js` - cover the two Console role labels and their canonical Parent/Guide mapping.
- `functions/backend/src/auth/portal-routes.js` - accept the existing Console labels when verifying a linked account's Parent/Guide role, without changing its Catalyst role.
- `functions/backend/test/portal-auth.test.js` - verify Parent portal and guide portal accounts link without role mutation.
- `docs/auth-testing.md` - document the supported Console role labels for linking existing accounts.

- `docs/auth-plan.md` — updated the audit with the owner's decisions, backup details, selected SDK flow, enforcement behavior, and bounded file plan.
- `docs/auth-changes.md` — created this hand-maintained list of changed files as requested.
- `frontend/package.json` — add the owner-approved Catalyst browser authentication package.
- `frontend/package-lock.json` — lock the resolved Catalyst browser authentication dependency.
- `functions/backend/src/auth/portal-users.js` — add the shared Catalyst-user-to-Portal_Users lookup.
- `functions/backend/src/auth/portal-routes.js` — add the requested authenticated profile and administrator APIs.
- `functions/backend/test/portal-auth.test.js` — cover Portal_Users account enforcement, legacy compatibility, auth APIs, and route-regression snapshot.
- `functions/backend/src/auth/middleware.js` — make only the Parent/Guide role guard enforce the shared lookup and allow Portal_Users-backed identities to reach that guard.
- `functions/backend/index.js` — mount only the new root-level authentication router.
- `functions/backend/.env.example` — document Portal_Users enforcement, custom Catalyst role IDs, and invite redirect configuration.
- `README.md` — document the default legacy mode and migration path to strict enforcement.
- `frontend/src/auth/catalyst.ts` — centralize calls to Catalyst browser auth and the backend session endpoints.
- `frontend/src/auth/AuthContext.tsx` — bootstrap `/check-role` and `/user-profile`, expose current portal user and logout.
- `frontend/src/auth/ProtectedPortal.tsx` — gate Parent/Guide routes and show pending/inactive support guidance.
- `frontend/src/App.tsx` — wire existing login form, role redirect, Parent logout and route protection without restyling.
- `frontend/src/guide/GuideApp.tsx` — wire the existing Guide menu's logout action.
- `docs/auth-testing.md` — provide endpoint examples and manual browser/Console steps.
- `docs/MTB-Auth.postman_collection.json` — add a Postman collection for the four requested API paths.

Build artifacts refreshed by the required production build:
- `frontend/dist/index.html` - regenerated after auth wiring.
- `frontend/dist/assets/AdminApp-CJr4ng8w.js` - regenerated after auth wiring.
- `frontend/dist/assets/GuideApp-SF50N6-N.js` - regenerated after auth wiring.
- `frontend/dist/assets/Pages-CPCGNorN.js` - regenerated after auth wiring.
- `frontend/dist/assets/guide-data-B2qCFcEz.js` - regenerated after auth wiring.
- `frontend/dist/assets/index-Bz-dXpad.js` - regenerated after auth wiring.
- `frontend/dist/assets/search-BnMGQihe.js` - regenerated after auth wiring.
- `frontend/dist/assets/send-DyS_Aq8R.js` - regenerated after auth wiring.
- `frontend/dist/assets/web-B5tV3HJS.js` - generated Catalyst browser-auth split bundle.

Vite removed the previous content hashes from `frontend/dist/assets/`: `AdminApp-DS8FSkF2.js`, `GuideApp-Bh_rrOC5.js`, `Pages-SZi4anZm.js`, `guide-data-CTbq0NZ_.js`, `index-D_DRNmQF.js`, `search-DgIWKMOe.js`, and `send-Bu8UNJw2.js`. These generated files are available in `D:\\MTB_backup_before_auth` for manual restoration.

## Follow-up changes

- `README.md` - document the Node 24 Catalyst runtime requirement and valid local serve command after the backend was skipped by the CLI.

- `functions/backend/src/auth/portal-routes.js` - add admin-only idempotent `POST /link-user`; Catalyst role changes require `update_catalyst_role: true`.
- `functions/backend/test/portal-auth.test.js` - assert project `user_id` is stored/compared and ZUID is rejected; cover linking, idempotency, role opt-in, and admin authorization.
- `docs/auth-testing.md` - state the User ID/ZUID mapping, document `POST /link-user`, and inventory all direct backend environment reads with required/default information.
- `docs/MTB-Auth.postman_collection.json` - add a request for linking a pre-existing Catalyst user.
- `README.md` - include the new linking endpoint in the API overview.
- `docs/auth-plan.md` - record the identifier mapping and link-user decision.
- `README.md` - distinguish Catalyst's public `catalyst serve` URL from Vite's internal URL for auth SDK setup.
- `docs/auth-testing.md` - document the correct local Catalyst frontend URL and SDK credential endpoint.
- `frontend/src/auth/catalyst.ts` - use Catalyst's relative `/login` redirect for hosted sign-in/sign-out; absolute local redirect URLs were rejected by Catalyst with `PATTERN_NOT_MATCHED`.

The final build after the relative-redirect fix regenerated these hashed assets:
- `frontend/dist/index.html` - points to the latest generated frontend bundles.
- `frontend/dist/assets/AdminApp-BRf7w5ie.js` - regenerated by Vite.
- `frontend/dist/assets/GuideApp-D0Lfa0Qn.js` - regenerated by Vite.
- `frontend/dist/assets/Pages-D9FhjpPE.js` - regenerated by Vite.
- `frontend/dist/assets/guide-data-CP4fk4rI.js` - regenerated by Vite.
- `frontend/dist/assets/index-HaRJnSc2.js` - regenerated with the relative Catalyst login/logout redirects.
- `frontend/dist/assets/search-yeUCUXCZ.js` - regenerated by Vite.
- `frontend/dist/assets/send-B3OQqXwD.js` - regenerated by Vite.
- `frontend/dist/assets/web-B5tV3HJS.js` - Catalyst browser-auth bundle, unchanged from the prior build.

This build replaced the prior generated JavaScript hashes listed above (`AdminApp-CJr4ng8w.js`, `GuideApp-SF50N6-N.js`, `Pages-CPCGNorN.js`, `guide-data-B2qCFcEz.js`, `index-Bz-dXpad.js`, `search-BnMGQihe.js`, and `send-DyS_Aq8R.js`).

## Login-flow diagnostics and backend enforcement update

- `frontend/src/auth/diagnostics.ts` - add timestamped `[MTB-AUTH]` logging, redaction, last-50 history, and subscribers for the visible diagnostics panel.
- `frontend/src/auth/catalyst.ts` - log hosted redirect details and each check-role URL/status/body; gate fetches through the documented generated Functions token; parse Catalyst gateway failure envelopes; report SDK/network errors.
- `frontend/src/auth/AuthContext.tsx` - check `isUserAuthenticated()` before portal API requests, keep signed-out cold loads on `/login`, show status text, catch/log async failures, and log route outcomes.
- `frontend/src/App.tsx` - log login mount/return/click/redirect events; add status and collapsible diagnostics plus the `?debug=1` last-50 copy panel.
- `frontend/src/auth/ProtectedPortal.tsx` - log protected-route redirects by reason.
- `frontend/src/App.css` - style the diagnostics and debug panels.
- `functions/backend/index.js` - log request method/path/origin and credential-header presence booleans before CORS/body parsing.
- `functions/backend/src/middleware/cors.js` - set credentials on exact allowed origins and return a coded rejection for unlisted supplied origins.
- `functions/backend/src/auth/portal-routes.js` - log identity/profile/role resolution, include a `reason` in auth failure JSON, normalize server failures to 500, use the `MTB_*` role configuration, and include mandatory `roles` foreign-key ROWIDs on profile creation/linking.
- `functions/backend/src/auth/middleware.js` - log Parent/Guide Portal_Users guard outcomes and coded guard failures.
- `functions/backend/catalyst-config.json` - include confirmed Development MTB role IDs alongside the exact CORS allow-list.
- `functions/backend/.env.example` - document the accepted MTB-prefixed role/redirect variables.
- `functions/backend/test/portal-auth.test.js` - cover auth failure reasons and reject a Catalyst role-ID/profile mismatch; update fixtures for MTB role variables and role foreign keys.
- `functions/backend/test/cors.test.js` - assert exact-origin credentials headers and coded rejection for an unlisted origin.
- `docs/auth-debug.md` - record the before-change diagnosis, implementation findings, and remaining browser verification boundary.
- `docs/auth-testing.md` - update role environment names, token-based Postman auth, diagnostics instructions, Parent/Guide test steps, and expected logs.
- `docs/MTB-Auth.postman_collection.json` - send the Catalyst Functions token in Authorization rather than a cross-domain cookie.
- `README.md` - document current role variables, role foreign-key writes, and login diagnostics.
- `frontend/dist/index.html` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/manifest.webmanifest` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/mtb-guide.svg` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/sw.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/vite.svg` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/AdminApp-BZB5OJaU.css` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/AdminApp-CW3xFamW.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/guide-data-f_dzlosf.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/GuideApp-a9xjTADq.css` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/GuideApp-CfB6Xc9z.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/index-CGeKvIMj.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/index-DYdfqFvr.css` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-400-normal-C38fXH4l.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-400-normal-CyCys3Eg.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-500-normal-BL9OpVg8.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-500-normal-Cerq10X2.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-600-normal-CiBQ2DWP.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-600-normal-LgqL8muc.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-700-normal-BLAVimhd.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/inter-latin-700-normal-Yt3aPRUw.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/Pages-Bmrf7BhQ.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-600-normal-BR_Ojra4.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-600-normal-DLTa1BUW.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-700-normal-CfpNZvy6.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-700-normal-DqEcQeE5.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-800-normal-BRNHt2w0.woff` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/plus-jakarta-sans-latin-800-normal-CusIZhrK.woff2` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/search-Lfr82i5Y.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/send-Kfpbi6qX.js` - regenerated by the final Vite production build for the login diagnostics release.
- `frontend/dist/assets/web-BTQR9Ufn.js` - regenerated by the final Vite production build for the login diagnostics release.
- `docs/auth-changes.md` - record generated production build outputs and completion of this review ledger.

## Catalyst token probe release

- `frontend/src/auth/diagnostics.ts` - preserve Catalyst `error_code` values in diagnostic output while continuing to redact credential values.
- `frontend/src/auth/catalyst.ts` - add a debug probe that creates one Functions token and sends the requested raw, Zoho-oauthtoken, Bearer, and cookie-only check-role requests plus raw/prefixed API health requests; mask credentials and log/display response snippets.
- `frontend/src/App.tsx` - add the Token probe button and six-result display only inside the `?debug=1` login debug panel.
- `frontend/src/App.css` - style the probe result rows.
- `frontend/dist/index.html` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/manifest.webmanifest` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/mtb-guide.svg` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/sw.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/vite.svg` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/AdminApp-BGDDDDR5.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/AdminApp-BZB5OJaU.css` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/guide-data-CIVeEU8r.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/GuideApp-a9xjTADq.css` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/GuideApp-xjqAnml2.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/index-BmGvROZy.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/index-Cs4er5tp.css` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-400-normal-C38fXH4l.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-400-normal-CyCys3Eg.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-500-normal-BL9OpVg8.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-500-normal-Cerq10X2.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-600-normal-CiBQ2DWP.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-600-normal-LgqL8muc.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-700-normal-BLAVimhd.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/inter-latin-700-normal-Yt3aPRUw.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/Pages-MWXWYb90.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-600-normal-BR_Ojra4.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-600-normal-DLTa1BUW.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-700-normal-CfpNZvy6.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-700-normal-DqEcQeE5.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-800-normal-BRNHt2w0.woff` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/plus-jakarta-sans-latin-800-normal-CusIZhrK.woff2` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/search-CXNWK0C-.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/send-1WLxr1SU.js` - regenerated by the Catalyst token-probe production build.
- `frontend/dist/assets/web-BTQR9Ufn.js` - regenerated by the Catalyst token-probe production build.
- `docs/auth-changes.md` - record the token-probe release files and generated build outputs.
- `MTB-Project.zip` - refresh the requested project archive with the token-probe implementation and latest frontend build; `node_modules` and `.git` remain excluded.
- `functions/backend/src/auth/portal-routes.js` - make last_login best-effort during check-role, format the Data Store timestamp as YYYY-MM-DD HH:mm:ss:SSS, and log the exact update error without failing authentication.
- `frontend/public/sw.js` - bump the Guide shell cache to v2 so deployed clients fetch the current app bundle.

## Probe-selected Authorization and non-fatal login timestamp

- `functions/backend/src/auth/portal-routes.js` - already deployed best-effort `last_login` update using the Data Store datetime format and exact warning details.
- `frontend/src/auth/catalyst.ts` - use the probe-selected `Zoho-oauthtoken ` prefix in `backendFetch`, retaining `credentials: 'omit'`.
- `frontend/public/sw.js` - already bumped the app-shell cache to v2 so clients fetch the updated bundle.
- `README.md` - document the selected Authorization scheme.
- `docs/auth-testing.md` - document the selected scheme for browser and Postman requests.
- `docs/MTB-Auth.postman_collection.json` - add the selected prefix to requests using the raw token variable.
- `docs/auth-debug.md` - record the user-reported probe results and last-login failure/fix.

## Deployment follow-up

- `functions/backend/src/auth/portal-routes.js` - keep `last_login` updates non-fatal, use Catalyst Data Store datetime format, and emit the exact failure message in the MTB auth warning.
- `frontend/src/auth/catalyst.ts` - send `Authorization: Zoho-oauthtoken <token>` and omit browser credentials for backend requests.
- `frontend/public/sw.js` - advance the service worker shell cache to `mtb-guide-shell-v3` to invalidate the prior cached app shell.
- `README.md`, `docs/auth-testing.md`, `docs/auth-debug.md`, `docs/MTB-Auth.postman_collection.json` - document the selected header scheme and probe/fix results.
- `frontend/dist/index.html` and `frontend/dist/assets/*` - regenerate production build; deployed entry assets are `index-CVPCjgcl.js` and `index-Cs4er5tp.css`.
- `MTB-Project.zip` - refresh the requested project archive with the deployed auth changes and build output; excludes `node_modules` and `.git`.

## Fix duplicate Catalyst CORS response headers

- `functions/backend/src/middleware/cors.js` - retain exact-origin rejection and allow-list checks while supporting gateway-managed CORS headers.
- `functions/backend/index.js` - enable gateway-managed CORS so the function does not duplicate Catalyst's `Access-Control-Allow-Origin` and credentials headers.
- `docs/auth-changes.md` - record the CORS fix and deployment.
- `MTB-Project.zip` - refresh the requested project archive with the CORS fix; excludes `node_modules` and `.git`.

## Catalyst Data Store integration

- `functions/backend/src/data/query.js` and `functions/backend/src/data/{students,trips,payments,documents,parents,journey,parent-routes}.js` - add paginated repositories, parent APIs, safe parent dashboard projection, and fail-closed handling for unavailable data.
- `functions/backend/index.js` - mount Data Store-backed parent endpoints and replace the demo dashboard route.
- `functions/backend/src/auth/middleware.js` and `functions/backend/test/portal-auth.test.js` - allow only a missing optional `staff_profiles` table to fall through to parent identity lookup; keep other identity failures blocked.
- `functions/backend/src/admin/routes.js`, `functions/backend/src/data/{students,trips,payments,documents}.js`, and `functions/backend/test/admin-data.test.js` - add staff read APIs and audited document review/payment reconciliation. Writes check for `audit_log` before mutation and fail closed if it is missing.
- `shared/journey-fixtures.json`, `functions/backend/test/{data-repositories,parent-data}.test.js`, and `frontend/src/lib/journey.test.ts` - share journey fixtures and cover repository, safety, and parent-link behavior.
- `frontend/src/lib/api.ts`, `frontend/src/App.tsx`, `frontend/src/features/ParentDataPages.tsx`, `frontend/src/features/Pages.tsx`, `frontend/src/admin/api.ts`, and `frontend/src/admin/AdminApp.tsx` - consume parent/admin APIs, validate response data, and wire audited staff review/reconciliation controls.
- `frontend/vite.config.js` - import Node's `process` for the existing lint configuration.
- `docs/data-store-schema.md`, `docs/admin-data-store.md`, `docs/auth-testing.md`, `README.md` - document known tables, live API coverage, setup, and manual verification. Table definitions unavailable from the workspace are explicitly left unspecified.
- `functions/backend/test/admin-data.test.js` and `functions/backend/test/portal-auth.test.js` - cover audited writes, audit-table fail-closed behavior, and route inventory.
- `frontend/src/admin/api.test.ts` - validate admin Data Store response schemas and malformed payload rejection.
- `docs/auth-changes.md` - append this Data Store integration change ledger.
- `functions/backend/src/auth/middleware.js` and `functions/backend/src/data/parent-routes.js` - log safe server-side details for identity/Data Store failures while keeping generic client responses.
- `frontend/dist/index.html` and generated `frontend/dist/assets/*` - refresh compiled production assets after the parent/admin Data Store integration; current entry assets are `index-CBuFhv-B.js` and `index-Cs4er5tp.css`.
- `MTB-Project.zip` - refresh the requested source archive and compiled frontend, excluding `.git` and `node_modules`.

## Parent portal identity lookup follow-up

- `functions/backend/src/auth/middleware.js` - recognize Catalyst `INVALID_TABLE_ID`/`INVALID_TABLE_NAME` responses for the optional missing `staff_profiles` table, while keeping unrelated errors fail-closed; include safe error code/message in identity lookup diagnostics.
- `functions/backend/test/portal-auth.test.js` - add a regression case for Catalyst's invalid-table-ID error shape.
- `docs/auth-changes.md` - record this follow-up.
- Deployed `functions:backend` to the MTB-Connect Development project; the function deployment completed successfully.

## App-managed portal authentication rewrite (2026-12-01)

- `functions/backend/src/auth/app-session.js` - create salted password hashing, one-time token hashing, signed app sessions, and token validation without Catalyst User Management.
- `functions/backend/src/auth/credentials.js` - add normalized email/ROWID access to the `Portal_Credentials` Data Store table.
- `functions/backend/src/auth/email-delivery.js` - add the approved provider-neutral email adapter seam, which stays disabled until configured.
- `functions/backend/src/auth/portal-routes.js` - replace Catalyst invite/link/login flows with app login, password setup/reset, first Super Admin bootstrap, app account provisioning/status, and profile/session APIs.
- `functions/backend/.env.example` - replace obsolete Catalyst role/user-auth settings with app session/bootstrap secret placeholders.
- `functions/backend/src/auth/middleware.js` - verify the app session and live role/status/session version; bind Parent and Guide authorization to app account ROWIDs.
- `functions/backend/src/middleware/cors.js` - allow the `X-Portal-Session` session header and bootstrap-secret header in preflight requests.
- `functions/backend/src/data/query.js` - remove the circular dependency with auth middleware by owning the shared escaped SQL and ROWID validation helpers.
- `functions/backend/src/audit/write.js` - describe the app session as audit identity while retaining Catalyst Data Store as the audit store.
- `functions/backend/index.js` - clarify that Catalyst request context is used for Data Store, not portal identity.
- `functions/backend/test/portal-auth.test.js` - replace Catalyst identity tests with custom session, credentials, account-status, role enforcement, and one-time bootstrap tests.
- `functions/backend/test/cors.test.js` - assert the custom portal session header is allowed.
- `functions/backend/test/admin-data.test.js` - keep admin data behavior tests focused on their route-level authorization contracts with test principals.
- `functions/backend/test/parent-data.test.js` - keep parent data behavior tests focused on data/link authorization with a test principal.
- `frontend/src/auth/catalyst.ts` - remove Catalyst browser SDK and Functions token probe; send app sessions in `X-Portal-Session`.
- `frontend/src/auth/AuthContext.tsx` - add app-managed sign-in, session bootstrap, role-based redirect, and sign-out.
- `frontend/src/auth/ProtectedPortal.tsx` - protect Parent, Guide, and existing staff UI routes using the authenticated app role.
- `frontend/src/App.tsx` - use the custom email/password form and add a token-based password setup page; remove Hosted Auth redirect and Token Probe UI.
- `frontend/src/App.css` - add focus and disabled styling for the new password controls.
- `frontend/package.json` and `frontend/package-lock.json` - remove the Catalyst auth SDK dependency.
- `frontend/public/sw.js` - bump the app-shell cache to `mtb-guide-shell-v4` so deployed clients fetch the current app.
- `frontend/dist/index.html` and `frontend/dist/assets/*` - regenerate Slate production output for the custom login/session implementation and new asset hashes.
- `frontend/dist/sw.js` - carry the v4 service-worker cache name into the generated Slate output.
- `docs/auth-plan.md` - replace Hosted Auth decisions with the owner's app-managed auth, provider-neutral delivery, table, session, migration, and deployment decisions.
- `docs/auth-testing.md` - document the new Data Store setup, bootstrap, manual verification, and backend environment inventory.
- `docs/auth-debug.md` - replace Hosted Authentication/token guidance with diagnostics for app sessions, CORS, and Data Store state.
- `docs/data-store-schema.md` - document the new `Portal_Credentials` table and its account/session/setup fields; retain `Portal_Users` unmodified.
- `docs/MTB-Auth.postman_collection.json` - replace Catalyst token and user-link requests with custom login, bootstrap, setup, provisioning, role check, reset request, and logout requests.
- `README.md` - document custom sign-in and the table/secrets required before deployment.
- `MTB-Project.zip` - refresh the requested project archive with current source and built frontend; exclude `.git` and `node_modules`.
- Pre-change backup was created at `D:\MTB_backup_before_auth\MTB_2026-12-01_custom-auth` before source edits; `node_modules` and `.git` were excluded.

## Owner decision: move portal login to app-managed auth

- `docs/auth-plan.md` - record the updated requirement to remove Catalyst Hosted Authentication and User Management from the portal, use a branded app login, and keep email delivery provider-neutral and disabled until configured. The password credential schema and first-staff bootstrap remain pending an owner decision before implementation.
- Pre-change backup: `D:\MTB_backup_before_auth\MTB_2026-12-01_custom-auth` (147 files; excludes `.git` and `node_modules`).

## Admin user management and lockout changes (2026-12-01)

- `functions/backend/src/audit/write.js` - cap audit user-agent values at the `audit_log` 255-character limit.
- `functions/backend/src/auth/portal-routes.js` - count failed logins, lock accounts after five failures, reset counters on success, and provision role-specific parent/student and staff/trip relationships.
- `functions/backend/src/admin/routes.js` - add filtered user listing and audited student-link/trip-assignment operations with Super Admin and assigned-trip Travel Manager checks.
- `functions/backend/test/audit-write.test.js` - cover the audit user-agent limit.
- `functions/backend/test/portal-auth.test.js` - cover the 15-minute lockout and counter reset behavior.
- `functions/backend/test/admin-users.test.js` - cover sanitized listing, relationship management, Travel Manager scope, validation, and audit-log fail-closed behavior.
- `functions/backend/test/portal-user-create.test.js` - cover Parent profile/link and Guide assignment provisioning and Travel Manager creation restrictions.
- `frontend/src/admin/AdminApp.tsx` - add the User management route and role visibility to the existing admin console.
- `frontend/src/admin/UsersPage.tsx` - add account filters, creation drawer, one-time setup-link dialog, status controls, password resets, and relationship management.
- `frontend/src/admin/api.ts` - add typed user-management API functions and in-memory mock behavior.
- `frontend/src/admin/admin.css` - style the user-management table, drawer, filters, and dialogs.
