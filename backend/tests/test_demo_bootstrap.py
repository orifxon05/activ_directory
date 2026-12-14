"""Tests for the idempotent demo showcase bootstrapper."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.core.config import AppEnvironment, Settings, get_settings
from app.db.session import _create_engine_for_url
from app.main import create_app
from app.utils.demo_bootstrap import bootstrap_demo_database


def test_demo_bootstrap_creates_superadmin_and_allows_login(tmp_path: Path) -> None:
    db_file = tmp_path / "showcase.db"
    db_url = f"sqlite:///{db_file.as_posix()}"
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.DEMO,
        app_secret_key="a" * 64,
        database_url=db_url,
    )

    first = bootstrap_demo_database(
        settings=settings,
        admin_password="ShowcasePass!2026",
    )
    assert first["status"] == "created"
    assert first["username"] == "superadmin"

    # Running a second time is idempotent
    second = bootstrap_demo_database(
        settings=settings,
        admin_password="ShowcasePass!2026",
    )
    assert second["status"] == "existing"

    # Verify the bootstrapped superadmin can actually log in and reach /api/dashboard
    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    client = TestClient(app)

    login = client.post(
        "/api/auth/login",
        json={"username": "superadmin", "password": "ShowcasePass!2026"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]

    dash = client.get(
        "/api/dashboard",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert dash.status_code == 200
    assert dash.json()["total_users"] >= 12

    _create_engine_for_url.cache_clear()


def test_demo_bootstrap_refuses_production_mode() -> None:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.PRODUCTION,
        app_secret_key="9f8e7d6c5b4a3928172635445566778899aabbccddeeff001122334455667788",
        database_url="postgresql+psycopg://svc:real_secret_pw@postgres:5432/oriftech",
        cors_origins="https://ad-manager.oriftech.internal",
        ad_use_ssl=True,
        ad_verify_ssl=True,
    )
    with pytest.raises(RuntimeError, match="APP_ENV=demo"):
        bootstrap_demo_database(settings=settings, admin_password="ShowcasePass!2026")
