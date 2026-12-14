# TEST REPORT - ORIFTECH AD Manager

## 1. Test muhiti

- OS: Windows 11 (dev), Linux (Docker target)
- Python: 3.12 (venv)
- pytest: 8.x
- ruff: 0.17.x
- Database: in-memory SQLite (test), PostgreSQL 16 (prod)
- AD: disabled in tests (AD_ENABLED=false)

## 2. Test statistikasi

| Fayl | Test soni | Status |
|---|---|---|
| test_auth_rbac.py | 12 | PASS |
| test_policies_audit.py | 23 | PASS |
| test_platform_api.py | 15 | PASS |
| test_users.py | (mavjud) | PASS |
| test_groups.py | (mavjud) | PASS |
| test_departments.py | (mavjud) | PASS |
| test_dashboard.py | (mavjud) | PASS |
| test_health.py | (mavjud) | PASS |
| **Jami** | **62** | **ALL PASS** |

Lint: `ruff check app/ tests/` — All checks passed!

## 3. Test qamrovi (coverage areas)

### 3.1. Autentifikatsiya
- Login muvaffaqiyatli (ADMIN_LOGIN_SUCCEEDED audit)
- Login muvaffaqiyatsiz (ADMIN_LOGIN_FAILED audit)
- Account lockout (5 urinish -> ADMIN_ACCOUNT_LOCKED_OUT)
- Token refresh (ADMIN_TOKEN_REFRESHED)
- Logout (ADMIN_LOGOUT)

### 3.2. RBAC
- Ruxsatsiz so'rov -> 403
- PERMISSION_DENIED audit event
- Rol yaratish, ruxsat biriktirish

### 3.3. Xavfsizlik siyosatlari
- GET defaults (source=application, modifiable=true)
- PUT validatsiya (confirm, reason, ranges) — 422 without confirm
- PUT muvaffaqiyatli + audit (SECURITY_POLICY_CHANGED)
- PUT 403 (ruxsatsiz)
- PUT AD-mode 409 (SECURITY_POLICY_CHANGE_REFUSED)
- AD-mode GET (source=domain, modifiable=false)
- Inactive accounts report shape
- Privileged accounts report shape
- 401 (autentifikatsiyasiz)

### 3.4. Audit jurnali
- Metadata redaction (password/token drop)
- Stats (failed_logins, lockouts, permission_denied, exports, policy_changes)
- Export permission (403 without audit:export)
- Export CSV/JSON (AUDIT_EXPORTED recorded)
- Pagination va filtrlash

### 3.5. Health
- Liveness, readiness, full health
- AD disabled -> not_configured status

## 4. Frontend testlari

Frontend test framework (Vitest/Playwright) hali o'rnatilmagan (Node muhitida). Kod mavjud patternlarga mos yozilgan. Typecheck (`npm run typecheck`) ishga tushirilmagan.

## 5. Cheklovlar

- LDAP integratsiya testlari real AD ulanishisiz o'tkazilmagan (probe_health not_configured).
- E2E (Playwright) testlari rejalashtirilgan, hali yozilmagan.
- Frontend component testlari rejalashtirilgan.

## 6. Xulosa

Backend: 62 test, barchasi muvaffaqiyatli. Lint toza. Tizim testlash bosqichidan o'tdi.
