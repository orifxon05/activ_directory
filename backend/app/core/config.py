"""Application configuration loaded exclusively from environment variables."""

from __future__ import annotations

import json
from enum import StrEnum
from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class AppEnvironment(StrEnum):
    """Supported runtime deployment profiles."""

    DEMO = "demo"
    PRODUCTION = "production"


_PLACEHOLDER_PREFIXES = ("CHANGE_ME", "REPLACE_WITH")


class Settings(BaseSettings):
    """Strongly typed configuration for ORIFTECH AD Manager backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = Field(default="ORIFTECH AD Manager API")
    app_version: str = Field(default="0.1.0")
    app_env: AppEnvironment = Field(default=AppEnvironment.DEMO)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = Field(
        default="INFO"
    )

    app_secret_key: SecretStr | None = Field(default=None)
    database_url: SecretStr | None = Field(default=None)
    cors_origins: str = Field(default="http://localhost:3000")

    # Active Directory Domain Services (real ldap3 settings)
    # New canonical names:
    ad_enabled: bool = Field(default=False)
    ad_mode: Literal["demo", "production"] = Field(default="demo")
    ad_server: str | None = Field(default=None)
    ad_domain: str | None = Field(default=None)
    ad_bind_user: str | None = Field(default=None)

    # Legacy names (kept for backward compatibility)
    ad_server_url: str | None = Field(default=None)
    ad_port: int = Field(default=636, ge=1, le=65535)
    ad_use_ssl: bool = Field(default=True)
    ad_verify_ssl: bool = Field(default=True)
    ad_ca_cert_path: str | None = Field(default=None)
    ad_base_dn: str | None = Field(default=None)
    ad_bind_dn: str | None = Field(default=None)
    ad_bind_password: SecretStr | None = Field(default=None)
    ad_timeout_seconds: int = Field(default=10, ge=1, le=60)

    @property
    def cors_origins_list(self) -> list[str]:
        """Parse CORS_ORIGINS from comma-separated string or JSON array."""
        raw = self.cors_origins.strip()
        if not raw:
            return []
        if raw.startswith("["):
            parsed = json.loads(raw)
            if isinstance(parsed, list):
                return [str(item).strip() for item in parsed if str(item).strip()]
        return [origin.strip() for origin in raw.split(",") if origin.strip()]

    @property
    def is_production(self) -> bool:
        """Return True when running with the production profile."""
        return self.app_env == AppEnvironment.PRODUCTION

    @property
    def ad_server_resolved(self) -> str | None:
        """Resolve AD server address from canonical or legacy field."""
        if self.ad_server and self.ad_server.strip():
            return self.ad_server.strip()
        if self.ad_server_url and self.ad_server_url.strip():
            return self.ad_server_url.strip()
        return None

    @property
    def ad_bind_dn_resolved(self) -> str | None:
        """Resolve AD bind DN from canonical user or legacy DN field."""
        if self.ad_bind_user and self.ad_bind_user.strip():
            return self.ad_bind_user.strip()
        if self.ad_bind_dn and self.ad_bind_dn.strip():
            return self.ad_bind_dn.strip()
        return None

    @property
    def ad_is_configured(self) -> bool:
        """Return True when AD is enabled and a server is configured."""
        if not self.ad_enabled:
            return False
        return bool(self.ad_server_resolved and self.ad_server_resolved.strip())

    @property
    def ad_is_enabled(self) -> bool:
        """Return True when AD integration is explicitly enabled."""
        return bool(self.ad_enabled)

    @model_validator(mode="after")
    def validate_production_constraints(self) -> Settings:
        """Enforce strict enterprise security requirements in production mode."""
        if self.app_env != AppEnvironment.PRODUCTION:
            return self

        secret_val = self.app_secret_key.get_secret_value() if self.app_secret_key else ""
        if len(secret_val) < 32 or secret_val.startswith(_PLACEHOLDER_PREFIXES):
            raise ValueError(
                "APP_SECRET_KEY must be at least 32 non-placeholder characters in production."
            )

        db_val = self.database_url.get_secret_value() if self.database_url else ""
        if not db_val or any(prefix in db_val for prefix in _PLACEHOLDER_PREFIXES):
            raise ValueError(
                "DATABASE_URL must be configured with real credentials in production."
            )

        if "*" in self.cors_origins_list:
            raise ValueError("Wildcard '*' CORS_ORIGINS is forbidden in production.")

        if not self.ad_use_ssl:
            raise ValueError("AD_USE_SSL=true (LDAPS) is mandatory in production.")

        if not self.ad_verify_ssl:
            raise ValueError("AD_VERIFY_SSL=true is mandatory in production.")

        if self.ad_enabled and not self.ad_server_resolved:
            raise ValueError("AD_SERVER must be configured when AD_ENABLED=true in production.")

        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
