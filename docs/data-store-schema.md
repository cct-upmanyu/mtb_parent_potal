# MTB Data Store schema

This document records the Data Store definitions supplied for the MTB real-data integration. Catalyst also provides `ROWID`, `CREATORID`, `CREATEDTIME`, and `MODIFIEDTIME` on each table. Relationship fields marked FK contain the referenced table's Catalyst ROWID.

## Existing tables

| Table | Catalyst table ID | Columns |
| --- | --- | --- |
| `schools` | `76125000000084019` | `name` (unique), `city`, `contact_name`, `contact_phone`, `contact_email` |
| `trips` | `76125000000104001` | `tour_id` (unique), `title`, `destination`, `school_id` (FK → schools), `start_date`, `end_date`, `status` (Draft/Open/Active/Completed/Cancelled), `capacity`, `total_fee_paise` |
| `students` | `76125000000094364` | `student_code` (unique), `trip_id` (FK → trips), `name`, `initials`, `class_name`, `dob`, `gender`, `registration_status` (Not started/In progress/Completed), `consent_received`, `consent_at`, `medical_notes` (encrypted text; read/write only), `emergency_contact_name`, `emergency_contact_phone` (encrypted text; read/write only), `passport_number` (encrypted text; read/write only), `passport_expiry`, `readiness_pct` |
| `parents` | `76125000000094005` | `user_id` (unique Catalyst User ID), `display_name`, `email`, `phone`, `alt_phone` (encrypted text; read/write only), `address` (encrypted text; read/write only), `preferred_channel`, `notify_push` |
| `parent_student_links` | `76125000000093007` | `parent_id` (FK → parents), `student_id` (FK → students), `relation`, `is_primary` |
| `installment_plans` | `76125000000092023` | `trip_id` (FK → trips), `seq`, `name`, `stage`, `due_date`, `amount_paise` |
| `student_installments` | `76125000000100003` | `student_id` (FK → students), `plan_id` (FK → installment_plans), `amount_paise`, `due_date`, `status` (Upcoming/Due/Overdue/Paid/Waived), `paid_on` |
| `payments` | `76125000000103002` | `payment_ref` (unique), `student_installment_id` (FK → student_installments), `student_id` (FK → students), `amount_paise`, `mode`, `status` (Created/Captured/Failed/Refunded), `gateway_order_id`, `gateway_payment_id` (unique), `reconciled` (Pending/Matched/Mismatch), `reconciled_by`, `paid_at`, `receipt_key` |
| `document_types` | `76125000000095007` | `code` (unique), `name`, `doc_group` (Identity/Visa/Consent/Medical/Other), `hint`, `requires_expiry`, `sort_order` |
| `student_documents` | `76125000000095378` | `student_id` (FK → students), `document_type_id` (FK → document_types), `status` (Missing/Under review/Approved/Rejected/Re-upload required), `storage_key`, `file_name`, `mime_type`, `expiry_date`, `reject_reason`, `submitted_at`, `reviewed_at`, `reviewed_by` |

## New table required for custom portal authentication

`Portal_Credentials` is a new app-managed account table. Create it manually in Catalyst Data Store before deploying the custom-auth backend. It replaces Catalyst User Management as the identity and role source for this portal; it does not store Catalyst user IDs or use Catalyst `roles`.

| Column | Type / constraints | Purpose |
| --- | --- | --- |
| `email` | Text, unique; store lowercase normalized email | Login identifier |
| `full_name` | Text | Display name |
| `user_role` | Text; `Parent`, `Guide`, `Super Admin`, `Travel Manager`, `Accounts`, or `Visa Officer` | App permission role |
| `account_status` | Text; `Pending`, `Active`, or `Inactive` | Server-enforced account state |
| `password_hash` | Text | Encoded PBKDF2-HMAC-SHA256 hash with per-password salt and iteration count; never plaintext |
| `password_setup_token_hash` | Text, nullable | Hash of one-time setup/reset token |
| `password_setup_expires_at` | Text/datetime, nullable | Expiration for setup/reset token |
| `failed_attempts` | Number | Failed login counter for account lockout |
| `locked_until` | Text/datetime, nullable | Account lockout deadline |
| `session_version` | Number | Invalidates issued sessions after logout/password reset/status change |
| `last_login` | Text/datetime, nullable | Successful login timestamp |

Use a unique constraint on normalized `email`. Only the backend function should have read/write access. Parent `parents.user_id` must be updated to the associated `Portal_Credentials.ROWID` (stored as text). Guide assignment sources must use that same app account ROWID as `guide_user_id`.

## Not created in the supplied Development schema

The integration brief names `staff_profiles`, `staff_trip_assignments`, `trip_staff_assignments`, `visa_applications`, `live_updates`, `gallery_media`, `notifications`, `guide_notification_outbox`, `faq_items`, `itinerary_days`, `itinerary_blocks`, `trip_contacts`, and `audit_log` as not created. No column definitions for these tables were available in the workspace copy of the referenced schema document. Code must not create them or infer their columns. Features depending on them remain empty, mock-only, or fail closed as documented.

The earlier `docs/admin-data-store.md` did record expected columns for a subset of these optional tables: `staff_profiles` (`user_id`, `role`, `display_name`, `status`); `staff_trip_assignments` (`staff_id`, `trip_id`); `trip_staff_assignments` (`guide_user_id`, `trip_id`, `role_on_trip`); `audit_log` (`actor_user_id`, `actor_role`, `action`, `entity_type`, `entity_id`, `before_summary`, `after_summary`, `ip_address`, `user_agent`, `created_at`); `live_updates` (`update_id`, `trip_id`, `type`, `place_name`, `city`, `lat`, `lng`, `note`, `created_by`, `created_at`, `edited_at`, `deleted_at`, `idempotency_key`); `gallery_media` (`media_id`, `trip_id`, `storage_key`, `day`, `place_name`, `caption`, `status`, `uploaded_by`, `tagged_student_ids`, `hidden_reason`, `created_at`, `deleted_at`); and `guide_notification_outbox` (`message_id`, `parent_id`, `trip_id`, `update_id`, `channel`, `status`, `attempts`, `created_at`, `sent_at`). These are prior documentation only, not proof of provisioned tables; validate them in Catalyst before creating or enabling those features. No definitions were documented for `visa_applications`, `notifications`, `faq_items`, `itinerary_days`, `itinerary_blocks`, or `trip_contacts`.

In particular, audited admin writes require the separately configured `audit_log` table and fail closed before changing business rows when it is absent. Staff assignment reads fail closed for Travel Managers until their assignment table exists. Visa returns an empty list until `visa_applications` is provisioned.

## Data handling

Amounts are integer paise in storage and rupees in browser API responses. Parent APIs must never return Catalyst ROWIDs, `storage_key`, passport numbers, medical notes, or emergency phone numbers. Use numeric ROWID validation for relationship filters and escaped literals for validated text. ZCQL reads page at 300 rows per request.
