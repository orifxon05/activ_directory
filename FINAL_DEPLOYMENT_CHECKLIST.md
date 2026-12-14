# FINAL DEPLOYMENT CHECKLIST - ORIFTECH AD Manager

## Pre-Deployment

- [ ] Backend tests pass: `cd backend && python -m pytest tests/ -q` (62 passed)
- [ ] Lint clean: `cd backend && python -m ruff check app/ tests/`
- [ ] Frontend typecheck: `cd frontend && npm run typecheck` (run when Node available)
- [ ] Frontend lint: `cd frontend && npm run lint`
- [ ] Dependency security scan: `pip-audit` and `npm audit` (no high/critical)
- [ ] `.env` populated from secret manager (no placeholders)
- [ ] `APP_SECRET_KEY` >= 32 non-placeholder chars
- [ ] `DATABASE_URL` points to protected PostgreSQL
- [ ] `CORS_ORIGINS` = exact production origin, no wildcard
- [ ] `AD_ENABLED`/`AD_MODE` correct
- [ ] `AD_USE_SSL=true`, `AD_VERIFY_SSL=true` in production
- [ ] `AD_CA_CERT_PATH` points to valid enterprise Root CA PEM
- [ ] `AD_BIND_DN` is least-privilege service account (not Domain Admin)
- [ ] PostgreSQL host port not exposed publicly
- [ ] Firewall: only 443 (80 redirect) open to clients
- [ ] LDAP/LDAPS (389/636) reachable only from backend subnet/VPN
- [ ] PostgreSQL reachable only from backend
- [ ] TLS certificate installed at edge
- [ ] Nginx config applied (HSTS, security headers)
- [ ] Backup job configured for PostgreSQL
- [ ] Monitoring/alerting wired (health endpoints)

## Deploy

- [ ] `docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml up -d --build`
- [ ] `docker compose exec backend alembic upgrade head`
- [ ] `curl -fsS https://<host>/api/v1/health/ready` returns 200

## Post-Deployment Verification

- [ ] Login works for real admin
- [ ] Failed login produces `ADMIN_LOGIN_FAILED` audit entry
- [ ] User create/update/enable/disable produce audit entries
- [ ] Group create/membership changes produce audit entries
- [ ] Policy page shows correct source (domain vs application)
- [ ] Audit export (CSV/JSON) works with `audit:export` permission
- [ ] Audit stats dashboard renders
- [ ] Backup restore tested

## Sign-off

- [ ] Auditor: _______________ Date: _______________
- [ ] Security engineer: _______________ Date: _______________
- [ ] DevOps: _______________ Date: _______________
