# Environment Setup Guide

## Overview

ORIFTECH AD Manager uses strict environment separation between **demo** (local development / lab) and **production** deployments. Every secret and environment-specific endpoint is supplied via environment variables and excluded from Git via `.gitignore`.

---

## Configuration Files

| Scope | Template Files | Active Local File (Gitignored) |
| --- | --- | --- |
| **Root / Docker Compose** | `.env.example`, `.env.demo.example`, `.env.production.example` | `.env` |
| **Backend (FastAPI)** | `backend/.env.example`, `backend/.env.demo.example`, `backend/.env.production.example` | `backend/.env` |
| **Frontend (Next.js)** | `frontend/.env.example`, `frontend/.env.demo.example`, `frontend/.env.production.example` | `frontend/.env.local` |

---

## Demo Profile (`APP_ENV=demo`)

Intended for local developer workstations and isolated lab testing:
1. Copy `.env.demo.example` to `.env` (root) or `backend/.env` and `frontend/.env.local`.
2. Replace `CHANGE_ME_*` passwords and `APP_SECRET_KEY`.
3. If you do not yet have a reachable Active Directory Domain Controller, leave `AD_SERVER_URL=` blank. The backend will honestly report `active_directory.status = "not_configured"` rather than simulating fake directory data.
4. To test real AD connectivity in a lab, set:
   - `AD_SERVER_URL=ldaps://dc01.lab.local`
   - `AD_PORT=636`
   - `AD_USE_SSL=true`
   - `AD_VERIFY_SSL=true` (and set `AD_CA_CERT_PATH` to your lab CA `.pem` file)
   - `AD_BASE_DN`, `AD_BIND_DN`, `AD_BIND_PASSWORD`

---

## Production Profile (`APP_ENV=production`)

When `APP_ENV=production` is active, `backend/app/core/config.py` enforces startup validation and **refuses to start** if any of the following fail:
1. `APP_SECRET_KEY` is missing, shorter than 32 characters, or uses a placeholder prefix (`CHANGE_ME`, `REPLACE_WITH`).
2. `DATABASE_URL` is missing or contains placeholder credentials.
3. `CORS_ORIGINS` contains a wildcard `*`.
4. `AD_USE_SSL` is `false`.
5. `AD_VERIFY_SSL` is `false`.

### Generating Strong Secrets
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```
Store production credentials in your organization's secret manager (e.g., HashiCorp Vault, Azure Key Vault, AWS Secrets Manager) and inject them at container runtime.
