"""Tests for User Management API endpoints, validation, and password safety."""

from __future__ import annotations

import logging
import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import AppEnvironment, Settings, get_settings
from app.main import create_app
from app.middleware.rbac import get_current_admin
from app.models.admin import AdminUser
from app.services.users import _demo_user_service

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


@pytest.fixture(autouse=True)
def reset_demo_users() -> None:
    _demo_user_service.reset()


def _client_for_env(app_env: AppEnvironment = AppEnvironment.DEMO) -> TestClient:
    if app_env == AppEnvironment.PRODUCTION:
        settings = Settings(
            _env_file=None,
            app_env=AppEnvironment.PRODUCTION,
            app_secret_key="9f8e7d6c5b4a3928172635445566778899aabbccddeeff001122334455667788",
            database_url="postgresql+psycopg://svc:real_secret_pw@postgres:5432/oriftech",
            cors_origins="https://ad-manager.oriftech.internal",
            ad_use_ssl=True,
            ad_verify_ssl=True,
        )
    else:
        settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)

    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_current_admin] = _mock_admin
    return TestClient(app)


def test_list_users_supports_pagination_search_filter_and_sort() -> None:
    client = _client_for_env(AppEnvironment.DEMO)

    res = client.get("/api/v1/users?page=1&page_size=5&sort_by=username&sort_order=asc")
    assert res.status_code == 200
    body = res.json()
    assert body["demo_mode"] is True
    assert len(body["items"]) == 5
    assert body["total"] >= 12
    assert body["total_pages"] >= 3
    assert body["items"][0]["ad_synced"] is False
    assert "Not AD" in body["items"][0]["account_source"]

    # Search by username
    search_res = client.get("/api/v1/users?search=s.alimov")
    assert search_res.status_code == 200
    assert search_res.json()["total"] == 1
    assert search_res.json()["items"][0]["username"] == "s.alimov"

    # Filter by status
    disabled_res = client.get("/api/v1/users?status=disabled")
    assert disabled_res.status_code == 200
    assert all(item["status"] == "disabled" for item in disabled_res.json()["items"])


def test_create_user_validates_and_never_exposes_password(caplog) -> None:
    client = _client_for_env(AppEnvironment.DEMO)
    secret_pw = "Oriftech!Demo#2026"

    with caplog.at_level(logging.INFO):
        res = client.post(
            "/api/v1/users",
            json={
                "first_name": "Bobur",
                "last_name": "Toshmatov",
                "username": "b.toshmatov",
                "email": "b.toshmatov@oriftech.demo",
                "department": "Engineering & Platform",
                "job_title": "Security Engineer",
                "description": "Created in demo test",
                "initial_password": secret_pw,
            },
        )

    assert res.status_code == 201
    payload = res.json()
    assert payload["demo_mode"] is True
    assert payload["ad_synced"] is False
    assert payload["user"]["username"] == "b.toshmatov"
    assert secret_pw not in res.text
    assert secret_pw not in caplog.text

    # Duplicate username returns 409 Conflict
    dup = client.post(
        "/api/v1/users",
        json={
            "first_name": "Bobur",
            "last_name": "Toshmatov",
            "username": "B.Toshmatov",
            "email": "b2@oriftech.demo",
            "department": "Engineering & Platform",
            "job_title": "Security Engineer",
            "description": "",
            "initial_password": secret_pw,
        },
    )
    assert dup.status_code == 409


def test_create_user_rejects_invalid_username_email_and_weak_password() -> None:
    client = _client_for_env(AppEnvironment.DEMO)
    res = client.post(
        "/api/v1/users",
        json={
            "first_name": "Test",
            "last_name": "User",
            "username": "bad user!",
            "email": "not-an-email",
            "department": "Engineering & Platform",
            "job_title": "Engineer",
            "description": "",
            "initial_password": "short",
        },
    )
    assert res.status_code == 422


def test_user_details_edit_disable_and_enable_actions() -> None:
    client = _client_for_env(AppEnvironment.DEMO)

    detail = client.get("/api/v1/users/usr-001")
    assert detail.status_code == 200
    assert detail.json()["username"] == "a.karimov"
    assert len(detail.json()["groups"]) >= 1
    assert len(detail.json()["activity_history"]) >= 1

    edit = client.patch(
        "/api/v1/users/usr-001",
        json={
            "first_name": "Azizbek",
            "last_name": "Karimov",
            "email": "a.karimov@oriftech.demo",
            "department": "Engineering & Platform",
            "job_title": "SVP of Engineering",
            "description": "Updated title",
        },
    )
    assert edit.status_code == 200
    assert edit.json()["user"]["job_title"] == "SVP of Engineering"

    disabled = client.post("/api/v1/users/usr-001/disable")
    assert disabled.status_code == 200
    assert disabled.json()["user"]["status"] == "disabled"

    enabled = client.post("/api/v1/users/usr-001/enable")
    assert enabled.status_code == 200
    assert enabled.json()["user"]["status"] == "active"


def test_production_mode_blocks_demo_user_store() -> None:
    client = _client_for_env(AppEnvironment.PRODUCTION)
    res = client.get("/api/v1/users")
    assert res.status_code == 501
