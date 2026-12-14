"""Tests for health check endpoints, security headers, and real AD probe guards."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.config import AppEnvironment, Settings, get_settings
from app.db.session import DatabaseHealthResult
from app.integrations.ad.client import ActiveDirectoryClient
from app.main import create_app


def _build_test_client(settings: Settings) -> TestClient:
    app = create_app(settings_override=settings)
    app.dependency_overrides[get_settings] = lambda: settings
    return TestClient(app)


def test_liveness_endpoint_returns_alive_and_security_headers() -> None:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)
    client = _build_test_client(settings)

    response = client.get("/api/v1/health/live")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "alive"
    assert payload["environment"] == "demo"
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"


def test_readiness_returns_503_when_database_not_configured() -> None:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO, database_url=None)
    client = _build_test_client(settings)

    response = client.get("/api/v1/health/ready")
    assert response.status_code == 503
    payload = response.json()
    assert payload["status"] == "unhealthy"
    assert payload["database"]["status"] == "not_configured"
    assert payload["active_directory"]["status"] == "not_configured"


def test_readiness_returns_200_when_database_is_healthy(monkeypatch) -> None:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)
    monkeypatch.setattr(
        "app.api.v1.endpoints.health.check_database_health",
        lambda _cfg: DatabaseHealthResult(
            status="healthy",
            configured=True,
            latency_ms=1.25,
            detail="PostgreSQL connection verified.",
        ),
    )
    client = _build_test_client(settings)

    response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"]["status"] == "healthy"
    assert payload["active_directory"]["status"] == "not_configured"


def test_system_status_does_not_leak_secrets() -> None:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.DEMO,
        app_secret_key="super-secret-value-that-must-never-leak",
        ad_bind_password="ad-secret-password",
    )
    client = _build_test_client(settings)

    response = client.get("/api/v1/system/status")
    assert response.status_code == 200
    body_text = response.text
    assert "super-secret-value" not in body_text
    assert "ad-secret-password" not in body_text
    assert response.json()["foundation_ready"] is True


def test_ad_client_never_fakes_connection_when_unconfigured() -> None:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)
    result = ActiveDirectoryClient(settings).probe_health()
    assert result.status == "not_configured"
    assert result.configured is False


def test_ad_client_detects_partial_bind_credentials() -> None:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.DEMO,
        ad_enabled=True,
        ad_server_url="ldaps://dc01.example.internal",
        ad_bind_dn="CN=svc-ad,DC=example,DC=internal",
        ad_bind_password=None,
    )
    result = ActiveDirectoryClient(settings).probe_health()
    assert result.status == "misconfigured"
    assert result.configured is True
