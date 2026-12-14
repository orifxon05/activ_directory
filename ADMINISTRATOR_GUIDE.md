# ADMINISTRATOR GUIDE - ORIFTECH AD Manager

## 1. Maqsad

Bu qo'llanma tizim administratori va DevOps uchun.

## 2. Joriy etish

Batafsil: docs/DEPLOYMENT.md va docs/PRODUCTION_READINESS.md.

Qisqa:
```bash
cp .env.production.example .env
# .env ni to'ldiring
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.prod.yml up -d --build
docker compose exec backend alembic upgrade head
```

## 3. Foydalanuvchi boshqaruvi

- Yangi admin yaratish: DB orqali yoki seed script (hozircha manual).
- Ruxsatlar: roles sahifasida rol yaratish va ruxsatlar biriktirish.
- Muhim ruxsatlar: audit:export, roles:write, policies:write — faqat super admin.

## 4. Active Directory ulanishi

- `AD_ENABLED=true`, `AD_MODE=production`
- `AD_SERVER=dc01.corp.oriftech.internal`
- `AD_DOMAIN=corp.oriftech.internal`
- `AD_BIND_USER=CN=svc-admanager,...`
- `AD_BIND_PASSWORD` — secret manager dan
- `AD_USE_SSL=true`, `AD_VERIFY_SSL=true`
- `AD_CA_CERT_PATH=/etc/ssl/certs/oriftech-ad-root-ca.pem`

Production da `AD_USE_SSL=false` yoki `AD_VERIFY_SSL=false` bloklanadi (validator).

## 5. Audit jurnali boshqaruvi

- Audit append-only. O'chirish/yangilash API yo'q.
- Eksport: `/api/v1/audit-logs/export?format=csv|json` (audit:export ruxsati).
- Statistika: `/api/v1/audit-logs/stats?days=30`.

## 6. Xavfsizlik siyosatlari

- AD rejimida domen siyosati read-only.
- Ilova rejimida (AD_ENABLED=false) tahrirlash mumkin: confirm=true + reason (>=3 belgi) + policies:write.
- Inactive accounts: `GET /api/v1/security-policies/reports/inactive-accounts`
- Privileged accounts: `GET /api/v1/security-policies/reports/privileged-accounts`

## 7. Backup va tiklash

- PostgreSQL volume backup: `docker compose exec postgres pg_dump -U ... > backup.sql`
- Restore: `psql ... < backup.sql`
- AD Root CA va secretlar secret manager da.

## 8. Monitoring

- Health: `/api/v1/health/live`, `/api/v1/health/ready`, `/api/v1/health`
- Container healthcheck lar docker-compose da.
- Loglar: `docker compose logs -f backend`

## 9. Muammolarni bartaraf etish

- AD ulanmaydi: AD_SERVER, AD_BIND_USER, AD_BIND_PASSWORD, AD_CA_CERT_PATH tekshiring. Health endpoint javobini ko'ring.
- DB ulanmaydi: DATABASE_URL, PostgreSQL health.
- 401/403: token muddati, ruxsatlar.
- Lockout: admin_sessions / admin_users jadvalida failed_login_attempts, locked_until.

## 10. Xavfsizlik eslatmalari

- LDAP/LDAPS tashqi tarmoqqa ochiq emas.
- PostgreSQL tashqi tarmoqqa ochiq emas (prod).
- Secretlar .env da, git ga commit qilmang.
- Non-root konteynerlar.
