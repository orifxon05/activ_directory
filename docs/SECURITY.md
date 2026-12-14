# Security Architecture & Controls

## Core Security Principles

1. **Zero Hardcoded Credentials**
   No passwords, service account DNs, TLS private keys, or API signing keys exist in source code or Dockerfiles.
2. **Zero Frontend Secret Exposure**
   Only public UI metadata (`NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_APP_ENV`, `NEXT_PUBLIC_API_BASE_URL`) is exposed to the browser bundle. All database and Active Directory credentials remain strictly on the FastAPI backend.
3. **Authentic Active Directory Integration Only**
   The `ldap3` client (`backend/app/integrations/ad/client.py`) never mocks, stubs, or fakes AD authentication or directory responses. If a Domain Controller is not configured or unreachable, health checks report `not_configured` or `unreachable`.
4. **Mandatory LDAPS in Production**
   Production settings enforce `AD_USE_SSL=true` (port 636) and `AD_VERIFY_SSL=true` with enterprise Root CA verification (`AD_CA_CERT_PATH`). Plaintext LDAP binds are blocked in production mode.
5. **Least-Privilege Service Account**
   Use a dedicated Active Directory service account (`AD_BIND_DN`) delegated only the minimum required Organizational Unit permissions rather than Domain Admin credentials.
6. **Hardened Container & Network Posture**
   - Both `backend/Dockerfile` and `frontend/Dockerfile` run as non-root OS users.
   - `infrastructure/docker/docker-compose.prod.yml` removes host port bindings for PostgreSQL so the database is reachable only on the private `oriftech_net` Docker network.
   - FastAPI attaches `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Cache-Control: no-store` headers.
