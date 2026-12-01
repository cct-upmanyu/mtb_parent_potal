# Portal polish audit

## Guide action root cause

- The card handlers navigate to `/guide/trips/:tripId?action=update|photos`, but the app is mounted at `/guide/*` and `useParams()` has no named `tripId` parameter there. `GuideApp` therefore treated every trip URL as the root list, and the action query could not reach a trip view. After extracting the ID from the wildcard URL, action handling also needs to wait for trip data before rendering the sheet; otherwise it can be consumed while the detail is still loading.
- With the supplied fixed dates and the current date of 25 Nov 2026, the Japan trip ended on 20 Oct and the Singapore trip starts on 1 Dec. The backend's 24-hour pre-departure / 48-hour post-return window correctly rejects both trips. The card does not show the window reason, and a user can mistake the rejected write for a dead control.
- The guide's displayed phase/day is separately derived from `trip.status`, current time, and itinerary length. The parent uses `lib/journey.ts`; the backend uses its own timestamp calculation. This explains status/day disagreement (Japan's inclusive trip dates span 9 calendar days, regardless of its 4 itinerary rows).
- The live photo backend deliberately returns 503 because private storage and parent-authorized media delivery are not configured. The current mock flow can share browser-local photos, but that is not a production upload.

## Planned changes

1. Add shared calendar-date trip phase and posting-window functions; use them in both portals, seed data, and backend scope validation with parity tests.
2. Make the guide action buttons open a visible update/photo flow immediately, show posting-window reasons on disabled actions, and surface failed requests with retryable messages.
3. Align the parent dashboard's live state, journey progress, next-payment copy, dates, and completed-trip presentation with the same trip phase and guide update data.
4. Keep production media writes fail-closed until private storage and parent authorization are available; make that limitation explicit in the UI and docs.
5. Run focused frontend/backend tests and production build; add browser coverage only if the project has a usable browser test setup.

## External integration gaps

- No private Stratus/File Store adapter, signed parent media URL endpoint, or storage credentials are configured.
- The backend notification outbox/worker and production ERP assignment feed are not configured. Mock mode can demonstrate the parent update flow in one browser profile; it does not prove cross-user production delivery.
