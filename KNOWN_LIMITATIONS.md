# KNOWN LIMITATIONS - ORIFTECH AD Manager

## 1. Functionality not yet implemented

- Real-time AD synchronization service (directory_connections/sync_jobs models exist but no endpoints).
- Visual OU tree management.
- Password reset flow.
- Multi-factor authentication (MFA).
- Directory connection CRUD endpoints.
- Frontend component tests (Vitest/RTL) and E2E tests (Playwright) — not installed.

## 2. Environment limitations

- Real AD LDAPS connection requires Windows Server 2022 DC with LDAPS and enterprise Root CA. Not available in dev/test environment.
- Frontend typecheck (`npm run typecheck`) and build (`npm run build`) not verified — Node not installed in audit environment.
- Database migrations tested only via Alembic smoke test against SQLite; live PostgreSQL migration not executed in this environment.

## 3. Security limitations

- Audit log immutability enforced at API layer only; database-level protection (append-only triggers, WORM storage) is operator's responsibility.
- Tokens stored in browser sessionStorage (not httpOnly cookies); XSS could expose tokens. Mitigated by CSP/escaping but not eliminated.
- No rate limiting on login endpoint beyond account lockout.
- No MFA.

## 4. Deployment limitations

- Frontend cannot access LDAP directly; only backend can.
- Domain password policy is read-only from this application.
- Real AD data is never fabricated; unconfigured/unreachable AD yields honest error states.
- CORS must be configured to exact origins in production.

## 5. Testing limitations

- LDAP integration tests not run against a real DC.
- Frontend tests not implemented.
- E2E tests not implemented.
