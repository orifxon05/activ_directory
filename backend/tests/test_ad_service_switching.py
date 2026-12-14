"""Tests for service-layer switching between demo store and real Active Directory."""

from __future__ import annotations

from fastapi import HTTPException, status

from app.core.config import AppEnvironment, Settings
from app.integrations.ad.directory import (
    ActiveDirectoryGroupService,
    ActiveDirectoryUserService,
)
from app.services.groups import get_group_directory_service
from app.services.users import get_user_directory_service


def _settings(ad_server_url: str | None, app_env: AppEnvironment = AppEnvironment.DEMO) -> Settings:
    kwargs: dict = {
        "_env_file": None,
        "app_env": app_env,
        "ad_enabled": ad_server_url is not None,
        "ad_mode": "production" if app_env == AppEnvironment.PRODUCTION else "demo",
        "ad_server": ad_server_url,
    }
    if app_env == AppEnvironment.PRODUCTION:
        kwargs.update(
            app_secret_key="9f8e7d6c5b4a3928172635445566778899aabbccddeeff001122334455667788",
            database_url="postgresql+psycopg://svc:real_secret_pw@postgres:5432/oriftech",
            cors_origins="https://ad-manager.oriftech.internal",
            ad_use_ssl=True,
            ad_verify_ssl=True,
        )
    return Settings(**kwargs)


def test_user_service_returns_ad_service_when_ad_configured() -> None:
    settings = _settings("ldaps://dc01.example.internal")
    service = get_user_directory_service(settings)
    assert isinstance(service, ActiveDirectoryUserService)


def test_user_service_returns_demo_service_when_ad_not_configured_in_demo() -> None:
    settings = _settings(None, app_env=AppEnvironment.DEMO)
    from app.services.users import _demo_user_service

    service = get_user_directory_service(settings)
    assert service is _demo_user_service


def test_user_service_raises_501_in_production_without_ad() -> None:
    settings = _settings(None, app_env=AppEnvironment.PRODUCTION)
    try:
        get_user_directory_service(settings)
        raise AssertionError("Expected HTTPException")
    except HTTPException as exc:
        assert exc.status_code == status.HTTP_501_NOT_IMPLEMENTED


def test_group_service_returns_ad_service_when_ad_configured() -> None:
    settings = _settings("ldaps://dc01.example.internal")
    service = get_group_directory_service(settings)
    assert isinstance(service, ActiveDirectoryGroupService)


def test_group_service_returns_demo_service_when_ad_not_configured_in_demo() -> None:
    settings = _settings(None, app_env=AppEnvironment.DEMO)
    from app.services.groups import _demo_group_service

    service = get_group_directory_service(settings)
    assert service is _demo_group_service


def test_group_service_raises_501_in_production_without_ad() -> None:
    settings = _settings(None, app_env=AppEnvironment.PRODUCTION)
    try:
        get_group_directory_service(settings)
        raise AssertionError("Expected HTTPException")
    except HTTPException as exc:
        assert exc.status_code == status.HTTP_501_NOT_IMPLEMENTED
