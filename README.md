# ORIFTECH AD Manager

Enterprise Identity and Access Management (IAM) platform designed to manage users, groups, organizational units, access permissions, and security policies through a centralized web interface.

The platform is inspired by Microsoft Active Directory and is designed with the capability to integrate with **Microsoft Active Directory Domain Services (AD DS)** over LDAPS.

> **Project Purpose:** Developed as a practical course project for the subject "Access Management".
>
> **Current Phase:** Phase 0 — Complete Platform Foundation. The application is being developed in phases, with platform infrastructure and core functionality established before further integration and verification.

## Features

- User account management
- Group management
- Organizational Unit (OU) structure
- Role-Based Access Control (RBAC)
- Security policy management
- Audit logs
- Dashboard and reports
- PostgreSQL-based directory engine
- Active Directory integration architecture
- Demo and production deployment configurations

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy 2.0, Pydantic v2, ldap3 |
| **Database** | PostgreSQL 16 |
| **Infrastructure** | Docker Compose, Nginx |
| **Security** | LDAPS, RBAC, audit logging |

## Repository Structure

```text
oriftech-ad-manager/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # REST API endpoints
│   │   ├── core/             # Configuration and security
│   │   ├── db/               # Database connection and sessions
│   │   ├── integrations/ad/  # Active Directory integration
│   │   ├── middleware/       # Application middleware
│   │   ├── models/           # Database models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Business logic
│   │   └── utils/            # Utility functions
│   └── tests/                # Backend tests
├── frontend/
│   └── src/
│       ├── app/              # Next.js application pages
│       ├── components/       # UI components
│       ├── data/             # Demo data
│       └── lib/              # API clients and utilities
├── docs/                     # Technical documentation
├── infrastructure/
│   ├── docker/               # Docker configurations
│   ├── nginx/                # Nginx configuration
│   └── postgres/             # Database initialization
├── docker-compose.yml
├── ARCHITECTURE.md
├── DEVELOPMENT_PLAN.md
└── README.md
```

## Quick Start (Docker Compose)

### 1. Configure Environment

Create your environment file from the demo template:

```bash
cp .env.demo.example .env
```

Update the environment variables as required.

### 2. Start the Application

```bash
docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.demo.yml up -d --build
```

### 3. Access the Services

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Frontend Health | http://localhost:3000/api/health |
| Backend API | http://localhost:8000 |
| Backend Health | http://localhost:8000/api/v1/health/live |
| API Documentation | http://localhost:8000/api/docs |

## Local Development

### Backend

```bash
cd backend

python -m venv .venv
```

Activate the virtual environment:

**Windows PowerShell:**
```powershell
.venv\Scripts\Activate.ps1
```

**Linux/macOS:**
```bash
source .venv/bin/activate
```

Install dependencies:

```bash
pip install -r requirements-dev.txt
```

Start the backend:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Run tests:

```bash
pytest
```

### Frontend

Requires Node.js 20+.

```bash
cd frontend
npm install
npm run dev
```

Verify the frontend:

```bash
npm run typecheck
npm run lint
npm run build
```

## Health Endpoints

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/health/live` | Backend liveness check |
| `GET /api/v1/health/ready` | Database and dependency readiness check |
| `GET /api/v1/health` | Platform health summary |
| `GET /api/v1/system/status` | Runtime configuration status |
| `GET /api/health` | Frontend health check |

## Documentation

- [Architecture](./ARCHITECTURE.md)
- [Development Plan](./DEVELOPMENT_PLAN.md)
- [Course Project](./COURSE_PROJECT.md)
- [Technical Documentation](./TECHNICAL_DOCUMENTATION.md)
- [Environment Setup](./docs/ENVIRONMENT_SETUP.md)
- [Security](./docs/SECURITY.md)
- [Deployment](./docs/DEPLOYMENT.md)
- [Testing](./docs/TESTING.md)

## Important Note

ORIFTECH AD Manager is a standalone platform inspired by Microsoft Active Directory concepts. It is not itself a Microsoft Active Directory Domain Controller. Actual AD DS integration requires a properly configured Windows Server environment and secure LDAP connectivity.

---

**ORIFTECH AD Manager**  
*Centralized Identity and Access Management Platform*