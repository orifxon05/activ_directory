# Testing Guide - ORIFTECH AD Manager

## Backend (pytest)

Location: `backend/tests/`. Config in `backend/pyproject.toml` (`[tool.pytest.ini_options]`).

```bash
cd backend
python -m pytest tests/ -q          # full suite
python -m pytest tests/test_auth_rbac.py -q
python -m pytest tests/test_policies_audit.py -q
python -m ruff check app/ tests/    # lint
```

Coverage areas:
- Authentication: login success/failure, lockout, token refresh, logout (`test_auth_rbac.py`)
- RBAC: permission enforcement, 403 on missing permission
- Security policies: GET defaults, PUT validation (confirm/reason/ranges), AD-mode refusal, reports
- Audit logging: event recording, metadata redaction, stats, export permission/CSV/JSON, pagination
- LDAP service: client probe health (not_configured/misconfigured/unreachable) - mocked at boundary
- Database: Alembic migration smoke test (`test_platform_api.py`)

## Frontend (when Node is available)

Install dev dependencies:
```bash
cd frontend
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom
npm install -D @playwright/test
npx playwright install
```

Component / form validation tests (Vitest + RTL) should cover:
- `login` page form validation and submission
- `policies` page: read-only domain banner, editable form confirm+reason gating, AD-mode
- `audit-logs` page: filters, pagination, export buttons gated by `audit:export`
- `roles` page: permission matrix toggling

API integration tests should mock `fetch` and assert request shape/headers for `auth-api`, `platform-api`, `policies-api`, `roles-api`.

## End-to-End (Playwright)

Recommended flows:
1. Login as admin -> dashboard renders.
2. Create user -> audit entry appears.
3. Disable/enable user -> audit entry.
4. Create group + add member -> audit entry.
5. Role permission change -> audit entry.
6. Security policy edit (confirm+reason) -> audit entry + `SECURITY_POLICY_CHANGED`.
7. Audit export CSV/JSON download.
8. AD-disabled mode: policy source shows "application", domain report unavailable.

Run:
```bash
cd frontend
npx playwright test
```

## CI Recommendations

- Run backend pytest + ruff on every PR.
- Run frontend typecheck + lint on every PR.
- Run Playwright E2E against a demo compose stack in CI.
- Run `pip-audit` and `npm audit` weekly.
