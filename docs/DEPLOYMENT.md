# Deployment

## What you deploy

| Container | Image | Role |
|---|---|---|
| `db` | `postgres:16-alpine` | Database (not published to the network) |
| `api` | built from `backend/` | Express API. Applies migrations at startup. |
| `web` | built from `frontend/` | nginx: serves the app, adds security headers, proxies `/api` |

Two volumes hold state: `pgdata` (database) and `uploads` (document files). **Back up both.**

## Configuration

Create `.env.prod` from `.env.prod.example`. It must never be committed.

| Variable | Purpose |
|---|---|
| `PUBLIC_URL` | The exact address people use, for example `https://sdams.example.com`. Also the allowed origin. |
| `POSTGRES_PASSWORD` | Database password. Use hex characters only (no `@`, `:`, `/`, `?`). |
| `JWT_SECRET` | At least 32 random characters. The API refuses to start with the placeholder. |
| `TRUST_PROXY` | Number of proxies in front of the API. `1` with the bundled nginx alone; `2` if you add a TLS proxy such as Caddy in front. |
| `COOKIE_SECURE` | `true` whenever you use HTTPS (always, in real use). `false` only for a plain-HTTP local demo. |
| `WEB_PORT` | Host port for the web container (default 8080). |

Generate secrets in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Other API settings (`SESSION_HOURS`) have sensible defaults and are set in `docker-compose.prod.yml`.

## First deployment

```powershell
Copy-Item .env.prod.example .env.prod      # fill in the values
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.prod ps
docker compose -f docker-compose.prod.yml --env-file .env.prod logs api
```

All three services should show `healthy`. Open `PUBLIC_URL`.

There are no users yet. For a **demo only**, load the fictional demo accounts with a password you choose:

```powershell
docker compose -f docker-compose.prod.yml --env-file .env.prod run --rm -e SEED_DEMO_PASSWORD="choose-a-long-demo-password" api node prisma/seed.js
```

Never seed demo accounts on a system with real users.

## HTTPS

The bundled nginx serves plain HTTP on one port, so put a TLS-terminating proxy in front. With Caddy, which obtains certificates automatically:

```
sdams.example.com {
  reverse_proxy 127.0.0.1:8080
}
```

Then set `PUBLIC_URL=https://sdams.example.com`, `COOKIE_SECURE=true`, and `TRUST_PROXY=2`, and restart. Add `Strict-Transport-Security` at that proxy (Caddy can do this).

## Updating

```powershell
git pull
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
```

The `api` container applies any new migrations before it starts serving. Review new migration files before deploying, especially for `DROP` statements.

**Rollback:** check out the previous version and rebuild. Migrations only move forward, so take a database backup before any deployment that includes one.

## Backups

Database:

```powershell
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T db sh -c "pg_dump -U sdams -d sdams -Fc -f /tmp/sdams.dump"
docker compose -f docker-compose.prod.yml --env-file .env.prod cp db:/tmp/sdams.dump ./sdams.dump
```

Restore into an empty database:

```powershell
docker compose -f docker-compose.prod.yml --env-file .env.prod cp ./sdams.dump db:/tmp/sdams.dump
docker compose -f docker-compose.prod.yml --env-file .env.prod exec -T db pg_restore -U sdams -d sdams --clean --if-exists /tmp/sdams.dump
```

Uploaded files:

```powershell
docker run --rm -v sdams_uploads:/data -v ${PWD}:/backup alpine tar czf /backup/uploads.tgz -C /data .
```

Store backups off the server, encrypt them (they contain personal documents), and **test a restore** before you rely on them.

## Operations

- **Logs:** `docker compose … logs -f api` (access logs in the standard combined format, errors with stack traces). Ship them to a log service in real use.
- **Health:** `/api/health` (process) and `/api/health/db` (database). Docker health checks use the first.
- **Scaling beyond one API instance:** first move rate limiting to Redis and uploads to object storage (see ARCHITECTURE.md).

## Production checklist

- [ ] HTTPS in front, `PUBLIC_URL` is the https address, `COOKIE_SECURE=true`
- [ ] `TRUST_PROXY` matches the number of proxies
- [ ] `JWT_SECRET` and `POSTGRES_PASSWORD` are unique, random, and stored outside the repository
- [ ] The database port is not published
- [ ] No demo accounts exist (check the Users page) and no default passwords are in use
- [ ] A first administrator was created deliberately (seed or direct insert), and their password changed
- [ ] Backups are scheduled, stored off the server, encrypted, and a restore has been tested
- [ ] `npm audit` is clean for high severity issues, and dependency updates are scheduled
- [ ] Logs are retained somewhere, with alerts on repeated sign-in failures and 5xx responses
- [ ] A data retention policy and a privacy notice exist
- [ ] Malware scanning and encryption at rest are in place if real documents will be stored