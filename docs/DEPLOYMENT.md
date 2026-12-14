# Deployment Guide - ORIFTECH AD Manager

## Architecture

```
Browser (HTTPS)
   |
   v
Edge (Nginx/Cloud LB) --TLS--> Frontend (Next.js, private net)
   |                                 |
   |                                 v
   +-- /api/* --> Backend (FastAPI, private net) --> PostgreSQL (private net)
                      |
                      v (private VPN / dedicated subnet, LDAPS 636)
               Windows Server 2022 Domain Controller
```

- Frontend never talks to LDAP/PostgreSQL directly.
- Backend holds all AD credentials and is the only component with DC reachability.
- PostgreSQL is reachable only from the backend on the private Docker network.

## Prerequisites

- Docker Engine 24+ and Docker Compose v2
- A reachable Windows Server 2022 domain controller with LDAPS enabled (port 636)
- An enterprise Root CA certificate (PEM) for LDAPS verification
- A dedicated AD service account with least-privilege OU delegation
- A protected PostgreSQL instance (or the bundled container on a private network)
- A secret manager (Vault / cloud KMS) for `APP_SECRET_KEY`, `POSTGRES_PASSWORD`, `AD_BIND_PASSWORD`

## Local Development

```bash
cp .env.demo.example .env
# edit .env
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d --build
# backend: http://localhost:8000   frontend: http://localhost:3000
# run backend tests:
cd backend && python -m pytest tests/ -q
# run frontend typecheck:
cd frontend && npm run typecheck
```

## Production Deployment

1. Provision the host and private network (backend <-> DC via VPN/private subnet).
2. Copy `.env.production.example` to `.env` on the host; populate from the secret manager.
3. Place the AD Root CA PEM at the path referenced by `AD_CA_CERT_PATH`.
4. Build and start:
   ```bash
   docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml up -d --build
   ```
5. Run database migrations:
   ```bash
   docker compose exec backend alembic upgrade head
   ```
6. Verify health:
   ```bash
   curl -fsS https://ad-manager.oriftech.internal/api/v1/health/ready
   ```
7. Terminate TLS at Nginx/edge using `infrastructure/nginx/oriftech-ad-manager.conf.example`.

## Database Migrations

Alembic migrations live in `backend/alembic/versions/`. Always run `alembic upgrade head` after deploying a new image. Back up PostgreSQL before migrating.

## Backup & Restore

- Back up the `oriftech_pgdata` volume (or managed PostgreSQL) on a schedule.
- Keep AD Root CA and secrets in the secret manager, never in the repo.
- Test restore quarterly.

## Monitoring & Error Reporting

- Container healthchecks are defined for postgres, backend, and frontend.
- Aggregate logs via your platform (Docker logs / journald / cloud logging).
- Wire an error reporter (Sentry/OpenTelemetry) at the edge of `app/main.py` if desired (not included by default).

## Limitations

- The frontend (e.g. Vercel) cannot reach LDAP directly; only the backend can.
- Real AD data is never fabricated: when AD is disabled or unreachable, endpoints report `not_configured`/`unreachable`.
- Domain password policy is read-only from this application; changes require Group Policy Management / ADSI.
- Audit logs are append-only via the API; database-level protection is the operator's responsibility.
