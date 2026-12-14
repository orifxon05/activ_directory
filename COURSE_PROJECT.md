# KURS ISHI

## "Active Directory asosida korporativ foydalanuvchilarni boshqarish tizimini loyihalash"

**Loyiha nomi:** ORIFTECH AD Manager

**Talaba:** ____________________

**Guruh:** ____________________

**Rahbar:** ____________________

**Ta'lim muassasasi:** ____________________

**Yil:** 2026

---

## MUNDARIJA

1. Titul sahifasi
2. Mundarija
3. Kirish
4. I bob. Active Directory va korporativ foydalanuvchilarni boshqarishning nazariy asoslari
   4.1. Active Directory Domain Services tushunchasi
   4.2. LDAP va LDAPS protokollari
   4.3. Organizational Unit (OU) ierarxiyasi
   4.4. Xavfsizlik guruhlari va ruxsatlar
   4.5. Identity and Access Management (IAM) tushunchasi
5. II bob. Tizim talablari va arxitektura loyihalash
   5.1. Loyiha maqsadi va vazifalari
   5.2. Loyiha doirasi (scope)
   5.3. Funksional talablar
   5.4. Funksional bo'lmagan talablar
   5.5. Tizim arxitekturasi
   5.6. UML use case diagrammasi
   5.7. UML komponent diagrammasi
   5.8. Ma'lumotlar bazasi ER diagrammasi
   5.9. Active Directory OU ierarxiyasi
   5.10. LDAP integratsiya arxitekturasi
   5.11. Tarmoq arxitekturasi
   5.12. Foydalanuvchi rollari va ruxsatlar matritsasi
6. III bob. ORIFTECH AD Manager amaliy joriy etilishi
   6.1. Texnologik stek
   6.2. Backend arxitekturasi
   6.3. Autentifikatsiya va RBAC
   6.4. Audit jurnali
   6.5. Xavfsizlik siyosatlari moduli
   6.6. Frontend interfeysi
   6.7. API hujjatlari
7. IV bob. Axborot xavfsizligi, testlash va baholash
   7.1. Axborot xavfsizligi choralar
   7.2. Testlash strategiyasi
   7.3. Test natijalari
   7.4. Baholash va cheklovlar
8. Xulosa
9. Foydalanilgan adabiyotlar
10. Ilovalar

---

## KIRISH

Zamonaviy korxonalarda foydalanuvchi hisoblarini, guruhlarni va tashkiliy bo'limlarni boshqarish murakkab va xavfsizlik nuqtai nazaridan kritik vazifadir. Microsoft Active Directory Domain Services (AD DS) korporativ muhitda identifikatsiya va kirish boshqaruvi (Identity and Access Management, IAM) uchun de-fakto standart hisoblanadi. Biroq, AD DS bilan to'g'ridan-to'g'ri ishlash ko'pincha faqat Windows Server asboblari (Active Directory Users and Computers, PowerShell) orqali amalga oshiriladi, bu esa veb-asoslangan, markazlashtirilgan va auditlanadigan boshqaruv interfeysining yo'qligini anglatadi.

Ushbu kurs ishining maqsadi — **ORIFTECH AD Manager** nomli veb-asoslangan korporativ foydalanuvchi boshqarish tizimini loyihalash va amalga oshirish bo'lib, u Microsoft AD DS bilan real LDAPS integratsiyasi orqali foydalanuvchilar, guruhlar, OU va xavfsizlik siyosatlarini boshqarish imkonini beradi.

**Loyiha maqsadi:** Korporativ muhitda Active Directory asosida foydalanuvchilarni xavfsiz, markazlashtirilgan va auditlanadigan tarzda boshqarish uchun veb-asoslangan IAM platformasini loyihalash va joriy etish.

**Loyiha vazifalari:**
1. Active Directory va LDAP/LDAPS texnologiyalarini nazariy o'rganish.
2. Tizim talablarini aniqlash va arxitekturani loyihalash.
3. Backend (FastAPI) va frontend (Next.js) komponentlarini amalga oshirish.
4. RBAC asosida autentifikatsiya va avtorizatsiya mexanizmini joriy etish.
5. Audit jurnali tizimini yaratish.
6. Xavfsizlik siyosatlari modulini ishlab chiqish.
7. Testlash va natijalarni baholash.
8. Joriy etish hujjatlarini tayyorlash.

**Loyiha doirasi (scope):**
- Amalga oshirilgan: autentifikatsiya, RBAC, foydalanuvchi/guruh boshqaruvi (demo store + AD integratsiya), audit jurnali, xavfsizlik siyosatlari, health check, Docker joriy etish.
- Rejalashtirilgan (keyingi bosqich): real-time AD sinxronizatsiya xizmati, OU daraxti boshqaruvi, parol tiklash oqimi, MFA.

**Loyiha cheklovlari:**
- Frontend to'g'ridan-to'g'ri LDAP/PostgreSQL ga murojaat qilmaydi.
- Domen parol siyosatini ushbu ilova orqali o'zgartirib bo'lmaydi (faqat o'qish).
- Real AD ma'lumotlari hech qachon soxtalashtirilmaydi.

---

## I BOB. ACTIVE DIRECTORY VA KORPORATIV FOYDALANUVCHILARNI BOSHQARISHNING NAZARIY ASOSLARI

### 1.1. Active Directory Domain Services tushunchasi

Active Directory Domain Services (AD DS) — Microsoft tomonidan ishlab chiqilgan katalog xizmati bo'lib, korporativ tarmoqda foydalanuvchilar, kompyuterlar, guruhlar, printerlar va boshqa resurslarni markazlashtirilgan holda saqlash va boshqarish imkonini beradi. AD DS domen kontrollerlari (Domain Controller, DC) orqali ishlaydi va LDAP protokoli asosida so'rovlarni qabul qiladi.

AD DS asosiy xususiyatlari:
- **Markazlashtirilgan autentifikatsiya:** Foydalanuvchilar bir marta kirib (Single Sign-On, SSO), domen resurslariga kirish huquqini oladi.
- **Ierarxik tuzilma:** Forest -> Domain -> Organizational Unit (OU) -> Object.
- **Replikatsiya:** Bir nechta DC orasida ma'lumotlar avtomatik sinxronlanadi.
- **Group Policy (GPO):** Markazlashtirilgan konfiguratsiya boshqaruvi.

### 1.2. LDAP va LDAPS protokollari

LDAP (Lightweight Directory Access Protocol) — katalog xizmatlariga murojaat qilish uchun ishlatiladigan ochiq standart protokol. AD DS LDAP so'rovlarini 389-portda (plaintext) yoki 636-portda (LDAPS, TLS orqali shifrlangan) qabul qiladi.

Ushbu loyihada faqat LDAPS (port 636) ishlatiladi. Ishlab chiqarish (production) rejimida `AD_USE_SSL=true` va `AD_VERIFY_SSL=true` majburiy bo'lib, korporativ Root CA sertifikati orqali server sertifikati tekshiriladi. Oddiy (plaintext) LDAP bog'lanishlari production rejimida bloklanadi.

### 1.3. Organizational Unit (OU) ierarxiyasi

OU — AD DS ichidagi konteyner obyekti bo'lib, foydalanuvchilar, guruhlar va kompyuterlarni mantiqiy guruhlash uchun ishlatiladi. OU ierarxiyasi delegatsiya (vakolat berish) va Group Policy qo'llash uchun asos hisoblanadi. Masalan:

```
DC=corp,DC=oriftech,DC=internal
├── OU=Users
│   ├── OU=IT
│   ├── OU=HR
│   └── OU=Finance
├── OU=Groups
├── OU=Computers
└── OU=ServiceAccounts
```

### 1.4. Xavfsizlik guruhlari va ruxsatlar

AD DS da xavfsizlik guruhlari (Security Groups) foydalanuvchilarga resurslarga kirish huquqini berish uchun ishlatiladi. Ushbu loyihada quyidagi maxsus (privileged) guruhlar monitoring qilinadi:
- Domain Admins
- Enterprise Admins
- Schema Admins
- Administrators

### 1.5. Identity and Access Management (IAM)

IAM — tashkilotdagi raqamli identifikatsiyalarni va ularga bog'liq kirish huquqlarini boshqarish jarayonlari va texnologiyalari majmuasi. ORIFTECH AD Manager IAM platformasi sifatida:
- Markazlashtirilgan autentifikatsiya (JWT + Argon2id)
- Rolga asoslangan kirish boshqaruvi (RBAC)
- Audit jurnali
- Xavfsizlik siyosatlari boshqaruvi
modullarini o'z ichiga oladi.

---

## II BOB. TIZIM TALABLARI VA ARXITEKTURA LOYIHALASH

### 2.1. Loyiha maqsadi va vazifalari

(Loyiha maqsadi va vazifalari Kirish bo'limida berilgan.)

### 2.2. Loyiha doirasi (scope)

**Amalga oshirilgan (implemented):**
- Administrator autentifikatsiyasi (Argon2id + JWT access/refresh)
- RBAC (rollar, ruxsatlar, rol-ruxsat bog'lash)
- Foydalanuvchi boshqaruvi (demo store + AD integratsiya interfeysi)
- Guruh boshqaruvi (demo store + AD integratsiya interfeysi)
- Audit jurnali (append-only, filtrlash, sahifalash, eksport)
- Xavfsizlik siyosatlari moduli (domen vs ilova, inactive/privileged hisobotlar)
- Health check endpointlari
- Docker joriy etish (demo + production)
- Nginx TLS reverse proxy shabloni

**Rejalashtirilgan (planned, hali amalga oshirilmagan):**
- Real-time AD sinxronizatsiya xizmati
- OU daraxti boshqaruvi (vizual)
- Parol tiklash oqimi
- MFA (ko'p faktorli autentifikatsiya)
- Directory connection CRUD endpointlari

### 2.3. Funksional talablar

1. Administrator login/logout va token yangilash.
2. Foydalanuvchi CRUD (create, read, update, enable/disable).
3. Guruh CRUD va a'zolik boshqaruvi.
4. Bo'limlar ro'yxati.
5. Dashboard statistikasi.
6. Rol va ruxsat boshqaruvi.
7. Audit jurnali (filtrlash, sahifalash, eksport).
8. Xavfsizlik siyosati ko'rish va tahrirlash (faqat ilova rejimida).
9. Inactive account hisoboti.
10. Privileged account monitoring.
11. AD health check.

### 2.4. Funksional bo'lmagan talablar

- Xavfsizlik: Argon2id, JWT, RBAC, audit, secret redaction.
- Ishlash: sahifalash (page_size <= 100), connection pooling.
- Mavjudlik: health check endpointlari, Docker healthcheck.
- Kengaytiriluvchanlik: modulli arxitektura.
- Portativlik: Docker Compose orqali joriy etish.
- Auditlanuvchanlik: har bir sezgir amal audit jurnaliga yoziladi.

### 2.5. Tizim arxitekturasi

(ARCHITECTURE.md dagi arxitektura tavsifi asosida.)

Tizim 4 qatlamdan iborat:
1. Presentation (Next.js frontend)
2. API (FastAPI backend)
3. Persistence (PostgreSQL)
4. External (Microsoft AD DS)

### 2.6. UML use case diagrammasi

```
+---------------------------------------------+
|           ORIFTECH AD Manager               |
|                                             |
|  (Login)  (Logout)  (Refresh Token)         |
|  (Manage Users)  (Manage Groups)            |
|  (Manage Roles/Permissions)                 |
|  (View Audit Logs)  (Export Audit Logs)     |
|  (View Security Policies)                   |
|  (Edit Security Policies - app mode)        |
|  (View Inactive Accounts Report)            |
|  (View Privileged Accounts Report)          |
|  (Health Check)                             |
+---------------------------------------------+
        ^           ^           ^
        |           |           |
   [Admin]   [SuperAdmin]   [Auditor]
```

Aktorlar:
- **Administrator** — foydalanuvchi va guruh boshqaruvi.
- **Super Administrator** — rol/ruxsat, siyosat boshqaruvi.
- **Auditor** — audit jurnali ko'rish va eksport.

### 2.7. UML komponent diagrammasi

```
[Frontend: Next.js]
   |
   v (HTTP/HTTPS)
[Backend: FastAPI]
   |-- [Auth Service] (Argon2id, JWT)
   |-- [RBAC Middleware]
   |-- [Audit Service]
   |-- [Policy Service]
   |-- [User/Group Services]
   |-- [AD Client (ldap3)]
   |
   |---> [PostgreSQL]
   |---> [Active Directory DS]
```

### 2.8. Ma'lumotlar bazasi ER diagrammasi

Asosiy jadvallar:
- `admin_users` (id, username, password_hash, is_active, failed_login_attempts, locked_until, created_at)
- `admin_roles` (id, name, description, is_system, created_at)
- `permissions` (id, code, description)
- `admin_role_permissions` (role_id, permission_id)
- `admin_sessions` (id, admin_user_id, refresh_token_hash, expires_at, revoked_at)
- `audit_logs` (id, occurred_at, actor, actor_id, action, category, target_object, detail, metadata, source_ip, result, request_id)
- `security_policies` (id="default", min_password_length, complexity_enabled, ..., updated_by, updated_at)
- `directory_connections` (id, name, server_url, ...)
- `sync_jobs` (id, connection_id, status, started_at, ...)

### 2.9. Active Directory OU ierarxiyasi

(OU ierarxiyasi 1.3 bo'limida berilgan.)

### 2.10. LDAP integratsiya arxitekturasi

```
[FastAPI Backend]
   |
   | ldap3 (TLS, CERT_REQUIRED in production)
   v
[AD DS Domain Controller :636 (LDAPS)]
   |
   |-- bind (service account)
   |-- search (users, groups, domain policy)
   |-- modify (user/group mutations - future)
```

- Faqat backend AD ga murojaat qiladi.
- Frontend hech qachon AD ga to'g'ridan-to'g'ri ulanmaydi.
- Production da `AD_VERIFY_SSL=true` va Root CA sertifikati majburiy.

### 2.11. Tarmoq arxitekturasi

```
[Internet/Client] --HTTPS--> [Nginx Edge]
   |-- / --> [Frontend :3000]
   |-- /api/* --> [Backend :8000]
   
[Backend :8000] --private net--> [PostgreSQL :5432]
[Backend :8000] --VPN/private subnet--> [AD DS DC :636]
```

- PostgreSQL va AD DS tashqi tarmoqqa ochiq emas.
- Faqat 443 (va 80 redirect) tashqi foydalanuvchilarga ochiq.

### 2.12. Foydalanuvchi rollari va ruxsatlar matritsasi

| Ruxsat | Admin | SuperAdmin | Auditor |
|---|---|---|---|
| users:read | ✓ | ✓ | ✓ |
| users:write | ✓ | ✓ | ✗ |
| groups:read | ✓ | ✓ | ✓ |
| groups:write | ✓ | ✓ | ✗ |
| departments:read | ✓ | ✓ | ✓ |
| dashboard:read | ✓ | ✓ | ✓ |
| audit:read | ✓ | ✓ | ✓ |
| audit:export | ✗ | ✓ | ✓ |
| roles:read | ✗ | ✓ | ✓ |
| roles:write | ✗ | ✓ | ✗ |
| policies:read | ✓ | ✓ | ✓ |
| policies:write | ✗ | ✓ | ✗ |

---

## III BOB. ORIFTECH AD MANAGER AMALIY JORIY ETILISHI

### 3.1. Texnologik stek

| Qatlam | Texnologiya |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, TypeScript 5.7, Tailwind CSS 3.4, shadcn/ui |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2.0, Pydantic v2, ldap3, psycopg3, Argon2 |
| Ma'lumotlar bazasi | PostgreSQL 16 |
| Infratuzilma | Docker Compose, Nginx, Alembic |

### 3.2. Backend arxitekturasi

Backend `backend/app/` katalogida modulli tuzilishga ega:
- `core/` — konfiguratsiya, xavfsizlik middleware
- `db/` — SQLAlchemy base, session, health
- `models/` — ORM modellari (AdminUser, AdminRole, Permission, AdminSession, AuditLog, SecurityPolicy)
- `schemas/` — Pydantic sxemalari
- `services/` — biznes logika (auth, audit, policies, users, groups)
- `integrations/ad/` — ldap3 AD client, directory, OU mapper, policy reader
- `api/v1/endpoints/` — REST endpointlar
- `middleware/` — RBAC middleware

### 3.3. Autentifikatsiya va RBAC

- Parollar Argon2id bilan xeshlanadi (time_cost=3, memory_cost=65536, parallelism=4).
- JWT access token (qisqa muddat) va refresh token (uzoq muddat) ishlatiladi.
- Refresh token rotation: har yangilashda yangi refresh token beriladi, eski bekor qilinadi.
- Account lockout: 5 muvaffaqiyatsiz urinishdan so'ng 30 daqiqaga bloklanadi.
- RBAC: `require_permission("code")` dependency orqali endpoint darajasida tekshiriladi.
- RBAC denial `PERMISSION_DENIED` audit event sifatida yoziladi.

### 3.4. Audit jurnali

- Append-only: API orqali faqat o'qish, eksport va statistika. O'zgartirish/o'chirish endpointlari yo'q.
- Har bir yozuv: timestamp, actor (admin ID), action, target_object, result, source_ip, request_id, metadata.
- Contextvars orqali request_id/source_ip/actor thread-safe tarzda uzatiladi.
- Metadata sanitizatsiyasi: parol/token/authorization kabi maxfiy kalitlar tashlanadi.
- Audit event turlari: ADMIN_LOGIN_SUCCEEDED/FAILED, ADMIN_ACCOUNT_LOCKED/LOCKED_OUT, ADMIN_LOGOUT, ADMIN_TOKEN_REFRESHED/FAILED, USER_CREATED/UPDATED/ENABLED/DISABLED, GROUP_CREATED/UPDATED/MEMBER_ADDED/REMOVED, ROLE_CREATED/UPDATED/PERMISSIONS_CHANGED/PERMISSION_CREATED, SECURITY_POLICY_CHANGED/CHANGE_REFUSED, PERMISSION_DENIED, AUDIT_EXPORTED.

### 3.5. Xavfsizlik siyosatlari moduli

- `SecurityPolicy` modeli (singleton, id="default") default qiymatlar bilan.
- AD rejimida: domen siyosati authoritative va read-only; ilova siyosati faqat ma'lumot uchun.
- AD o'chirilganda: ilova siyosati authoritative va tahrirlanishi mumkin.
- Tahrirlash uchun: `policies:write` ruxsati, `confirm=true`, non-empty `reason`.
- AD-mode tahrirlash urinishi `SECURITY_POLICY_CHANGE_REFUSED` audit event + HTTP 409.
- Inactive accounts hisoboti: AD da lastLogonTimestamp, demo da last_logon.
- Privileged accounts monitoring: Domain Admins, Enterprise Admins, Schema Admins, Administrators guruhlari.

### 3.6. Frontend interfeysi

- Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui.
- Sahifalar: Login, Dashboard, Users, Groups, Departments, Roles, Policies, Audit Logs, Settings.
- Auth context: sessionStorage tokenlar, redirect to /login.
- RBAC: `hasPermission()` orqali UI elementlar shartli ko'rsatiladi.

### 3.7. API hujjatlari

FastAPI avtomatik OpenAPI hujjatlari: `/api/docs` (demo rejimida). Asosiy endpointlar:
- `/api/v1/auth/*` — login, logout, refresh, me
- `/api/v1/users/*` — foydalanuvchi CRUD
- `/api/v1/groups/*` — guruh CRUD va a'zolik
- `/api/v1/departments` — bo'limlar
- `/api/v1/dashboard` — statistika
- `/api/v1/roles/*` — rollar va ruxsatlar
- `/api/v1/audit-logs/*` — audit (list, stats, export)
- `/api/v1/security-policies/*` — siyosatlar va hisobotlar
- `/api/v1/health/*` — health check

---

## IV BOB. AXBOROT XAVFSIZLIGI, TESTLASH VA BAHOLASH

### 4.1. Axborot xavfsizligi choralar

- Argon2id parol xeshlash.
- JWT access/refresh tokenlar, rotation.
- Account lockout (5 urinish, 30 daqiqa).
- RBAC endpoint darajasida.
- Audit append-only, secret redaction.
- LDAPS (port 636) production da majburiy, TLS verification.
- Security headers (X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy, Cache-Control: no-store).
- Non-root konteynerlar.
- PostgreSQL tashqi tarmoqqa ochiq emas (production).
- CORS wildcard production da bloklanadi.
- Secretlar source code da yo'q.

### 4.2. Testlash strategiyasi

- Backend: pytest (62 test), ruff lint.
- Test turlari: auth, RBAC, policies, audit, platform API, health.
- LDAP testlari: client probe health (mocksiz, haqiqiy ulanish).

### 4.3. Test natijalari

Backend test natijalari (2026-12-11):
- `pytest tests/` — 62 passed, 5 warnings.
- `ruff check app/ tests/` — All checks passed!
- Test fayllari: `test_auth_rbac.py` (12), `test_policies_audit.py` (23), `test_platform_api.py` (15), `test_users.py`, `test_groups.py`, `test_departments.py`, `test_dashboard.py`, `test_health.py`.

Frontend: Node muhitida typecheck (`npm run typecheck`) ishga tushirilmagan (Node o'rnatilmagan muhit); kod mavjud patternlarga mos.

### 4.4. Baholash va cheklovlar

- Tizim real AD integratsiyasi uchun tayyor, lekin AD ulanishi uchun Windows Server 2022 DC va LDAPS talab qilinadi.
- Domen siyosati faqat o'qiladi, o'zgartirilmaydi.
- Sinxronizatsiya va OU boshqaruvi keyingi bosqichda.
- Audit immutability API darajasida; DB darajasida operator mas'ul.

---

## XULOSA

ORIFTECH AD Manager loyihasi korporativ muhitda Active Directory asosida foydalanuvchilarni boshqarish uchun veb-asoslangan IAM platformasini muvaffaqiyatli loyihaladi va joriy etadi. Tizim real LDAPS integratsiyasi, RBAC, audit jurnali va xavfsizlik siyosatlari moduli bilan ta'minlangan. 62 ta backend test o'tkazildi va barchasi muvaffaqiyatli. Tizim production joriy etish uchun tayyor, biroq real AD ulanishi va sinxronizatsiya keyingi bosqichda to'liq joriy etiladi.

---

## FOYDALANILGAN ADABIYOTLAR

1. Microsoft, "Active Directory Domain Services Overview", https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/get-started/virtual-dcs/active-directory-domain-services-overview
2. Microsoft, "LDAP over SSL (LDAPS) Certificate", https://learn.microsoft.com/en-us/troubleshoot/windows-server/identity/enable-ldap-over-ssl-3rd-certification-authority
3. Microsoft, "Designing Organizational Unit Structure", https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/designing-the-organizational-unit-structure
4. FastAPI Documentation, https://fastapi.tiangolo.com/
5. SQLAlchemy 2.0 Documentation, https://docs.sqlalchemy.org/en/20/
6. ldap3 Documentation, https://ldap3.readthedocs.io/
7. Next.js Documentation, https://nextjs.org/docs
8. PostgreSQL Documentation, https://www.postgresql.org/docs/16/
9. OWASP, "Password Storage Cheat Sheet", https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
10. RFC 7519, "JSON Web Token (JWT)", https://www.rfc-editor.org/rfc/rfc7519

---

## ILOVALAR

### Ilova A. API endpointlar ro'yxati

(Kirish bo'limida keltirilgan.)

### Ilova B. Docker joriy etish buyruqlari

```bash
cp .env.demo.example .env
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d --build
docker compose exec backend alembic upgrade head
```

### Ilova C. Demo himoya ssenariysi

(UNIVERSITY_DEFENSE_SCENARIO bo'limiga qarang.)

---

## UNIVERSITET HIMOYASI UCHUN DEMONSTRATSIYA SSNARIYSI

### 1. Kirish (2-3 daqiqa)
- Loyiha maqsadi va dolzarbligini tushuntiring.
- Texnologik stekni ko'rsating.
- Arxitektura diagrammasini tushuntiring.

### 2. Tizimga kirish (1 daqiqa)
- Login sahifasini ko'rsating.
- Admin sifatida kiring (demo: superadmin).
- Dashboard ni ko'rsating: foydalanuvchilar, guruhlar, bo'limlar statistikasi.

### 3. Foydalanuvchi boshqaruvi (2 daqiqa)
- Users sahifasida foydalanuvchilar ro'yxatini ko'rsating.
- Yangi foydalanuvchi yaratish (demo store).
- Foydalanuvchini bloklash/faollashtirish.
- Audit jurnalida USER_CREATED/USER_DISABLED event paydo bo'lganini ko'rsating.

### 4. Guruh boshqaruvi (1-2 daqiqa)
- Groups sahifasida guruhlar ro'yxati.
- Yangi guruh yaratish.
- A'zo qo'shish.
- Audit jurnalida GROUP_CREATED/GROUP_MEMBER_ADDED event.

### 5. Rol va ruxsat boshqaruvi (2 daqiqa)
- Roles sahifasida rollar va ruxsatlar matritsasi.
- Yangi rol yaratish, ruxsatlar biriktirish.
- Audit jurnalida ROLE_CREATED/ROLE_PERMISSIONS_CHANGED.

### 6. Xavfsizlik siyosatlari (2 daqiqa)
- Policies sahifasida domen vs ilova siyosati.
- AD o'chirilgan rejimda (demo): ilova siyosati tahrirlanishi mumkin.
- Confirm checkbox + reason input.
- Save -> SECURITY_POLICY_CHANGED audit event.
- Inactive accounts va privileged accounts hisobotlari.

### 7. Audit jurnali (2 daqiqa)
- Audit Logs sahifasida filtrlash (qidiruv, kategoriya, natija).
- Sahifalash (Prev/Next).
- Export CSV/JSON (audit:export ruxsati).
- Statistika kartalari (Failed Logins, Lockouts, Permission Denied, Exports, Policy Changes).
- Metadata redaction namunasi (parol/token ko'rinmasligi).

### 8. Xavfsizlik demonstratsiyasi (2 daqiqa)
- RBAC: ruxsatsiz so'rov -> 403 + PERMISSION_DENIED audit.
- Account lockout: 5 noto'g'ri parol -> 30 daqiqa blok.
- AD disabled: health endpoint "not_configured" qaytaradi (soxta ma'lumot yo'q).
- Domen siyosati read-only: AD rejimida PUT -> 409 + SECURITY_POLICY_CHANGE_REFUSED.

### 9. Joriy etish (1 daqiqa)
- Docker Compose buyruqlari.
- Health check endpointlari.
- Nginx TLS reverse proxy.

### 10. Xulosa va savol-javob (3-5 daqiqa)
- Amalga oshirilgan vs rejalashtirilgan farqi.
- Cheklovlar.
- Keyingi bosqichlar (real-time sync, OU boshqaruvi, MFA).

### Demonstratsiya uchun tayyorgarlik
- Docker stack ishga tushirilgan: `docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d --build`
- Demo admin hisobi tayyor.
- Test ma'lumotlari (foydalanuvchilar, guruhlar) seed qilingan.
- Brauzerda 3-4 ta tab ochiq: Dashboard, Users, Groups, Audit Logs, Policies.
