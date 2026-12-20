# SDAMS: Secure Document and Appointment Management System

A full-stack web application where people book appointments and submit supporting documents, and staff review those documents and manage the schedule. It is built to show secure, reliable engineering: concurrency-safe booking, private file handling, role-based access, an append-only audit log, and automated testing at every level.

> **SDAMS is an independent portfolio project.** It is not affiliated with any government, embassy, or agency. All data in it is fictional. Please do not enter real personal documents.

## Features

**Applicants**
- Register, sign in, and change their password
- Book, reschedule, and cancel appointments (up to 3 upcoming, 12-hour change cutoff)
- Upload PDF, JPEG, and PNG documents, see review feedback, and replace rejected documents with a new version
- In-app notifications with an unread count

**Verification officers**
- Review queue (oldest first), with claim and release so two officers never work on the same document
- Approve, reject, or request a correction. A written explanation is mandatory for the last two.
- Confirm appointments and record whether they were completed or missed

**Administrators**
- Dashboard with live counts and a 14-day appointment outlook
- Manage staff accounts, appointment types, and bookable slots (including bulk generation)
- Searchable, filterable audit log
- CSV exports of appointments and documents

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, React Hook Form, Zod, Recharts |
| Backend | Node.js 22, Express, Zod, JWT, bcrypt, Multer, Helmet |
| Database | PostgreSQL 16, Prisma 6 |
| Testing | Jest and Supertest (API and database), Vitest and Testing Library (UI), Playwright and axe-core (browser and accessibility) |
| Delivery | Docker, nginx, GitHub Actions |

## Quick start (development)

You need Node.js 22, Docker Desktop, and Git.

```powershell
git clone <your-repo-url> sdams
cd sdams

# 1. Database
docker compose up -d

# 2. Backend
cd backend
npm install
Copy-Item .env.example .env
$secret = node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
(Get-Content .env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$secret" | Set-Content .env
npx prisma migrate deploy
npm run db:seed
npm run dev            # http://localhost:4000

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Open **http://localhost:5173**.

### Demo accounts (development only)

| Role | Email |
|---|---|
| Applicant | `applicant1@example.com`, `applicant2@example.com` |
| Verification officer | `officer@example.com` |
| Administrator | `admin@example.com` |

The password is `SEED_DEMO_PASSWORD` from `backend/.env`.

## Testing

| Layer | Command | What it covers |
|---|---|---|
| API and database | `cd backend && npm test` | Every endpoint, validation, authorization (a role-by-endpoint matrix), concurrency (simultaneous bookings and decisions), file handling, CSV safety |
| UI | `cd frontend && npm test` | Forms, route guards, helpers, upload checks |
| Browser | `cd e2e && npm test` | Multi-user journeys in real Chromium, security checks, and WCAG 2.1 AA scans of every main screen |

The browser tests start their own copies of the servers on ports 4100 and 5174 and clean up after themselves.

## Security highlights

HttpOnly session cookie with CSRF protection and origin checking, bcrypt password hashing, per-IP rate limiting, uploads validated by file content and stored privately under random names, database-enforced double-booking prevention, an audit log that the database itself refuses to alter, and role checks on every route. See [docs/SECURITY.md](docs/SECURITY.md) for the threat model and known limitations.

## Run it with Docker

```powershell
Copy-Item .env.prod.example .env.prod      # then edit it
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [Architecture](docs/ARCHITECTURE.md): design, data model, diagrams, decisions
- [API reference](docs/API.md)
- [Security and threat model](docs/SECURITY.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Demo script and interview preparation](docs/DEMO-AND-INTERVIEW.md)

## Known limitations

No email or SMS sending, no multi-factor authentication, no malware scanning or encryption at rest for uploaded files, and the rate limiter is in memory (single server instance). These are listed with their mitigations in the security document.

## Project structure

```
sdams/
├── backend/    Express API: routes → controllers → services → Prisma, plus tests
├── frontend/   React single-page app
├── e2e/        Playwright browser tests
├── docs/       Documentation
└── docker-compose.yml, docker-compose.prod.yml
```