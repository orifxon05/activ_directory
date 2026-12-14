"""Dashboard overview aggregation endpoint."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.middleware.rbac import require_permission
from app.schemas.platform import DashboardResponse
from app.services.dashboard import build_dashboard

router = APIRouter(tags=["Dashboard"])
SettingsDep = Annotated[Settings, Depends(get_settings)]


@router.get(
    "/dashboard",
    response_model=DashboardResponse,
    summary="Get IAM overview dashboard metrics",
    dependencies=[Depends(require_permission("dashboard:read"))],
)
def get_dashboard(settings: SettingsDep) -> DashboardResponse:
    """Return directory KPIs, department breakdown, and recent audit/login events."""
    return build_dashboard(settings)
