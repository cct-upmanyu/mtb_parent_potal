# Portal authentication plan and decisions

## Current owner decisions

- Use a custom branded email/password login. Do not use Catalyst Hosted Authentication, Catalyst User Management, Catalyst roles, or Catalyst sign-in SDKs for portal identities.
- Keep Catalyst for Data Store, serverless function hosting, and CORS only.
- Use a new `Portal_Credentials` table; leave the existing `Portal_Users` schema untouched. Store salted password hashes, never plaintext. The owner approved this table and a one-time bootstrap secret for creating the first Super Admin.
- Use app-managed, signed eight-hour sessions in `X-Portal-Session`, with live account status/role/session-version checks on every protected backend request.
- Parent and Guide redirect targets remain `/app` and `/guide`. Staff roles may use the existing `/admin` UI and API permissions.
- Password setup/reset delivery is provider-neutral and disabled until the owner selects/configures a provider. For now, setup/reset tokens are returned only by authenticated admin/bootstrap APIs for trusted manual delivery; forgot-password does not disclose account existence or send email.
- No Git initialization, branches, or commits. Before modifications, make the requested backup excluding `node_modules`, and list each changed/created file in `docs/auth-changes.md`.

## Implementation contract

1. Add `Portal_Credentials` before deployment with unique normalized email, profile/role/status, password hash, single-use setup-token hash/expiry, lockout counters, session version, and last-login fields. Only the backend function reads/writes this table.
2. Require `MTB_AUTH_JWT_SECRET` (at least 32 random bytes). Bootstrap is disabled unless `MTB_AUTH_BOOTSTRAP_SECRET` is configured. Bootstrap refuses after a Super Admin exists; remove the bootstrap secret after first setup.
3. The backend validates the signed app session and resolves current account state/role from Data Store. Parent profiles bind through `parents.user_id = Portal_Credentials.ROWID`; guide trip assignments bind to the app account ROWID.
4. Browser requests omit cookies and Catalyst Authorization; they send the app JWT in `X-Portal-Session`. CORS must allow that header and exact approved Slate origins.
5. Change only auth wiring/login UI and auth documentation as required. Do not alter unrelated page styling. Keep existing `/admin/*` routes/UI in place; the same app-managed auth protects their APIs.
6. Run backend tests plus frontend typecheck, tests, lint, and production build. Do not deploy until the new table and secrets have been configured in Catalyst.

## Migration and deployment order

Create the table; migrate existing Parent/Guide/admin accounts and parent profile links; set server secrets and exact CORS origins; deploy backend then frontend; test each role and account state; bootstrap the first Super Admin; remove bootstrap secret; only after successful deployment disable Hosted Authentication in Catalyst Console. Existing Catalyst users do not automatically gain an app password and must be migrated/provisioned separately.

See [data-store-schema.md](data-store-schema.md), [auth-testing.md](auth-testing.md), and [auth-changes.md](auth-changes.md).
