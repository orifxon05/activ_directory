# System Architecture — ORIFTECH AD Manager

## 1. Architectural Vision

ORIFTECH AD Manager is a modular enterprise Identity and Access Management (IAM) control plane built to manage corporate identities, organizational units, security groups, and compliance workflows against **Microsoft Active Directory Domain Services (AD DS)**.

The architecture enforces strict separation of concerns:
- **Presentation / Control Plane (`frontend/`)**: Next.js App Router + TypeScript + Tailwind CSS + shadcn/ui. Contains **no** directory credentials, database credentials, or direct LDAP logic.
- **API & Directory Integration Plane (`backend/`)**: FastAPI + Pydantic + SQLAlchemy + `ldap3`. Acts as the sole policy enforcement point for authentication, RBAC, audit logging, and LDAPS operations.
- **Relational Persistence (`PostgreSQL`)**: Stores application metadata, RBAC policies, approval workflows, and immutable audit trails (never replacing AD DS as the directory source of truth).
- **External Identity Authority (`Microsoft AD DS`)**: Accessed exclusively via real `ldap3` LDAPS (`636`) connections. No fake or mocked AD directory responses are permitted.

---

## 2. High-Level Communication Flow

```text
+-------------------+       HTTPS        +--------------------------+
|  Browser Client   | -----------------> |   Nginx Reverse Proxy    |
+-------------------+                    +------------+-------------+
                                                      |
                       +------------------------------+------------------------------+
                       | /                                                           | /api/v1/*
                       v                                                             v
        +--------------+--------------+       Server-side /api/backend/*      +------+------------------+
        |   Next.js Frontend (3000)   | ------------------------------------> |  FastAPI Backend (8000) |
        |  - Midnight Navy SaaS UI    |                                       |  - Pydantic Validation  |
        |  - Zero Secrets             |                                       |  - Security Headers     |
        +-----------------------------+                                       +---+-----------------+---+
                                                                                  |                 |
                                                           SQLAlchemy (psycopg3)  |                 | ldap3 (LDAPS 636)
                                                                                  v                 v
                                                                       +----------+----+   +--------+------------+
                                                                       | PostgreSQL 16 |   | Microsoft AD DS DC  |
                                                                       | (Docker Vol)  |   | (Corporate Domain)  |
                                                                       +---------------+   +---------------------+
```

### Frontend-to-Backend Communication
1. **Browser -> Next.js Proxy (`/api/backend/*`)**: `frontend/next.config.mjs` rewrites `/api/backend/:path*` to `${BACKEND_INTERNAL_URL}/api/v1/:path*`. This prevents exposing internal container hostnames and eliminates browser CORS friction in containerized deployments.
2. **Server-Side Health Route (`/api/health`)**: Next.js probes `${BACKEND_INTERNAL_URL}/api/v1/health/live` server-side so orchestrators and load balancers can verify both frontend responsiveness and internal API reachability.
3. **Explicit CORS Policy**: For direct client-to-API access during local development, FastAPI `CORSMiddleware` reads explicit allowed origins from `CORS_ORIGINS`. Wildcard `*` is rejected in `production` mode.

---

## 3. Backend Module Architecture (`backend/app/`)

- `core/config.py`: Centralized `Settings` model powered by `pydantic-settings`. Validates `demo` vs `production` profiles at startup, raising a `ValidationError` if production launches with weak secrets, placeholder database URLs, wildcard CORS, or disabled LDAPS TLS verification.
- `core/security.py`: `SecurityHeadersMiddleware` injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store`, and `Permissions-Policy`.
- `db/base.py` & `db/session.py`: SQLAlchemy 2.0 `DeclarativeBase` with standardized constraint naming conventions (`ix_`, `uq_`, `ck_`, `fk_`, `pk_`), pooled `Engine` creation, and `check_database_health()` executing `SELECT 1`.
- `integrations/ad/client.py`: Real `ldap3` foundation client (`ActiveDirectoryClient`). Configures `ldap3.Tls` (`ssl.CERT_REQUIRED` by default) and executes an authentic LDAP/LDAPS bind probe (`probe_health()`). Unconfigured environments return `not_configured` honestly without faking AD data.
- `api/v1/endpoints/health.py`: Exposes `/api/v1/health/live`, `/api/v1/health/ready`, `/api/v1/health`, and `/api/v1/system/status`.

---

## 4. Environment Profile Strategy

| Aspect | `demo` Profile | `production` Profile |
| --- | --- | --- |
| **Purpose** | Local development & lab testing | Corporate production deployment |
| **PostgreSQL Port** | Bound to `127.0.0.1:5432` | Internal Docker network only (`ports: !reset []`) |
| **Swagger / OpenAPI** | Enabled (`/api/docs`) | Disabled (`docs_url=None`) |
| **AD Connection** | Optional lab DC (`not_configured` if unset; real `ldap3` if set) | Mandatory LDAPS (`AD_USE_SSL=true`, `AD_VERIFY_SSL=true`) |
| **Secrets** | Local `.env` (gitignored) | Secret manager / host environment injection |
| **CORS** | `http://localhost:3000` | Explicit HTTPS origin only (no `*`) |
