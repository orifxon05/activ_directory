"""User Management API endpoints (Demo Store / Future AD DS Integration)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.config import Settings, get_settings
from app.middleware.rbac import require_permission
from app.models.admin import AdminUser
from app.schemas.users import (
    AccountStatus,
    SortOrder,
    UserCreateRequest,
    UserDetailResponse,
    UserListResponse,
    UserMutationResponse,
    UserSortField,
    UserUpdateRequest,
)
from app.services.users import get_user_directory_service

router = APIRouter(prefix="/users", tags=["Users"])
SettingsDep = Annotated[Settings, Depends(get_settings)]
WriteAdminDep = Annotated[AdminUser, Depends(require_permission("users:write"))]


@router.get(
    "",
    response_model=UserListResponse,
    summary="List corporate users (paginated, filtered, sorted)",
    dependencies=[Depends(require_permission("users:read"))],
)
def list_users(
    settings: SettingsDep,
    search: Annotated[str | None, Query(max_length=120)] = None,
    department: Annotated[str | None, Query(max_length=100)] = None,
    account_status: Annotated[AccountStatus | None, Query(alias="status")] = None,
    sort_by: Annotated[UserSortField, Query()] = "full_name",
    sort_order: Annotated[SortOrder, Query()] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
) -> UserListResponse:
    service = get_user_directory_service(settings)
    return service.list_users(
        search=search,
        department=department,
        account_status=account_status,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=UserMutationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create user (Demo Store only; does not write to Active Directory)",
)
def create_user(
    payload: UserCreateRequest,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> UserMutationResponse:
    service = get_user_directory_service(settings)
    return service.create_user(payload, actor=current_admin.username)


@router.get(
    "/{user_id}",
    response_model=UserDetailResponse,
    summary="Get user details, group memberships, and activity history",
    dependencies=[Depends(require_permission("users:read"))],
)
def get_user(
    user_id: str,
    settings: SettingsDep,
) -> UserDetailResponse:
    service = get_user_directory_service(settings)
    return service.get_user(user_id)


@router.patch(
    "/{user_id}",
    response_model=UserMutationResponse,
    summary="Update user profile attributes",
)
def update_user(
    user_id: str,
    payload: UserUpdateRequest,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> UserMutationResponse:
    service = get_user_directory_service(settings)
    return service.update_user(user_id, payload, actor=current_admin.username)


@router.post(
    "/{user_id}/disable",
    response_model=UserMutationResponse,
    summary="Disable user account",
)
def disable_user(
    user_id: str,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> UserMutationResponse:
    service = get_user_directory_service(settings)
    return service.set_account_status(
        user_id, "disabled", actor=current_admin.username
    )


@router.post(
    "/{user_id}/enable",
    response_model=UserMutationResponse,
    summary="Enable user account",
)
def enable_user(
    user_id: str,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> UserMutationResponse:
    service = get_user_directory_service(settings)
    return service.set_account_status(
        user_id, "active", actor=current_admin.username
    )
