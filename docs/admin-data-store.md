# Admin Data Store integration

See [data-store-schema.md](./data-store-schema.md) for the supplied Development schema and column inventory. The backend reads existing `schools`, `trips`, `students`, `parents`, `parent_student_links`, `student_installments`, `payments`, `document_types`, and `student_documents` tables. It does not create tables and does not write to `Portal_Users` or `roles`.

## Live staff APIs

All routes are mounted under `/api/admin`, require a server-verified staff session and permission, and inherit the backend rate limit.

| Method and path | Behavior |
| --- | --- |
| `GET /students` | Data Store roster, masked parent phone, trip payment/doc readiness. Visa is labeled not configured. |
| `GET /payments` | Installments joined to payments, amounts converted from paise to rupees. |
| `GET /documents` | Pending document review queue without file storage keys. |
| `GET /visa` | Empty array until `visa_applications` is provisioned. |
| `POST /documents/:id/review` | Approve or reject with a reason; updates review fields and writes an audit event. |
| `POST /payments/:payment_ref/reconcile` | Marks a payment Matched or Mismatch and writes an audit event. |

For Travel Managers, list reads are restricted to the trip IDs in `staff_trip_assignments`. Since that table is not created in the supplied Development schema, these reads fail closed with `TRIP_ASSIGNMENTS_NOT_CONFIGURED`. Other admin operations which depend on missing tables remain unavailable rather than creating schema implicitly.

## Audit prerequisite

The two write APIs first check that `audit_log` can be queried. If not, they return `503 AUDIT_LOG_NOT_CONFIGURED` before a business row is mutated. Create/configure the audit table according to the organization's approved Catalyst schema before enabling these actions. Optional-table definitions in the schema doc are prior documentation only; verify each against Catalyst before provisioning.

## Parent data onboarding

For local/manual integration, set the signed-in Catalyst **User ID** in `parents.user_id` and add `parent_student_links` records referencing the parent and student Catalyst ROWIDs. Parent-facing paths use `students.student_code`; authorization is rechecked against the link on each request. Parent API responses omit ROWIDs and encrypted/private fields.

The UI's Record offline payment and Request another file controls are not backed by write APIs; the first remains a mock and the latter is disabled until the backend supports that workflow. Private document preview/upload, itinerary, live updates, visa cases, and notifications also remain unconfigured where their storage/services/tables are absent.
