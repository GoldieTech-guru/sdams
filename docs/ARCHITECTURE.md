# Architecture

## Overview

```mermaid
flowchart LR
  B[Browser: React SPA] -- "HTTPS, JSON, cookie + CSRF header" --> N[nginx]
  N -- "/api/*" --> A[Express API]
  N -- "static files" --> B
  A --> P[(PostgreSQL)]
  A --> F[/Private file storage/]
```

In development, Vite's dev server plays nginx's role and proxies `/api` to the API. In production, nginx serves the built app, adds security headers, and proxies `/api`.

## Backend layers

Every request passes through the same pipeline:

```
helmet → cors → request log → JSON body → cookies → origin check
  → route: authenticate → role check → CSRF check → rate limit → (file upload) → validation
  → controller → service → Prisma → PostgreSQL
```

| Layer | Responsibility |
|---|---|
| Routes | Map a URL and method to its guards and handler. Authorization is visible here. |
| Middleware | Authentication, roles, CSRF, origin, rate limits, uploads, Zod validation, errors |
| Controllers | HTTP only: read the validated input, call a service, send the response |
| Services | Business rules and transactions. No Express objects. |
| Prisma | Data access, plus raw SQL where we need row locks |

Keeping rules in services means they can be reasoned about and tested without HTTP.

## Data model

```mermaid
erDiagram
  USER ||--o{ APPOINTMENT : books
  APPOINTMENT_TYPE ||--o{ AVAILABILITY_SLOT : offers
  AVAILABILITY_SLOT ||--o{ APPOINTMENT : "held by"
  APPOINTMENT ||--o{ APPOINTMENT_HISTORY : records
  USER ||--o{ DOCUMENT : uploads
  APPOINTMENT |o--o{ DOCUMENT : "linked to"
  DOCUMENT |o--o| DOCUMENT : replaces
  DOCUMENT ||--o{ DOCUMENT_REVIEW : "reviewed in"
  USER ||--o{ DOCUMENT_REVIEW : writes
  USER ||--o{ NOTIFICATION : receives
  USER {
    string id PK
    string email UK
    string role
    boolean isActive
    datetime passwordChangedAt
  }
  AVAILABILITY_SLOT {
    string id PK
    string appointmentTypeId FK
    datetime startsAt
    datetime endsAt
    boolean isOpen
  }
  APPOINTMENT {
    string id PK
    string applicantId FK
    string slotId FK
    string status
  }
  DOCUMENT {
    string id PK
    string applicantId FK
    string storageKey UK
    string status
    int version
    boolean isCurrent
    string replacesId FK
  }
  AUDIT_LOG {
    string id PK
    string actorId
    string action
    json metadata
  }
```

`AUDIT_LOG` deliberately has no foreign keys. An audit trail must outlive the accounts it describes, and the table is append-only.

Rules enforced by the database itself (added as raw SQL in the first migration, because Prisma's schema language cannot express them):

| Rule | Mechanism |
|---|---|
| One active appointment per slot | Partial unique index on `appointments("slotId")` where status is `BOOKED` or `CONFIRMED` |
| A slot ends after it starts | `CHECK` constraint |
| A rejection or correction needs a note | `CHECK` constraint on `document_reviews` |
| The audit log cannot be edited or deleted | `BEFORE UPDATE OR DELETE` trigger that raises an exception |

## Sessions and CSRF

```mermaid
sequenceDiagram
  participant B as Browser (React)
  participant A as API (Express)
  participant D as PostgreSQL
  B->>A: POST /api/auth/login {email, password}
  A->>D: find user, verify bcrypt hash
  A-->>B: 200 {user, csrfToken} + Set-Cookie sdams_session (HttpOnly)
  Note over B: keeps csrfToken in memory only
  B->>A: PATCH /api/... with cookie and X-CSRF-Token header
  A->>A: verify JWT signature and expiry, compare header to the token's csrf claim
  A->>D: reload user (active? role? password changed since?)
  A-->>B: 200
```

- The session is a signed JWT in an `HttpOnly`, `SameSite=Lax` cookie, so page scripts can never read it.
- The token carries only the user id, a CSRF secret, and its creation time. Role and status are reloaded from the database on every request, so deactivation, role changes, and password changes take effect immediately.
- State-changing requests must send the CSRF secret in a header. A page on another site can't read it. As a second layer, any write with a foreign `Origin` header is refused.

## Concurrency-safe booking

Two layers of locking plus a database constraint:

1. The booking transaction locks the **applicant's row**, then the **slot's row** (`SELECT … FOR UPDATE`). Two people targeting one slot queue up, and one person firing two requests queues behind themselves, which makes the "3 appointments" and "no overlap" rules safe.
2. Inside the lock the code re-checks that the slot is open, in the future, and free, and returns a clear `SLOT_TAKEN` error to the loser.
3. The partial unique index is the final backstop. Even a bug in 1 and 2 could not create a double booking.

Locks are always taken in the same order (user, appointment, document, slots sorted by id), so transactions can never deadlock. Document review decisions use the same pattern with a document row lock.

## Document handling

```mermaid
flowchart TD
  U[Upload request] --> G{Signed in, applicant, CSRF ok?}
  G -- no --> X1[401 or 403]
  G -- yes --> M[Read file into memory, max 5 MB]
  M --> S{First bytes are PDF, JPEG or PNG?}
  S -- no --> X2[415 refused]
  S -- yes --> W[Write to private storage under a random name]
  W --> T[Database transaction: limits, versioning, record]
  T -- fails --> R[Delete the file again]
  T -- ok --> OK[201 created, audit entry]
```

Downloads go through an authorized endpoint only. They are always `attachment`, served with the type the server detected (never the browser's claim), with `nosniff` and `no-store`, and each one is audited.

## Document and appointment lifecycles

```mermaid
stateDiagram-v2
  [*] --> PENDING: uploaded
  PENDING --> APPROVED: officer approves
  PENDING --> REJECTED: officer rejects (note required)
  PENDING --> NEEDS_CORRECTION: officer asks for a fix (note required)
  REJECTED --> [*]: applicant uploads a replacement (new version, PENDING)
  NEEDS_CORRECTION --> [*]: applicant uploads a replacement (new version, PENDING)
  APPROVED --> [*]
```

```mermaid
stateDiagram-v2
  [*] --> BOOKED
  BOOKED --> CONFIRMED: staff confirms
  BOOKED --> CANCELLED
  CONFIRMED --> COMPLETED: after start time
  CONFIRMED --> NO_SHOW: after start time
  CONFIRMED --> CANCELLED
```

## Frontend

```
src/
├── api/         one module per backend area; a shared Axios client
├── context/     AuthProvider: session state and sign-in/out
├── hooks/       useApiQuery (loading), useAsyncAction (clicks), useDocumentTitle
├── routes/      RequireAuth (role guard), GuestRoute
├── layouts/     PublicLayout, AppLayout
├── components/  ui/ (Button, fields, Modal, Table, …) and domain components
├── pages/       public/, auth/, app/, review/, admin/
├── utils/       time zone, labels, slots, file checks
└── validation/  Zod schemas mirroring the server's rules
```

- **Auth state:** on load the app asks `/auth/me` who it is, which also restores the CSRF token after a refresh. The token lives only in memory. A `401` from any request signs the user out locally.
- **Time:** the server stores UTC; every screen shows Lagos time (UTC+1, no daylight saving).
- **Accessibility:** semantic landmarks, a skip link, labelled fields with linked errors, native `<dialog>` modals, text labels on all status colours, focus moved to the page heading on navigation, and automated axe scans in CI.

## Key decisions

| Decision | Why | Trade-off |
|---|---|---|
| Cookie session plus CSRF header, not a token in `localStorage` | An XSS bug cannot steal an HttpOnly cookie | Needs a CSRF token and a same-site setup |
| Re-load the user on every request | Revocation is immediate | One cheap primary-key query per request |
| Row locks plus a unique index | Correct under real concurrency, not just in the UI | Slightly more code than a naive check |
| Raw SQL for constraints and triggers | Prisma cannot express partial indexes or triggers | Migrations must be reviewed so Prisma doesn't drop them |
| Audit log without foreign keys | It must survive deleted users and stay append-only | No referential integrity on `actorId` |
| Files on a local volume | Simple and private | Needs object storage to run several API instances |
| In-memory rate limiter | No extra infrastructure | Resets on restart; needs Redis for several instances |

## Scaling notes

The API is stateless apart from the rate limiter and the upload folder. To run several instances: move the limiter to Redis, move uploads to object storage (S3-compatible) with server-side encryption, and keep sessions as they are (they already don't depend on server memory).