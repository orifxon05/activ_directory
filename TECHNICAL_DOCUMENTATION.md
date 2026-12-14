# TECHNICAL DOCUMENTATION - ORIFTECH AD Manager

## 1. Tizim haqida

ORIFTECH AD Manager — korporativ foydalanuvchilarni Microsoft Active Directory Domain Services (AD DS) asosida boshqarish uchun veb-asoslangan IAM platformasi.

## 2. Texnologik stek

| Qatlam | Texnologiya | Versiya |
|---|---|---|
| Frontend | Next.js (App Router) | 15.1.7 |
| Frontend UI | React | 19.0.0 |
| Frontend til | TypeScript | 5.7.3 |
| Frontend styling | Tailwind CSS | 3.4.17 |
| Backend | Python | 3.11+ |
| Backend framework | FastAPI | 0.115+ |
| ORM | SQLAlchemy | 2.0+ |
| Validatsiya | Pydantic | 2.10+ |
| AD client | ldap3 | 2.9.1+ |
| DB driver | psycopg | 3.2.3+ |
| Ma'lumotlar bazasi | PostgreSQL | 16 |
| Migratsiya | Alembic | 1.13+ |
| Konteyner | Docker Compose | v2 |

## 3. Katalog tuzilmasi

```
oriftech-ad-manager/
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/   # REST endpointlar
│   │   ├── core/                # config, security middleware
│   │   ├── db/                  # SQLAlchemy base, session, health
│   │   ├── integrations/ad/     # ldap3 AD client, directory, OU mapper, policy
│   │   ├── middleware/          # RBAC
│   │   ├── models/              # ORM modellari
│   │   ├── schemas/             # Pydantic sxemalari
│   │   └── services/            # biznes logika
│   ├── alembic/                 # migratsiyalar
│   ├── tests/                   # pytest
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/app/                 # Next.js sahifalar
│   ├── src/components/          # UI komponentlar
│   ├── src/lib/                 # API clientlar, auth context
│   └── Dockerfile
├── infrastructure/              # docker overrides, postgres init, nginx
├── docs/
└── docker-compose.yml
```

## 4. Konfiguratsiya

Barcha sozlamalar environment variables orqali (pydantic-settings). Asosiy o'zgaruvchilar:

- `APP_ENV` — demo | production
- `APP_SECRET_KEY` — JWT imzolash kaliti (>=32 belgi)
- `DATABASE_URL` — PostgreSQL ulanish satri
- `CORS_ORIGINS` — ruxsat etilgan originlar
- `AD_ENABLED` — AD integratsiyasi yoqilganmi
- `AD_MODE` — demo | production
- `AD_SERVER` — DC manzili
- `AD_DOMAIN` — domen nomi
- `AD_BIND_USER` — service account DN
- `AD_PORT`, `AD_USE_SSL`, `AD_VERIFY_SSL`, `AD_CA_CERT_PATH`, `AD_BASE_DN`, `AD_BIND_DN`, `AD_BIND_PASSWORD`, `AD_TIMEOUT_SECONDS` — legacy

Production rejimida qat'iy tekshiruvlar (model_validator): secret uzunligi, DB URL, CORS wildcard, LDAPS majburiyligi.

## 5. Ma'lumotlar bazasi sxemasi

### 5.1. admin_users
- id (UUID, PK)
- username (unique)
- password_hash (Argon2id)
- is_active
- failed_login_attempts
- locked_until
- created_at, updated_at

### 5.2. admin_roles
- id (UUID, PK)
- name (unique)
- description
- is_system
- created_at

### 5.3. permissions
- id (UUID, PK)
- code (unique) — masalan "users:read"
- description

### 5.4. admin_role_permissions
- role_id (FK -> admin_roles)
- permission_id (FK -> permissions)

### 5.5. admin_sessions
- id (UUID, PK)
- admin_user_id (FK)
- refresh_token_hash
- expires_at
- revoked_at

### 5.6. audit_logs
- id (UUID, PK)
- occurred_at
- actor (username)
- actor_id (UUID, nullable)
- action
- category
- target_object
- detail
- metadata (JSON, nullable)
- source_ip
- result
- request_id

### 5.7. security_policies
- id (PK, "default")
- min_password_length, complexity_enabled, require_uppercase, require_lowercase, require_digit, require_symbol
- lockout_threshold, lockout_duration_minutes
- max_password_age_days, min_password_age_days
- inactive_account_days
- privileged_monitoring_enabled, privileged_review_interval_days
- updated_by, updated_at

### 5.8. directory_connections, sync_jobs (modellar mavjud, endpointlar rejalashtirilgan)

## 6. API endpointlar

### Auth (`/api/v1/auth`)
- POST /login — login
- POST /logout — logout (204)
- POST /refresh — token yangilash
- GET /me — joriy admin

### Users (`/api/v1/users`)
- GET / — ro'yxat (pagination, filter, sort)
- POST / — yaratish (users:write)
- GET /{id} — tafsilot
- PATCH /{id} — yangilash (users:write)
- POST /{id}/disable — bloklash (users:write)
- POST /{id}/enable — faollashtirish (users:write)

### Groups (`/api/v1/groups`)
- GET / — ro'yxat
- POST / — yaratish (groups:write)
- GET /{id} — tafsilot
- PATCH /{id} — yangilash (groups:write)
- POST /{id}/members — a'zo qo'shish (groups:write)
- DELETE /{id}/members/{user_id} — a'zo olib tashlash (groups:write)

### Departments (`/api/v1/departments`)
- GET / — ro'yxat (departments:read)

### Dashboard (`/api/v1/dashboard`)
- GET / — statistika (dashboard:read)

### Roles (`/api/v1/roles`)
- GET /permissions — ruxsatlar ro'yxati (roles:read)
- POST /permissions — ruxsat yaratish (roles:write)
- GET / — rollar ro'yxati (roles:read)
- POST / — rol yaratish (roles:write)
- GET /{id} — rol tafsiloti (roles:read)
- PATCH /{id} — rol yangilash (roles:write)
- PUT /{id}/permissions — rol ruxsatlarini almashtirish (roles:write)

### Audit (`/api/v1/audit-logs`)
- GET / — ro'yxat (filtrlash, sahifalash) (audit:read)
- GET /stats — statistika (audit:read)
- GET /export — CSV/JSON eksport (audit:export)

### Security Policies (`/api/v1/security-policies`)
- GET / — siyosat (policies:read)
- PUT / — yangilash (policies:write, confirm, reason)
- GET /reports/inactive-accounts — inactive hisobot (policies:read)
- GET /reports/privileged-accounts — privileged hisobot (policies:read)

### Health (`/api/v1/health`)
- GET /live — liveness
- GET /ready — readiness
- GET / — to'liq health
- GET /system/status — tizim statusi

## 7. Xavfsizlik arxitekturasi

- Argon2id (time_cost=3, memory_cost=65536, parallelism=4, hash_len=32, salt_len=16)
- JWT access (qisqa) + refresh (uzoq) tokenlar
- Refresh token rotation
- Account lockout: 5 muvaffaqiyatsiz urinish -> 30 daqiqa blok
- RBAC: endpoint darajasida `require_permission`
- Audit: append-only, secret redaction
- LDAPS: port 636, TLS verification production da majburiy
- Security headers middleware
- CORS wildcard production da bloklangan

## 8. Joriy etish

Docker Compose orqali. Batafsil: docs/DEPLOYMENT.md.

## 9. Cheklovlar

- Directory connection va sync endpointlari hali mavjud emas.
- OU boshqaruvi vizual interfeysi rejalashtirilgan.
- Parol tiklash oqimi rejalashtirilgan.
- MFA rejalashtirilgan.
