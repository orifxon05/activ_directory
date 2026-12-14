"""Health check and system status response schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class DatabaseComponentHealth(BaseModel):
    """PostgreSQL connectivity status."""

    status: Literal["healthy", "unhealthy", "not_configured"]
    configured: bool
    latency_ms: float | None = None
    detail: str | None = None


class ActiveDirectoryComponentHealth(BaseModel):
    """Active Directory Domain Services connectivity status."""

    status: Literal["healthy", "unreachable", "not_configured", "misconfigured"]
    configured: bool
    tls_enabled: bool
    latency_ms: float | None = None
    detail: str | None = None


class LivenessResponse(BaseModel):
    """Lightweight process liveness response."""

    status: Literal["alive"] = "alive"
    service: str
    version: str
    environment: str
    timestamp: datetime


class HealthSummaryResponse(BaseModel):
    """Comprehensive service health report."""

    status: Literal["healthy", "degraded", "unhealthy"]
    service: str
    version: str
    environment: str
    timestamp: datetime
    database: DatabaseComponentHealth
    active_directory: ActiveDirectoryComponentHealth


class SystemStatusResponse(BaseModel):
    """Non-sensitive runtime capabilities for frontend-backend integration."""

    service: str
    version: str
    environment: str
    database_configured: bool
    active_directory_configured: bool
    ldaps_enforced: bool
    implemented_modules: list[str] = Field(default_factory=list)
    foundation_ready: bool = True
