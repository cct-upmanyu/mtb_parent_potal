# Portal authentication diagnostics

The portal uses custom credentials and app-signed sessions. It does not call Catalyst Hosted Authentication or Catalyst User Management. Browser diagnostics use the `[MTB-AUTH]` prefix and must never include passwords, setup tokens, session tokens, cookies, or Authorization values.

## Diagnose sign-in

1. Confirm the custom login request is `POST {VITE_CATALYST_FUNCTION_URL}/auth/login`, returns HTTP 200, and has `{ success: true, data: { token, role, redirect } }`.
2. The browser stores the short-lived session in tab-scoped `sessionStorage` and sends it as `X-Portal-Session` with `credentials: omit`.
3. `/check-role` and protected APIs reload `Portal_Credentials` by ROWID and verify signature, expiry, session version, current account status, and current role. Parent access also requires a matching parent profile row.
4. A network/CORS failure means the exact Slate origin or `X-Portal-Session` header is not allowed at the Catalyst gateway/backend CORS layer. A 401 from the app means the session is absent, invalid, expired, or revoked; 403 indicates a status/role/permission or missing linked profile issue; 503 means a Data Store or required secret configuration error.
5. Server logs use `[MTB-AUTH]` and include safe event/reason/error details. Do not log token values. If setup delivery is disabled, provide setup tokens only through a trusted channel and open `/set-password?token=<one-time-token>`.

See [auth setup and manual testing](auth-testing.md) for required Data Store columns, environment variables, and role checks.
