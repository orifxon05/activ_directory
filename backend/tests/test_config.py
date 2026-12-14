"""Tests for demo vs production environment validation."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import AppEnvironment, Settings


def test_demo_settings_allow_unconfigured_dependencies() -> None:
    settings = Settings(_env_file=None, app_env=AppEnvironment.DEMO)
    assert settings.app_env == AppEnvironment.DEMO
    assert settings.is_production is False
    assert settings.ad_is_configured is False
    assert settings.cors_origins_list == ["http://localhost:3000"]


def test_production_settings_require_strong_secret_and_db() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            app_env=AppEnvironment.PRODUCTION,
            app_secret_key="short",
            database_url="postgresql+psycopg://user:pass@postgres:5432/db",
        )


def test_production_settings_reject_wildcard_cors_and_insecure_ldap() -> None:
    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            app_env=AppEnvironment.PRODUCTION,
            app_secret_key="a" * 40,
            database_url="postgresql+psycopg://user:realpass@postgres:5432/db",
            cors_origins="*",
            ad_use_ssl=True,
            ad_verify_ssl=True,
        )

    with pytest.raises(ValidationError):
        Settings(
            _env_file=None,
            app_env=AppEnvironment.PRODUCTION,
            app_secret_key="a" * 40,
            database_url="postgresql+psycopg://user:realpass@postgres:5432/db",
            cors_origins="https://ad-manager.oriftech.internal",
            ad_use_ssl=False,
            ad_verify_ssl=True,
        )


def test_production_settings_accept_hardened_configuration() -> None:
    settings = Settings(
        _env_file=None,
        app_env=AppEnvironment.PRODUCTION,
        app_secret_key="9f8e7d6c5b4a3928172635445566778899aabbccddeeff001122334455667788",
        database_url="postgresql+psycopg://svc:real_secret_pw@postgres:5432/oriftech",
        cors_origins="https://ad-manager.oriftech.internal",
        ad_use_ssl=True,
        ad_verify_ssl=True,
    )
    assert settings.is_production is True
    assert settings.cors_origins_list == ["https://ad-manager.oriftech.internal"]
