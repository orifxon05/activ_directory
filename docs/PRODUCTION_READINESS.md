# Production Readiness Checklist - ORIFTECH AD Manager

## Pre-Deployment

- [ ] All backend tests pass: `cd backend && python -m pytest tests/ -q`
- [ ] Lint clean: `cd backend && python -m ruff check app/ tests/`
- [ ] Frontend typecheck passes: `cd frontend && npm run typecheck`
- [ ] Frontend lint passes: `cd frontend && npm run lint`
- [ ] Dependency security scan run (pip-audit / npm audit) with no high/critical unresolved
- [ ] `.env` populated from secret manager (no placeholders)
- [ ] `APP_SECRET_KEY` >= 32 non-placeholder chars
- [ ] `DATABASE_URL` points to protected PostgreSQL
- [ ] `CORS_ORIGINS` set to exact production origin(s), no wildcard
- [ ] `AD_ENABLED`/`AD_MODE` correct for target environment
- [ ] `AD_USE_SSL=true` and `AD_VERIFY_SSL=true` in production
- [ ] `AD_CA_CERT_PATH` points to valid enterprise Root CA PEM
- [ ] `AD_BIND_DN` is a least-privilege service account (not Domain Admin)
- [ ] PostgreSQL host port not exposed publicly (prod override)
- [ ] Firewall: only 443 (and 80 redirect) open to clients; 8000/5432/3000 internal only
- [ ] LDAP/LDAPS (389/636) reachable only from backend subnet/VPN
- [ ] PostgreSQL reachable only from backend
- [ ] TLS certificate installed at edge
- [ ] Nginx config applied with HSTS and security headers
- [ ] Backup job configured for PostgreSQL volume
- [ ] Monitoring/alerting wired (health endpoints, container restarts)

## Security Controls

- [ ] No secrets in source code or Docker images
- [ ] Non-root containers verified
- [ ] Audit logs append-only (no update/delete endpoints)
- [ ] RBAC permissions enforced on every endpoint
- [ ] Password/token redaction in audit metadata verified by tests
- [ ] AD health reports honest status (not_configured/unreachable), never faked
- [ ] Domain policy is read-only from the app; changes via GPMC/ADSI only

## Post-Deployment Verification

- [ ] `GET /api/v1/health/ready` returns 200 and `status: healthy` (or degraded only if AD intentionally disabled)
- [ ] Login works for a real admin account
- [ ] Failed login produces `ADMIN_LOGIN_FAILED` audit entry
- [ ] User create/update/enable/disable produce audit entries
- [ ] Group create/membership changes produce audit entries
- [ ] Policy page shows correct source (domain vs application)
- [ ] Audit export (CSV/JSON) works with `audit:export` permission
- [ ] Audit stats dashboard renders
- [ ] Backup restore tested

## Known Limitations

- Frontend cannot access LDAP directly; only backend can.
- Domain password policy cannot be changed from this application.
- Real AD data is never fabricated; unconfigured/unreachable AD yields honest error states.
- Audit log immutability is enforced at the API layer; DB-level protection is the operator's responsibility.
- Synchronization and directory-connection management endpoints are not yet exposed; AD is queried live.
