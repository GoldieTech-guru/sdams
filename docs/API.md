# API reference

Base path: `/api`. All bodies are JSON unless noted.

## Conventions

**Success:** `{ "success": true, "data": { … }, "meta": { … } }` (`meta` only on paginated lists).

**Error:** `{ "success": false, "error": { "code": "…", "message": "…", "details": { "field": ["…"] } } }`. `details` appears on validation errors. Clients should branch on `code`, not on the message.

**Authentication:** a session cookie set at sign-in. **Every request that changes data** (POST, PATCH, PUT, DELETE) must also send `X-CSRF-Token` with the token returned by `POST /auth/login` or `GET /auth/me`.

**Pagination:** `?page=1&pageSize=10`; responses include `meta: { page, pageSize, total }`.

**Time:** all instants are ISO 8601 UTC. Date-only inputs (reports, audit filters, slot generation) are Lagos calendar days.

**Rate limits (per IP):** sign-in 10 failures / 15 min, password change 10 failures / 15 min, registration 20 / hour, uploads 30 / hour. Exceeding returns `429 RATE_LIMITED`.

Roles: **A** applicant, **O** verification officer, **D** administrator.

## Health

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/health` | anyone | Liveness |
| GET | `/health/db` | anyone | Checks the database connection (`503 DB_UNAVAILABLE` if down) |

## Authentication

| Method | Path | Who | Body / notes |
|---|---|---|---|
| POST | `/auth/register` | anyone | `{ fullName, email, password }`. Always creates an applicant. `201 { user }` |
| POST | `/auth/login` | anyone | `{ email, password }` → `{ user, csrfToken }` and the session cookie |
| POST | `/auth/logout` | signed in | Clears the cookie |
| GET | `/auth/me` | signed in | `{ user, csrfToken }`. Used to restore state after a refresh. |
| POST | `/auth/change-password` | signed in | `{ currentPassword, newPassword }` → `{ csrfToken }` and a new cookie. Signs out all other sessions. |

Passwords: at least 12 characters with an uppercase letter, a lowercase letter, and a number, at most 72 bytes.

## Appointment types and slots

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/appointment-types` | any | Applicants see active types. Admins may add `?includeInactive=true`. |
| POST | `/appointment-types` | D | `{ title, description, durationMinutes (5-240) }` |
| PATCH | `/appointment-types/:id` | D | Any of the above, plus `isActive`. Duration changes affect only later slots. |
| GET | `/slots` | any | `?appointmentTypeId&from&to` (default next 30 days, max 62). Applicants see only bookable slots. Staff also get `isBooked`, `isOpen`. |
| POST | `/slots` | D | `{ appointmentTypeId, startsAt }`. End time comes from the type's duration. |
| POST | `/slots/generate` | D | `{ appointmentTypeId, fromDate, toDate, times: ["09:00"], weekdaysOnly }` in Lagos time, max 60 days. Safe to repeat. `→ { created, skipped }` |
| PATCH | `/slots/:id` | D | `{ isOpen }`. Closing a booked slot is refused. |

## Appointments

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/appointments` | A | `{ slotId, notes? }` |
| GET | `/appointments` | any | Applicants: own. Staff: all. Filters: `status`, `upcoming`, `active`, `order`, `applicantId` (staff). |
| GET | `/appointments/:id` | owner or O/D | With history. Anyone else gets 404. |
| POST | `/appointments/:id/reschedule` | A (owner) | `{ newSlotId }`. Same type only. |
| POST | `/appointments/:id/cancel` | A (owner) | `{ reason? }` |
| PATCH | `/appointments/:id/status` | O, D | `{ status: CONFIRMED / COMPLETED / NO_SHOW / CANCELLED, note? }`. A note is required to cancel. |

Rules: bookable from 1 hour ahead, change or cancel until 12 hours before, at most 3 upcoming, no overlapping appointments.

## Documents

| Method | Path | Who | Notes |
|---|---|---|---|
| POST | `/documents` | A | `multipart/form-data`: `file` (PDF, JPEG, PNG, max 5 MB), `category`, optional `appointmentId`, optional `replacesId` |
| GET | `/documents` | any | Applicants: own. Staff: all. Filters: `status`, `category`, `applicantId`, `appointmentId`, `includeHistory`. |
| GET | `/documents/:id` | owner or O/D | Metadata, versions, and review history |
| GET | `/documents/:id/download` | owner or O/D | The file as an attachment. Audited. |

## Review workflow

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/reviews/queue` | O, D | Pending documents, oldest first. `?assigned=me|unassigned|all`, `category`, `applicantId` |
| POST | `/reviews/documents/:id/claim` | O, D | `409 ALREADY_ASSIGNED` if taken |
| POST | `/reviews/documents/:id/release` | assignee or D | |
| POST | `/reviews/documents/:id/assign` | D | `{ officerId }`. Notifies the officer. |
| POST | `/reviews/documents/:id/decision` | O, D | `{ decision: APPROVED / REJECTED / NEEDS_CORRECTION, note }`. A note of at least 5 characters is required unless approving. |

## Notifications

| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `/notifications` | any | Own only. `?unread=true`. `meta.unreadCount` is included. |
| GET | `/notifications/unread-count` | any | `{ unreadCount }` |
| POST | `/notifications/:id/read` | any | Own only (others: 404) |
| POST | `/notifications/read-all` | any | |

## Administration (D only)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/users` | `?role&isActive&q&page&pageSize` |
| POST | `/admin/users` | `{ fullName, email, password, role: VERIFICATION_OFFICER / ADMIN }` |
| PATCH | `/admin/users/:id/status` | `{ isActive }`. You cannot change your own. |
| GET | `/admin/audit-logs` | `?action&targetType&actorId&from&to&page&pageSize` |
| GET | `/admin/audit-logs/actions` | Distinct action names, for filters |
| GET | `/admin/stats` | Counts by status and role, pending documents, a 14-day appointment outlook |
| GET | `/admin/reports/appointments.csv` | `?from&to`. Audited. Formula-safe. Max 5000 rows. |
| GET | `/admin/reports/documents.csv` | Same. File names are excluded. |

## Error codes

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `SAME_SLOT`, `DIFFERENT_TYPE`, `SLOT_IN_PAST`, `NO_SLOTS`, `INVALID_OFFICER`, `CATEGORY_MISMATCH`, `FILE_REQUIRED`, `FILE_EMPTY`, `UNEXPECTED_FILE`, `UPLOAD_ERROR`, `CANNOT_MODIFY_SELF`, `REPORT_TOO_LARGE`, `INVALID_CURRENT_PASSWORD`, `PASSWORD_UNCHANGED` |
| 401 | `UNAUTHENTICATED`, `SESSION_INVALID`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `CSRF_INVALID`, `ORIGIN_NOT_ALLOWED`, `ACCOUNT_DISABLED`, `NOT_ASSIGNEE`, `ASSIGNED_TO_ANOTHER` |
| 404 | `NOT_FOUND`, `APPOINTMENT_NOT_FOUND`, `DOCUMENT_NOT_FOUND`, `SLOT_NOT_FOUND`, `TYPE_NOT_FOUND`, `USER_NOT_FOUND`, `NOTIFICATION_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `SLOT_TAKEN`, `SLOT_UNAVAILABLE`, `SLOT_TOO_SOON`, `SLOT_EXISTS`, `SLOT_HAS_BOOKING`, `TYPE_INACTIVE`, `TOO_MANY_APPOINTMENTS`, `OVERLAPPING_APPOINTMENT`, `TOO_LATE_TO_CHANGE`, `NOT_CHANGEABLE`, `INVALID_TRANSITION`, `NOT_STARTED_YET`, `NOT_REVIEWABLE`, `ALREADY_ASSIGNED`, `NOT_REPLACEABLE`, `TOO_MANY_DOCUMENTS` |
| 413 / 415 | `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_TYPE` |
| 429 | `RATE_LIMITED` |
| 5xx | `INTERNAL_ERROR`, `FILE_MISSING`, `DB_UNAVAILABLE` |