"""Department Management and Organizational Unit (OU) hierarchy endpoints."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.middleware.rbac import require_permission
from app.schemas.departments import DepartmentListResponse
from app.services.departments import list_departments_and_ous

router = APIRouter(prefix="/departments", tags=["Departments & OUs"])
SettingsDep = Annotated[Settings, Depends(get_settings)]


@router.get(
    "",
    response_model=DepartmentListResponse,
    summary="List corporate departments and ORIFTECH Organizational Unit hierarchy",
    dependencies=[Depends(require_permission("departments:read"))],
)
def get_departments(settings: SettingsDep) -> DepartmentListResponse:
    return list_departments_and_ous(settings)
