"""Tests for Group Management, Membership CRUD, and Department/OU mapping."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import AppEnvironment, Settings, get_settings
from app.main import create_app
from app.middleware.rbac import get_current_admin
from app.models.admin import AdminUser
from app.services.groups import _demo_group_service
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
def reset_demo_stores() -> None:
    _demo_user_service.reset()
    _demo_group_service.reset()


def _client(app_env: AppEnvironment = AppEnvironment.DEMO) -> TestClient:
    if app_env == AppEnvironment.PRODUCTION:
        settings = Settings(
            _env_file=None,
            app_env=AppEnvironment.PRODUCTION,
            app_secret_key="9f8e7d6c5b4a3928172635445566778899aabbccddeeff001122334455667788",
            database_url="postgresql+psycopg://svc:real_secret_pw@postgres:5432/oriftech",
            cors_origins="https://ad-manager.oriftech.internal",
            ad_base_dn="DC=corp,DC=oriftech,DC=internal",
            ad_use_ssl=True,
            ad_verify_ssl=True,
        )
    else:
        settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)

    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    app.dependency_overrides[get_current_admin] = _mock_admin
    return TestClient(app)


def test_list_create_edit_and_membership_for_groups() -> None:
    client = _client(AppEnvironment.DEMO)

    # List & filter
    res = client.get("/api/v1/groups?group_type=Security&classification=Privileged")
    assert res.status_code == 200
    body = res.json()
    assert body["demo_mode"] is True
    assert body["total"] >= 2
    assert all(item["group_type"] == "Security" for item in body["items"])
    assert all(
        item["security_classification"] == "Privileged" for item in body["items"]
    )

    # Create group
    created = client.post(
        "/api/v1/groups",
        json={
            "name": "SG-Marketing-CMS-Editors",
            "description": "CMS editors for corporate website",
            "group_type": "Security",
            "scope": "Global",
            "security_classification": "RBAC Access",
            "managed_by": "k.yusupova",
        },
    )
    assert created.status_code == 201
    group_id = created.json()["group"]["id"]
    assert created.json()["ad_synced"] is False

    # Duplicate group returns 409
    dup = client.post(
        "/api/v1/groups",
        json={
            "name": "sg-marketing-cms-editors",
            "description": "Duplicate",
            "group_type": "Security",
            "scope": "Global",
            "security_classification": "RBAC Access",
        },
    )
    assert dup.status_code == 409

    # Edit group description
    edited = client.patch(
        f"/api/v1/groups/{group_id}",
        json={"description": "Updated CMS publishing security group"},
    )
    assert edited.status_code == 200
    assert (
        edited.json()["group"]["description"]
        == "Updated CMS publishing security group"
    )

    # Add user to group
    added = client.post(
        f"/api/v1/groups/{group_id}/members",
        json={"user_id": "usr-010"},
    )
    assert added.status_code == 200
    assert added.json()["group"]["member_count"] == 1

    # Verify group details & user details stay in sync
    detail = client.get(f"/api/v1/groups/{group_id}")
    assert detail.status_code == 200
    assert [m["id"] for m in detail.json()["members"]] == ["usr-010"]

    user_detail = client.get("/api/v1/users/usr-010")
    assert user_detail.status_code == 200
    assert any(g["id"] == group_id for g in user_detail.json()["groups"])

    # Remove user from group
    removed = client.delete(f"/api/v1/groups/{group_id}/members/usr-010")
    assert removed.status_code == 200
    assert removed.json()["group"]["member_count"] == 0


def test_departments_and_ou_hierarchy_in_demo_and_production() -> None:
    demo_client = _client(AppEnvironment.DEMO)
    res = demo_client.get("/api/v1/departments")
    assert res.status_code == 200
    data = res.json()

    assert data["demo_mode"] is True
    assert data["ad_ou_discovery_status"] == "demo_preview"
    assert [d["name"] for d in data["items"]] == [
        "Administration",
        "IT Department",
        "Finance",
        "HR Department",
        "Marketing",
    ]
    assert data["ou_hierarchy"]["ou_name"] == "ORIFTECH"
    assert [c["ou_name"] for c in data["ou_hierarchy"]["children"]] == [
        "Administration",
        "IT",
        "Finance",
        "HR",
        "Marketing",
    ]
    assert data["total_users"] == 12

    # Production mode separates real AD OU mapping and blocks demo group mutations
    prod_client = _client(AppEnvironment.PRODUCTION)
    prod_depts = prod_client.get("/api/v1/departments")
    assert prod_depts.status_code == 200
    prod_body = prod_depts.json()
    assert prod_body["demo_mode"] is False
    assert prod_body["ad_ou_discovery_status"] == "not_configured"
    assert prod_body["total_users"] == 0
    assert (
        prod_body["ou_hierarchy"]["distinguished_name"]
        == "OU=ORIFTECH,DC=corp,DC=oriftech,DC=internal"
    )

    prod_groups = prod_client.get("/api/v1/groups")
    assert prod_groups.status_code == 501
