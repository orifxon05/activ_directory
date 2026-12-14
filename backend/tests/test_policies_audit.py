"""Tests for security policies and audit trail behavior."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.config import AppEnvironment, Settings, get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.admin import AdminRole, AdminRolePermission, AdminUser, Permission
from app.services import audit as audit_service
from app.services.audit import record_audit, reset_audit_memory
from app.services.auth import PasswordService
from app.services.groups import _demo_group_service
from app.services.users import _demo_user_service

ALL_PERMISSIONS = [
    "users:read", "users:write",
    "groups:read", "groups:write",
    "departments:read",
    "dashboard:read",
    "audit:read", "audit:export",
    "roles:read", "roles:write",
    "policies:read", "policies:write",
]

_HASH_CACHE: dict[str, str] = {}


def _cached_hash(password: str) -> str:
    if password not in _HASH_CACHE:
        _HASH_CACHE[password] = PasswordService.hash_password(password)
    return _HASH_CACHE[password]


@pytest.fixture(autouse=True)
def reset_stores() -> None:
    _demo_user_service.reset()
    _demo_group_service.reset()
    reset_audit_memory()


def _make_db() -> Session:
    import app.models  # noqa: F401

    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    return Session(engine, expire_on_commit=False)


def _seed_admin(
    db: Session,
    *,
    username: str = "superadmin",
    password: str = "StrongPass123!",
    role_name: str = "Super Admin",
    permissions: list[str] | None = None,
) -> AdminUser:
    role = AdminRole(name=role_name, description="Test role", is_system=True)
    db.add(role)
    db.flush()
    for code in permissions or ALL_PERMISSIONS:
        perm = db.scalar(select(Permission).where(Permission.code == code))
        if perm is None:
            perm = Permission(code=code, description=f"Permission {code}")
            db.add(perm)
            db.flush()
        db.add(AdminRolePermission(role_id=role.id, permission_id=perm.id))
    user = AdminUser(
        username=username,
        email=f"{username}@test.local",
        display_name="Test Admin",
        password_hash=_cached_hash(password),
        role_id=role.id,
        is_active=True,
    )
    db.add(user)
    db.commit()
    return user


def _client(db: Session, *, ad_enabled: bool = False) -> TestClient:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.DEMO,
        app_secret_key="test-secret-key-for-unit-tests-only-32chars!",
        ad_enabled=ad_enabled,
        ad_server="127.0.0.1" if ad_enabled else None,
        ad_mode="production" if ad_enabled else "demo",
    )
    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def _login(client: TestClient, username: str, password: str) -> dict:
    res = client.post(
        "/api/v1/auth/login", json={"username": username, "password": password}
    )
    assert res.status_code == 200, res.text
    return res.json()


def _headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _actions() -> list[str]:
    return [entry.action for entry in audit_service._memory]


# ---------------------------------------------------------------------------
# Authentication audit events
# ---------------------------------------------------------------------------


def test_successful_login_writes_audit_event() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)

    _login(client, "superadmin", "StrongPass123!")

    assert "ADMIN_LOGIN_SUCCEEDED" in _actions()
    entry = next(e for e in audit_service._memory if e.action == "ADMIN_LOGIN_SUCCEEDED")
    assert entry.actor == "superadmin"
    assert entry.actor_id is not None
    assert entry.result == "success"
    # Request context: middleware stamps request id + ip (TestClient host).
    assert entry.request_id
    assert entry.source_ip


def test_failed_login_and_lockout_write_audit_events() -> None:
    db = _make_db()
    _seed_admin(db, password="CorrectPass123!")
    client = _client(db)

    for _ in range(5):
        res = client.post(
            "/api/v1/auth/login",
            json={"username": "superadmin", "password": "BadPass123!"},
        )
        assert res.status_code == 401

    actions = _actions()
    assert actions.count("ADMIN_LOGIN_FAILED") == 5
    assert "ADMIN_ACCOUNT_LOCKED_OUT" in actions

    locked = next(
        e for e in audit_service._memory if e.action == "ADMIN_ACCOUNT_LOCKED_OUT"
    )
    assert locked.metadata is not None
    assert locked.metadata["failed_attempts"] == 5


def test_unknown_user_login_failure_is_audited_without_enumeration() -> None:
    db = _make_db()
    client = _client(db)

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "ghost", "password": "Whatever123!"},
    )
    assert res.status_code == 401
    entry = next(e for e in audit_service._memory if e.action == "ADMIN_LOGIN_FAILED")
    assert entry.actor == "ghost"
    assert entry.metadata == {"reason": "unknown_user"}


def test_logout_writes_audit_event() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    payload = _login(client, "superadmin", "StrongPass123!")

    res = client.post(
        "/api/v1/auth/logout", json={"refresh_token": payload["refresh_token"]}
    )
    assert res.status_code == 204
    assert "ADMIN_LOGOUT" in _actions()


# ---------------------------------------------------------------------------
# Directory + RBAC audit events
# ---------------------------------------------------------------------------


def test_user_create_and_disable_write_audit_events() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    created = client.post(
        "/api/v1/users",
        json={
            "username": "jdoe",
            "email": "jdoe@test.local",
            "first_name": "John",
            "last_name": "Doe",
            "initial_password": "StrongNewPass123!",
            "department": "IT",
            "job_title": "Engineer",
            "description": "Test user",
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    user_id = created.json()["user"]["id"]

    disabled = client.post(f"/api/v1/users/{user_id}/disable", headers=headers)
    assert disabled.status_code == 200

    actions = _actions()
    assert "USER_CREATED" in actions
    assert "USER_DISABLED" in actions
    entry = next(e for e in audit_service._memory if e.action == "USER_CREATED")
    assert entry.actor == "superadmin"
    assert entry.target_object == "jdoe"


def test_group_membership_changes_write_audit_events() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    group = client.post(
        "/api/v1/groups",
        json={
            "name": "AuditTestGroup",
            "description": "For audit test",
            "group_type": "Security",
            "scope": "Global",
            "security_classification": "Department Standard",
            "managed_by": "superadmin",
        },
        headers=headers,
    )
    assert group.status_code == 201, group.text
    group_id = group.json()["group"]["id"]

    users = client.get("/api/v1/users?page_size=1", headers=headers).json()
    user_id = users["items"][0]["id"]

    added = client.post(
        f"/api/v1/groups/{group_id}/members", json={"user_id": user_id}, headers=headers
    )
    assert added.status_code == 200, added.text

    removed = client.delete(
        f"/api/v1/groups/{group_id}/members/{user_id}", headers=headers
    )
    assert removed.status_code == 200

    actions = _actions()
    assert "GROUP_CREATED" in actions
    assert "GROUP_MEMBER_ADDED" in actions
    assert "GROUP_MEMBER_REMOVED" in actions


def test_role_changes_write_audit_events() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    created = client.post(
        "/api/v1/roles",
        json={
            "name": "Audited Role",
            "description": "Role for audit test",
            "permission_codes": ["users:read"],
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    role_id = created.json()["id"]

    assigned = client.put(
        f"/api/v1/roles/{role_id}/permissions",
        json={"permission_codes": ["users:read", "users:write"]},
        headers=headers,
    )
    assert assigned.status_code == 200, assigned.text

    actions = _actions()
    assert "ROLE_CREATED" in actions
    assert "ROLE_PERMISSIONS_CHANGED" in actions
    entry = next(
        e for e in audit_service._memory if e.action == "ROLE_PERMISSIONS_CHANGED"
    )
    assert entry.metadata is not None
    assert entry.metadata["granted"] == ["users:write"]
    assert entry.metadata["revoked"] == []


def test_permission_denied_writes_audit_event() -> None:
    db = _make_db()
    _seed_admin(
        db,
        username="readonly",
        password="ReadOnlyPass123!",
        role_name="Viewer",
        permissions=["users:read"],
    )
    client = _client(db)
    headers = _headers(_login(client, "readonly", "ReadOnlyPass123!")["access_token"])

    res = client.post(
        "/api/v1/users",
        json={
            "username": "blocked",
            "email": "blocked@test.local",
            "first_name": "B",
            "last_name": "User",
            "initial_password": "StrongNewPass123!",
            "department": "IT",
            "job_title": "X",
            "description": "x",
        },
        headers=headers,
    )
    assert res.status_code == 403

    denied = [e for e in audit_service._memory if e.action == "PERMISSION_DENIED"]
    assert denied
    assert denied[0].actor == "readonly"
    assert denied[0].result == "failed"


# ---------------------------------------------------------------------------
# Metadata safety
# ---------------------------------------------------------------------------


def test_audit_metadata_never_stores_secrets() -> None:
    record_audit(
        actor="tester",
        action="METADATA_TEST",
        category="Test",
        target_object="thing",
        detail="Wrote token=supersecretvalue to log",
        metadata={
            "password": "do-not-store",
            "refresh_token": "do-not-store-either",
            "note": "password=hunter2 inline",
            "attempts": 3,
        },
    )
    entry = audit_service._memory[0]
    assert entry.metadata is not None
    assert "password" not in entry.metadata
    assert "refresh_token" not in entry.metadata
    assert entry.metadata["attempts"] == 3
    assert "hunter2" not in str(entry.metadata)
    assert "supersecretvalue" not in entry.detail
    assert "[redacted]" in entry.detail


# ---------------------------------------------------------------------------
# Audit list / stats / export
# ---------------------------------------------------------------------------


def test_audit_list_requires_authentication() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    assert client.get("/api/v1/audit-logs").status_code == 401


def test_audit_stats_aggregate_events() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)

    client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "WrongPass123!"},
    )
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.get("/api/v1/audit-logs/stats?days=30", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["failed_logins"] >= 1
    assert body["total_events"] >= 2
    assert "Authentication" in body["by_category"]


def test_audit_export_csv_requires_export_permission() -> None:
    db = _make_db()
    _seed_admin(
        db,
        username="viewer",
        password="ViewerPass123!",
        role_name="Audit Viewer",
        permissions=["audit:read"],
    )
    _seed_admin(db, username="superadmin", password="StrongPass123!")
    client = _client(db)
    headers = _headers(_login(client, "viewer", "ViewerPass123!")["access_token"])

    res = client.get("/api/v1/audit-logs/export?format=csv", headers=headers)
    assert res.status_code == 403


def test_audit_export_csv_and_json() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    csv_res = client.get("/api/v1/audit-logs/export?format=csv", headers=headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers["content-type"]
    assert "audit-logs-" in csv_res.headers["content-disposition"]
    text = csv_res.text
    assert "timestamp,actor,actor_id,action" in text
    assert "ADMIN_LOGIN_SUCCEEDED" in text

    json_res = client.get("/api/v1/audit-logs/export?format=json", headers=headers)
    assert json_res.status_code == 200
    payload = json_res.json()
    assert any(item["action"] == "ADMIN_LOGIN_SUCCEEDED" for item in payload)

    # The exports themselves are recorded.
    assert _actions().count("AUDIT_EXPORTED") == 2


def test_audit_export_unauthenticated_returns_401() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    assert client.get("/api/v1/audit-logs/export").status_code == 401


# ---------------------------------------------------------------------------
# Security policies
# ---------------------------------------------------------------------------


def test_policy_get_returns_application_defaults() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.get("/api/v1/security-policies", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["source"] == "application"
    assert body["ad_enabled"] is False
    assert body["modifiable"] is True
    assert body["min_password_length"] == 12
    assert body["lockout_threshold"] == 5
    assert body["domain_policy"]["status"] == "not_configured"


def test_policy_update_requires_confirmation() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.put(
        "/api/v1/security-policies",
        json={"min_password_length": 14, "reason": "Hardening baseline"},
        headers=headers,
    )
    assert res.status_code == 422


def test_policy_update_applies_and_audits_changes() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.put(
        "/api/v1/security-policies",
        json={
            "confirm": True,
            "reason": "Align with corporate baseline v2",
            "min_password_length": 14,
            "lockout_threshold": 3,
        },
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["min_password_length"] == 14
    assert body["lockout_threshold"] == 3
    assert body["updated_by"] == "superadmin"

    entry = next(
        e for e in audit_service._memory if e.action == "SECURITY_POLICY_CHANGED"
    )
    assert entry.actor == "superadmin"
    assert entry.metadata is not None
    assert entry.metadata["reason"] == "Align with corporate baseline v2"
    assert entry.metadata["changes"]["min_password_length"] == {"old": 12, "new": 14}
    assert entry.metadata["changes"]["lockout_threshold"] == {"old": 5, "new": 3}


def test_policy_update_requires_write_permission() -> None:
    db = _make_db()
    _seed_admin(
        db,
        username="policyviewer",
        password="PolicyView123!",
        role_name="Policy Viewer",
        permissions=["policies:read"],
    )
    client = _client(db)
    headers = _headers(_login(client, "policyviewer", "PolicyView123!")["access_token"])

    read_res = client.get("/api/v1/security-policies", headers=headers)
    assert read_res.status_code == 200

    put_res = client.put(
        "/api/v1/security-policies",
        json={"confirm": True, "reason": "Try change", "min_password_length": 16},
        headers=headers,
    )
    assert put_res.status_code == 403
    assert "PERMISSION_DENIED" in _actions()


def test_policy_update_refused_in_ad_mode() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db, ad_enabled=True)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.put(
        "/api/v1/security-policies",
        json={"confirm": True, "reason": "Try domain change", "min_password_length": 14},
        headers=headers,
    )
    assert res.status_code == 409, res.text
    assert "Group Policy Management" in res.json()["detail"]
    assert "SECURITY_POLICY_CHANGE_REFUSED" in _actions()


def test_policy_get_in_ad_mode_marks_domain_source_readonly() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db, ad_enabled=True)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.get("/api/v1/security-policies", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["source"] == "domain"
    assert body["ad_enabled"] is True
    assert body["modifiable"] is False
    # No real DC at 127.0.0.1:636 in tests — status must honestly not be "ok".
    assert body["domain_policy"]["status"] in {"unreachable", "misconfigured"}


def test_inactive_accounts_report_shape() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    # A freshly created demo user never logged on -> reported as inactive.
    created = client.post(
        "/api/v1/users",
        json={
            "username": "dormant",
            "email": "dormant@test.local",
            "first_name": "Dor",
            "last_name": "Mant",
            "initial_password": "StrongNewPass123!",
            "department": "IT",
            "job_title": "Temp",
            "description": "Never logs on",
        },
        headers=headers,
    )
    assert created.status_code == 201

    res = client.get(
        "/api/v1/security-policies/reports/inactive-accounts", headers=headers
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["threshold_days"] == 45
    usernames = [item["username"] for item in body["items"]]
    assert "dormant" in usernames


def test_privileged_accounts_report_shape() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    headers = _headers(_login(client, "superadmin", "StrongPass123!")["access_token"])

    res = client.get(
        "/api/v1/security-policies/reports/privileged-accounts", headers=headers
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["monitoring_enabled"] is True
    assert body["review_interval_days"] == 90
    assert isinstance(body["items"], list)


def test_policies_endpoints_require_authentication() -> None:
    db = _make_db()
    _seed_admin(db)
    client = _client(db)
    assert client.get("/api/v1/security-policies").status_code == 401
    assert (
        client.get("/api/v1/security-policies/reports/inactive-accounts").status_code
        == 401
    )
