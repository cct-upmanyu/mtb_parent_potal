# Custom portal authentication

Portal sign-in is app-managed. Catalyst Hosted Authentication and Catalyst User Management are not used for Parent, Guide, or staff portal identities. Catalyst remains the Data Store and CORS provider. Authentication uses a new `Portal_Credentials` Data Store table and the `X-Portal-Session` request header.

## Provision before deployment

1. In Catalyst Data Store, create `Portal_Credentials` with a unique lowercase `email` column and the columns documented in [data-store-schema.md](data-store-schema.md). Grant the backend function only the required read/write access. Existing `Portal_Users` rows do not authenticate app sessions.
2. Migrate each account into `Portal_Credentials`. The `user_role` must be `Parent`, `Guide`, `Super Admin`, `Travel Manager`, `Accounts`, or `Visa Officer`; account status is `Pending`, `Active`, or `Inactive`. For Parents, set `parents.user_id` to that account's `Portal_Credentials.ROWID`. Guide assignment records must reference the same app account ROWID as `guide_user_id`.
3. Configure `MTB_AUTH_JWT_SECRET` with at least 32 random bytes. Configure a separate high-entropy `MTB_AUTH_BOOTSTRAP_SECRET` for first setup. Set `ALLOWED_ORIGINS` to exact Slate and local browser origins in Catalyst CORS configuration, and allow `X-Portal-Session` and `X-MTB-Bootstrap-Secret` in the gateway's preflight header list. Keep `VITE_CATALYST_FUNCTION_URL` as the public backend URL; no secrets belong in frontend variables.
4. Deploy the backend and Slate app while Catalyst Hosted Authentication remains available. Verify custom login, session check, Parent/Guide protected APIs, and logout. Once validated, Hosted Authentication can be disabled because this portal no longer calls it.
5. Call `POST /auth/bootstrap-admin` with header `X-MTB-Bootstrap-Secret` and JSON `{ "email": "admin@example.com", "full_name": "Portal Admin" }`. Save the returned one-time `setup_token` securely and use `POST /auth/set-password` to set a password. Immediately remove/rotate `MTB_AUTH_BOOTSTRAP_SECRET`. Bootstrap only succeeds while no Super Admin exists.
6. The Super Admin provisions new Parent/Guide users using `POST /create-user`. Accounts start Pending. The response includes a one-time `setup_token`; provide a link to `https://<Slate-origin>/set-password?token=<one-time-token>` through a trusted channel. Set account status Active when ready.

## Password delivery

Password setup and administrator reset tokens are random, single-use and expire after 24 hours; only their SHA-256 hashes are stored. The app currently has no email/SMS provider configured. `/auth/forgot-password` intentionally returns a generic response and does not send mail. Super Admin account creation/reset returns the token for manual delivery over a trusted channel. Do not expose these tokens in logs or public support tickets. Add a provider adapter and server-side credentials before enabling automated delivery.

Passwords are stored with PBKDF2-HMAC-SHA256, unique random salts, and 600,000 iterations. App session JWTs expire after eight hours and are checked against the account's live status, role, and `session_version` on every protected request. Logout, password reset, and status changes invalidate prior sessions. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Manual checks

- Login as an Active Parent and confirm redirect to `/app`; as an Active Guide and confirm redirect to `/guide`.
- Test wrong password (401), Pending (403 `ACCOUNT_PENDING`), and Inactive (403 `ACCOUNT_INACTIVE`).
- Confirm a Parent cannot enter Guide APIs, a Guide cannot enter Parent APIs, and staff role permissions remain enforced.
- Logout, then retry the previous `X-Portal-Session` token; it must fail. Change an account status and confirm its existing session is denied.
- Confirm CORS preflight allows `X-Portal-Session` and rejects unlisted origins.
- Confirm setup tokens are single-use, expire, and are not returned by profile or login APIs.
- Run `npm test` from `functions/backend`, then `npm run typecheck`, `npm test`, `npm run lint`, and `npm run build` from `frontend`.

## Backend environment variables

| Variable | Required? | Default / unset behavior | Purpose |
|---|---|---|---|
| `ALLOWED_ORIGINS` | Required for browser access | Empty list; all origins with an Origin header are denied | Exact comma-separated CORS origins |
| `MTB_AUTH_JWT_SECRET` | Required | No default; auth fails closed unless at least 32 bytes | Signs app-managed sessions |
| `MTB_AUTH_BOOTSTRAP_SECRET` | Required only during initial Super Admin setup | Unset disables bootstrap | One-time administrator provisioning secret; remove after use |
| `GUIDE_USE_MOCK` | Optional | `false` | Use Guide trip/geocoding mocks when `true` |
| `GUIDE_DEMO_USER_ID` | Optional | `1000000001` | Identity used for seeded Guide assignments |
| `ERP_API_BASE_URL` | Required for live ERP integration | Unset disables ERP provider | ERP service URL |
| `ERP_API_TOKEN` | Required for live ERP integration | Unset disables authenticated ERP requests | Server-side ERP credential |
| `GEOCODING_API_BASE_URL` | Required for live reverse geocoding | Unset disables provider | Geocoding service URL |
| `GEOCODING_API_KEY` | Required for live reverse geocoding | Unset disables provider | Server-side geocoding credential |
| `GUIDE_POSTING_PRE_DEPARTURE_HOURS` | Optional | `24` | Guide posting opens this many hours before departure |
| `GUIDE_POSTING_POST_RETURN_HOURS` | Optional | `48` | Guide posting closes this many hours after return |

`GUIDE_PHOTOS_NEED_APPROVAL` appears in the sample env file but is not read by backend source. No `PORTAL_USERS_ENFORCE`, Catalyst role-ID, OAuth, or mail provider setting is used for portal authentication. Confirm actual production environment values separately in Catalyst Console before deployment.
