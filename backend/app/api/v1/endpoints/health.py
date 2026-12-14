"""Health check and foundation status endpoints."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.core.config import Settings, get_settings
from app.db.session import check_database_health
from app.integrations.ad.client import ActiveDirectoryClient
from app.schemas.health import (
    ActiveDirectoryComponentHealth,
    DatabaseComponentHealth,
    HealthSummaryResponse,
    LivenessResponse,
    SystemStatusResponse,
)

router = APIRouter(tags=["Health & System"])
SettingsDep = Annotated[Settings, Depends(get_settings)]


@router.get(
    "/health/live",
    response_model=LivenessResponse,
    summary="Liveness probe",
)
def liveness_check(settings: SettingsDep) -> LivenessResponse:
    """Confirm the FastAPI process is running and responsive."""
    return LivenessResponse(
        status="alive",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env.value,
        timestamp=datetime.now(UTC),
    )


@router.get(
    "/health/ready",
    response_model=HealthSummaryResponse,
    summary="Readiness probe",
)
def readiness_check(
    response: Response,
    settings: SettingsDep,
) -> HealthSummaryResponse:
    """Verify PostgreSQL readiness and report real Active Directory connectivity."""
    db_result = check_database_health(settings)
    ad_result = ActiveDirectoryClient(settings).probe_health()

    if db_result.status != "healthy":
        overall_status = "unhealthy"
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    elif ad_result.status in {"unreachable", "misconfigured"}:
        overall_status = "degraded"
    elif ad_result.status == "not_configured":
        overall_status = "degraded"
    else:
        overall_status = "healthy"

    return HealthSummaryResponse(
        status=overall_status,
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env.value,
        timestamp=datetime.now(UTC),
        database=DatabaseComponentHealth(
            status=db_result.status,  # type: ignore[arg-type]
            configured=db_result.configured,
            latency_ms=db_result.latency_ms,
            detail=db_result.detail,
        ),
        active_directory=ActiveDirectoryComponentHealth(
            status=ad_result.status,  # type: ignore[arg-type]
            configured=ad_result.configured,
            tls_enabled=ad_result.tls_enabled,
            latency_ms=ad_result.latency_ms,
            detail=ad_result.detail,
        ),
    )


@router.get(
    "/health",
    response_model=HealthSummaryResponse,
    summary="Comprehensive platform health",
)
def health_summary(settings: SettingsDep) -> HealthSummaryResponse:
    """Return full platform health without failing HTTP status for unconfigured AD."""
    db_result = check_database_health(settings)
    ad_result = ActiveDirectoryClient(settings).probe_health()

    if db_result.status == "unhealthy":
        overall_status = "unhealthy"
    elif db_result.status == "not_configured" or ad_result.status != "healthy":
        overall_status = "degraded"
    else:
        overall_status = "healthy"

    return HealthSummaryResponse(
        status=overall_status,
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env.value,
        timestamp=datetime.now(UTC),
        database=DatabaseComponentHealth(
            status=db_result.status,  # type: ignore[arg-type]
            configured=db_result.configured,
            latency_ms=db_result.latency_ms,
            detail=db_result.detail,
        ),
        active_directory=ActiveDirectoryComponentHealth(
            status=ad_result.status,  # type: ignore[arg-type]
            configured=ad_result.configured,
            tls_enabled=ad_result.tls_enabled,
            latency_ms=ad_result.latency_ms,
            detail=ad_result.detail,
        ),
    )


@router.get(
    "/system/status",
    response_model=SystemStatusResponse,
    summary="Non-sensitive platform foundation status",
)
def system_status(settings: SettingsDep) -> SystemStatusResponse:
    """Expose safe runtime metadata to the frontend control plane."""
    return SystemStatusResponse(
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env.value,
        database_configured=bool(
            settings.database_url and settings.database_url.get_secret_value().strip()
        ),
        active_directory_configured=settings.ad_is_configured,
        ldaps_enforced=settings.ad_use_ssl and settings.ad_verify_ssl,
        implemented_modules=[],
        foundation_ready=True,
    )
