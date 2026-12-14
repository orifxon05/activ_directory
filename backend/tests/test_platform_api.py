"""Tests for PostgreSQL models, Alembic migrations, dashboard, audit logs, and /api routes."""

from __future__ import annotations

import uuid
from pathlib import Path

from alembic.config import Config
from alembic.script import ScriptDirectory
from fastapi.testclient import TestClient

import app.models  # noqa: F401
from app.core.config import AppEnvironment, Settings, get_settings
from app.db.base import Base
from app.main import create_app
from app.middleware.rbac import get_current_admin
from app.models.admin import AdminUser
from app.schemas.platform import AdminUserRead
from app.services.audit import record_audit, reset_audit_memory

ALL_PERMISSIONS = [
    "users:read", "users:write",
    "groups:read", "groups:write",
    "departments:read",
    "dashboard:read",
    "audit:read",
    "roles:read", "roles:write",
]


def _mock_admin() -> AdminUser:
    user = AdminUser(
        id=uuid.uuid4(),
        username="test-admin",
        email="admin@test.local",
        display_name="Test Admin",
        password_hash="unused",
        role_id=uuid.uuid4(),
        is_active=True,
    )
    user._resolved_permissions = list(ALL_PERMISSIONS)  # type: ignore[attr-defined]
    return user


def _demo_client() -> TestClient:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)
    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_current_admin] = _mock_admin
    return TestClient(app)


def test_all_nine_sqlalchemy_models_are_registered() -> None:
    expected_tables = {
        "admin_users",
        "admin_roles",
        "permissions",
        "admin_role_permissions",
        "departments",
        "audit_logs",
        "directory_connections",
        "sync_jobs",
        "system_settings",
    }
    assert expected_tables.issubset(set(Base.metadata.tables.keys()))
    assert "password_hash" not in AdminUserRead.model_fields


def test_alembic_initial_migration_exists_and_loads() -> None:
    backend_root = Path(__file__).resolve().parents[1]
    alembic_cfg = Config(str(backend_root / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_root / "alembic"))
    script = ScriptDirectory.from_config(alembic_cfg)
    heads = script.get_heads()
    assert "0003_security_policies_audit" in heads


def test_api_prefix_routes_dashboard_and_audit_logs() -> None:
    reset_audit_memory()
    client = _demo_client()

    health = client.get("/api/health")
    assert health.status_code == 200

    dash = client.get("/api/dashboard")
    assert dash.status_code == 200
    dash_body = dash.json()
    assert dash_body["directory_source"] == "demo_store"
    assert "not the authoritative" in dash_body["postgres_role"].lower()
    assert dash_body["total_users"] >= 12
    assert len(dash_body["departments"]) == 5

    # Record an audit event containing a password-like string and verify redaction
    record_audit(
        actor="s.alimov",
        action="USER_PASSWORD_TEST",
        category="User Lifecycle",
        target_object="usr-001",
        detail="Attempted update with password=SuperSecretPassword123!",
    )

    audit_res = client.get("/api/audit-logs?category=User%20Lifecycle&page=1&page_size=5")
    assert audit_res.status_code == 200
    audit_body = audit_res.json()
    assert audit_body["total"] >= 1
    assert "SuperSecretPassword123!" not in audit_res.text


def test_structured_error_responses_include_detail_and_error_object() -> None:
    client = _demo_client()
    not_found = client.get("/api/users/does-not-exist")
    assert not_found.status_code == 404
    body = not_found.json()
    assert "detail" in body
    assert body["error"]["code"] == "http_404"

    invalid = client.post("/api/groups", json={"name": "x"})
    assert invalid.status_code == 422
    invalid_body = invalid.json()
    assert invalid_body["error"]["code"] == "validation_error"
