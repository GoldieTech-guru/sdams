# Security

## Scope and assets

Protected: applicants' uploaded documents and personal details, staff decisions, and the integrity of the schedule and the audit log.

Actors: anonymous visitors, applicants, verification officers, administrators, and attackers who may be any of these or a malicious website.

## Threat model

| Threat | Example | Controls | Residual risk |
|---|---|---|---|
| **Spoofing** | Stolen or guessed credentials | bcrypt (12 rounds), 12-character minimum, identical errors and timing for unknown email and wrong password, sign-in rate limit, `HttpOnly` cookie | No MFA. No per-account lockout (deliberate, to avoid lock-out attacks). |
| **Session theft** | XSS reads the token | Token is `HttpOnly`; React escapes output; CSP in production; XSS test in the browser suite | An XSS bug could still act as the user for the page's lifetime |
| **CSRF** | A malicious site posts to the API | `SameSite=Lax`; mandatory `X-CSRF-Token` tied to the session; `Origin` check | None known |
| **Tampering** | Role escalation by registering as admin | Role is fixed server-side at registration; staff accounts created only by an admin; role read from the database each request | |
| **Forged tokens** | Unsigned or wrongly signed JWT | Signature and issuer verified, algorithm pinned to HS256; tested including `alg: none` | Secret rotation is manual |
| **IDOR** | Reading another person's appointment or file | Ownership enforced in every query; other people's records answer 404; a role-by-endpoint test matrix | |
| **Malicious upload** | Executable renamed `.pdf`; path traversal; huge file | Content signature check; 5 MB limit; random disk names validated by pattern; files outside any served folder; download is always an attachment with `nosniff` | **No malware scanning.** A file with a valid signature could still carry an exploit for a viewer. |
| **Information disclosure** | Reading files by URL; leaking hashes or storage keys | No static serving of uploads; responses use explicit field lists; generic 5xx messages; CSV exports omit file names | Files are not encrypted at rest |
| **Repudiation** | "I never approved that" | Append-only audit log of sign-ins, uploads, downloads, decisions, admin actions, exports. The database trigger blocks edits and deletes. | A database superuser could still disable the trigger |
| **Denial of service** | Flooding sign-in, uploads, or booking | Per-IP rate limits, body and file size limits, bounded page sizes and report sizes | The limiter is in memory and resets on restart |
| **Race conditions** | Two people book one slot; two officers decide one document | Row locks plus database constraints, with concurrency tests | |
| **CSV injection** | A name beginning `=` runs as a formula in Excel | Cells starting `= + - @` are neutralised | |
| **Supply chain** | A vulnerable dependency | Lockfiles; `npm audit` in CI; pinned major versions | Needs regular updates |

## OWASP Top 10 (2021) mapping

| Category | Where it is addressed |
|---|---|
| A01 Broken access control | Role middleware on every route, ownership queries, 404 for foreign records, access-matrix tests |
| A02 Cryptographic failures | bcrypt, HS256 with a 32+ character secret that must not be the placeholder, `Secure` cookies in production, TLS at the proxy |
| A03 Injection | Prisma parameterised queries; Zod validation on every input; React output escaping; CSV neutralisation. Raw SQL uses tagged templates only. |
| A04 Insecure design | Concurrency-safe design, least-privilege roles, review workflow with mandatory explanations |
| A05 Security misconfiguration | Helmet, nginx headers and CSP, startup checks that reject placeholder secrets, warnings on insecure cookie settings |
| A06 Vulnerable components | `npm audit` job, lockfiles |
| A07 Identification and authentication failures | Strong password rules, rate limiting, session invalidation on password change, deactivation takes effect immediately |
| A08 Software and data integrity failures | Append-only audit log, SHA-256 recorded for every upload, CI builds from the lockfile |
| A09 Logging and monitoring failures | Audit log plus structured access logs in production |
| A10 Server-side request forgery | The server makes no outbound requests on behalf of users |

## How it was tested

- API tests for each rule above, including forged tokens, foreign origins, missing CSRF tokens, other users' records, and simultaneous requests
- A matrix test that calls every endpoint as every role, and anonymously, and checks the result
- Browser tests: HttpOnly cookie, no secrets in page storage, XSS rendering, hardening headers, files not reachable by URL
- Automated accessibility scans (WCAG 2.1 A and AA) of every main screen
- A written review pass that produced the fixes listed in the project history (proxy handling, cookie settings, password changes, graceful shutdown, contrast, and focus management)

## Known limitations and what a production system would add

1. **Multi-factor authentication** for staff accounts
2. **Email** for verification, password reset, and notifications (there is no email in this demo, so there is no self-service reset; an administrator creates staff accounts with a temporary password that the user then changes)
3. **Malware scanning** (for example ClamAV) and **encryption at rest** for uploads, ideally in object storage
4. **Redis-backed rate limiting** so limits survive restarts and apply across instances
5. **Data retention and deletion policy**, and compliance review under the applicable data-protection law
6. **Log shipping and alerting**, and an audit-log archive process (the table only grows)
7. **Per-account throttling with a safe design** (for example, progressive delays instead of lockout)
8. **Secrets management** (a secrets manager instead of environment files) and a rotation process

## Reporting a problem

This is a portfolio project. If you find a vulnerability, open an issue on the repository without including real personal data.