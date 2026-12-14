# Development Plan — ORIFTECH AD Manager

This roadmap sequences implementation cleanly from the verified **Phase 0 Foundation** toward full enterprise IAM capabilities.

---

## Phase 0: Platform Foundation (Current — Complete)
- [x] Monorepo directory structure (`frontend/`, `backend/`, `docs/`, `infrastructure/`)
- [x] Next.js + TypeScript + Tailwind CSS + shadcn/ui + Lucide UI shell (Midnight Navy theme)
- [x] FastAPI + Pydantic v2 + SQLAlchemy 2.0 + `psycopg` + `ldap3` service skeleton
- [x] PostgreSQL 16 Docker Compose configuration with health checks & init SQL
- [x] Environment templates (`.env.example`, `.env.demo.example`, `.env.production.example`)
- [x] Frontend-backend proxy communication and liveness/readiness health endpoints
- [x] Real `ldap3` Active Directory health probe (zero fake AD connections)
- [x] Documentation and `.gitignore` security rules

---

## Phase 1: Core Security, Database Migrations & Admin Auth
- [ ] Introduce Alembic migrations under `backend/alembic/`
- [ ] Implement PostgreSQL models for local IAM operators, roles, permissions, and immutable audit logs
- [ ] Implement operator authentication (JWT / HTTP-only secure session cookies) and RBAC guards
- [ ] Add structured request ID correlation and audit trail middleware

## Phase 2: Real Active Directory Integration Layer
- [ ] Extend `ActiveDirectoryClient` with paged LDAPS search, connection pooling/retry policies, and AD schema attribute mapping
- [ ] Implement Domain Controller health telemetry (RootDSE, naming contexts, LDAPS certificate expiry checks)
- [ ] Build read-only directory synchronization and cache metadata in PostgreSQL

## Phase 3: Directory Lifecycle Modules
- [ ] **Users Module**: Search, inspect, create, update, enable/disable, unlock, and password reset (via LDAPS `unicodePwd`)
- [ ] **Groups & OUs Module**: Organizational Unit tree navigation and security/distribution group membership management
- [ ] **Bulk Operations**: Validated CSV/batch onboarding and offboarding workflows with dry-run preview

## Phase 4: Enterprise Governance & Hardening
- [ ] Dual-approval workflows for privileged AD group changes
- [ ] Audit log export (CSV/JSON/SIEM syslog webhook)
- [ ] End-to-end integration tests against a containerized/lab Samba AD DC or Windows Server AD DC
- [ ] CI/CD pipeline with SAST, dependency scanning, and container image signing
