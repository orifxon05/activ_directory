"""Tests for authentication endpoints and RBAC enforcement."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.config import AppEnvironment, Settings, get_settings
from app.db.base import Base
from app.db.session import get_db
from app.main import create_app
from app.models.admin import AdminRole, AdminRolePermission, AdminUser, Permission
from app.services.auth import PasswordService
from app.services.users import _demo_user_service


@pytest.fixture(autouse=True)
def reset_demo_users() -> None:
    _demo_user_service.reset()


_HASH_CACHE: dict[str, str] = {}


def _cached_hash(password: str) -> str:
    if password not in _HASH_CACHE:
        _HASH_CACHE[password] = PasswordService.hash_password(password)
    return _HASH_CACHE[password]


def _make_engine() -> Session:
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

    if permissions is None:
        permissions = [
            "users:read", "users:write",
            "groups:read", "groups:write",
            "departments:read",
            "dashboard:read",
            "audit:read",
            "roles:read", "roles:write",
        ]

    for code in permissions:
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


def _client_with_db(db: Session) -> TestClient:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.DEMO,
        app_secret_key="test-secret-key-for-unit-tests-only-32chars!",
    )
    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_db] = lambda: db
    return TestClient(app)


def test_login_with_valid_credentials_returns_tokens() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "StrongPass123!"},
    )
    assert res.status_code == 200
    body = res.json()
    assert "access_token" in body
    assert "refresh_token" in body
    assert body["token_type"] == "Bearer"
    assert body["user"]["username"] == "superadmin"
    assert "users:read" in body["user"]["permissions"]


def test_login_with_wrong_password_returns_401() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "WrongPassword!"},
    )
    assert res.status_code == 401


def test_login_with_unknown_user_returns_401() -> None:
    db = _make_engine()
    client = _client_with_db(db)

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "nonexistent", "password": "Whatever123!"},
    )
    assert res.status_code == 401


def test_account_locks_after_failed_attempts() -> None:
    db = _make_engine()
    _seed_admin(db, password="CorrectPass123!")
    client = _client_with_db(db)

    for _ in range(5):
        res = client.post(
            "/api/v1/auth/login",
            json={"username": "superadmin", "password": "BadPass123!"},
        )
        assert res.status_code == 401

    res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "CorrectPass123!"},
    )
    assert res.status_code == 403


def test_refresh_token_rotates_and_returns_new_pair() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "StrongPass123!"},
    )
    assert login_res.status_code == 200
    refresh_token = login_res.json()["refresh_token"]

    refresh_res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refresh_res.status_code == 200
    body = refresh_res.json()
    assert "access_token" in body
    assert body["refresh_token"] != refresh_token


def test_old_refresh_token_rejected_after_rotation() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "StrongPass123!"},
    )
    old_refresh = login_res.json()["refresh_token"]

    client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )

    res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": old_refresh},
    )
    assert res.status_code == 401


def test_logout_revokes_session() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "StrongPass123!"},
    )
    refresh_token = login_res.json()["refresh_token"]

    logout_res = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": refresh_token},
    )
    assert logout_res.status_code == 204

    refresh_res = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": refresh_token},
    )
    assert refresh_res.status_code == 401


def test_me_endpoint_returns_current_admin() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "superadmin", "password": "StrongPass123!"},
    )
    access_token = login_res.json()["access_token"]

    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    assert res.status_code == 200
    assert res.json()["username"] == "superadmin"


def test_unauthenticated_request_to_users_returns_401() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    res = client.get("/api/v1/users")
    assert res.status_code == 401


def test_invalid_token_returns_401() -> None:
    db = _make_engine()
    _seed_admin(db)
    client = _client_with_db(db)

    res = client.get(
        "/api/v1/users",
        headers={"Authorization": "Bearer invalid-token-here"},
    )
    assert res.status_code == 401


def test_user_without_write_permission_gets_403_on_create() -> None:
    db = _make_engine()
    _seed_admin(
        db,
        username="readonly",
        password="ReadOnlyPass123!",
        role_name="Viewer",
        permissions=["users:read"],
    )
    client = _client_with_db(db)

    login_res = client.post(
        "/api/v1/auth/login",
        json={"username": "readonly", "password": "ReadOnlyPass123!"},
    )
    assert login_res.status_code == 200
    access_token = login_res.json()["access_token"]

    headers = {"Authorization": f"Bearer {access_token}"}

    list_res = client.get("/api/v1/users", headers=headers)
    assert list_res.status_code == 200

    create_res = client.post(
        "/api/v1/users",
        json={
            "username": "newuser",
            "email": "new@test.local",
            "first_name": "New",
            "last_name": "User",
            "password": "StrongNewPass123!",
            "department": "IT",
        },
        headers=headers,
    )
    assert create_res.status_code == 403


def test_password_hashing_is_argon2id() -> None:
    hashed = PasswordService.hash_password("MySecurePassword123!")
    assert hashed.startswith("$argon2id$")
    assert PasswordService.verify_password("MySecurePassword123!", hashed)
    assert not PasswordService.verify_password("WrongPassword", hashed)
