# ORIFTECH AD Manager

Enterprise Identity and Access Management (IAM) platform designed for real integration with **Microsoft Active Directory Domain Services (AD DS)** over LDAPS.

> **Current Phase:** Phase 0 — Complete Platform Foundation. Application IAM modules (user provisioning, group management, OU tree, RBAC) are intentionally deferred until the foundation is verified.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy 2.0, Pydantic v2, `ldap3`, `psycopg` |
| **Database** | PostgreSQL 16 (Docker Compose) |
| **Infrastructure** | Docker Compose (`demo` & `production` overrides), Nginx TLS reverse proxy template |

---

## Repository Structure

```text
oriftech-ad-manager/
├── backend/                     # FastAPI + SQLAlchemy + ldap3 API service
│   ├── app/
│   │   ├── api/v1/              # Versioned API router & health endpoints
│   │   ├── core/                # Pydantic settings, logging, security middleware
│   │   ├── db/                  # SQLAlchemy Base, engine/session, health probe
│   │   ├── integrations/ad/     # Real ldap3 AD DS connection & health probe
│   │   └── schemas/             # Pydantic response models
│   ├── tests/                   # Backend pytest test suite
│   ├── Dockerfile
│   ├── pyproject.toml
│   └── requirements*.txt
├── frontend/                    # Next.js + TypeScript + Tailwind + shadcn/ui
│   ├── src/
│   │   ├── app/                 # App Router pages, globals.css, /api/health
│   │   ├── components/          # Midnight Navy UI shell & live status panel
│   │   └── lib/                 # Public env helper & backend API client
│   ├── components.json
│   ├── Dockerfile
│   └── package.json
├── docs/                        # Environment and security documentation
├── infrastructure/              # Docker overrides, Postgres init SQL, Nginx template
├── docker-compose.yml
├── .env.example
├── .env.demo.example
├── .env.production.example
├── ARCHITECTURE.md
├── DEVELOPMENT_PLAN.md
└── README.md
```

---

## Quick Start (Docker Compose)

1. **Create your root `.env` file** (choose `demo` or `production` template):
   ```bash
   cp .env.demo.example .env
   ```
   Edit `.env` and replace all `CHANGE_ME_*` / `REPLACE_WITH_*` placeholders with real values.

2. **Start the full stack (Demo profile):**
   ```bash
   docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d --build
   ```

3. **Verify running services:**
   - Frontend UI: `http://localhost:3000`
   - Frontend Health: `http://localhost:3000/api/health`
   - Backend Liveness: `http://localhost:8000/api/v1/health/live`
   - Backend Readiness: `http://localhost:8000/api/v1/health/ready`
   - Backend OpenAPI Docs (Demo only): `http://localhost:8000/api/docs`

---

## Local Development (Without Full Container Stack)

### 1. Start PostgreSQL Only
```bash
cp .env.demo.example .env
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d postgres
```

### 2. Run the FastAPI Backend Locally
```bash
cd backend
cp .env.demo.example .env
# Update DATABASE_URL and APP_SECRET_KEY in backend/.env
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Run backend tests:
```bash
cd backend
pytest
```

### 3. Run the Next.js Frontend Locally
Requires Node.js 20+ (22 LTS recommended):
```bash
cd frontend
cp .env.demo.example .env.local
npm install
npm run dev
```

Verify frontend checks:
```bash
cd frontend
npm run typecheck
npm run lint
npm run build
```

---

## Health Endpoints

| Endpoint | Purpose | Behavior |
| --- | --- | --- |
| `GET /api/v1/health/live` | Process liveness probe | Returns `200 OK` when FastAPI is running. |
| `GET /api/v1/health/ready` | Readiness probe | Probes PostgreSQL (`SELECT 1`) and real AD DS (`ldap3`). Returns `503` if PostgreSQL is unreachable or unconfigured. |
| `GET /api/v1/health` | Full platform health summary | Returns structured JSON status for API, PostgreSQL, and Active Directory. |
| `GET /api/v1/system/status` | Non-sensitive runtime status | Exposes environment mode and boolean configuration flags to frontend. |
| `GET /api/health` (Next.js) | Frontend health & proxy check | Verifies Next.js server and probes `BACKEND_INTERNAL_URL`. |

---

## Additional Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, data flow, and security boundaries.
- [DEVELOPMENT_PLAN.md](./DEVELOPMENT_PLAN.md) — Phased implementation roadmap beyond Phase 0.
- [docs/ENVIRONMENT_SETUP.md](./docs/ENVIRONMENT_SETUP.md) — Demo vs. Production profile configuration.
- [docs/SECURITY.md](./docs/SECURITY.md) — Secret handling, LDAPS TLS verification, and production hardening.
