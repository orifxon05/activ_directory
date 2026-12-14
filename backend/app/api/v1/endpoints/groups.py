"""Group Management API endpoints (Demo Store / Future AD DS Integration)."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.config import Settings, get_settings
from app.middleware.rbac import require_permission
from app.models.admin import AdminUser
from app.schemas.groups import (
    GroupCreateRequest,
    GroupDetailResponse,
    GroupListResponse,
    GroupMemberAddRequest,
    GroupMutationResponse,
    GroupScope,
    GroupSortField,
    GroupType,
    GroupUpdateRequest,
    SecurityClassification,
    SortOrder,
)
from app.services.groups import get_group_directory_service

router = APIRouter(prefix="/groups", tags=["Groups"])
SettingsDep = Annotated[Settings, Depends(get_settings)]
WriteAdminDep = Annotated[AdminUser, Depends(require_permission("groups:write"))]


@router.get(
    "",
    response_model=GroupListResponse,
    summary="List security and distribution groups",
    dependencies=[Depends(require_permission("groups:read"))],
)
def list_groups(
    settings: SettingsDep,
    search: Annotated[str | None, Query(max_length=120)] = None,
    group_type: Annotated[GroupType | None, Query()] = None,
    classification: Annotated[SecurityClassification | None, Query()] = None,
    scope: Annotated[GroupScope | None, Query()] = None,
    sort_by: Annotated[GroupSortField, Query()] = "name",
    sort_order: Annotated[SortOrder, Query()] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
) -> GroupListResponse:
    service = get_group_directory_service(settings)
    return service.list_groups(
        search=search,
        group_type=group_type,
        classification=classification,
        scope=scope,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.post(
    "",
    response_model=GroupMutationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new group in the demo directory store",
)
def create_group(
    payload: GroupCreateRequest,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> GroupMutationResponse:
    service = get_group_directory_service(settings)
    return service.create_group(payload, actor=current_admin.username)


@router.get(
    "/{group_id}",
    response_model=GroupDetailResponse,
    summary="Get group details and membership listing",
    dependencies=[Depends(require_permission("groups:read"))],
)
def get_group(
    group_id: str,
    settings: SettingsDep,
) -> GroupDetailResponse:
    service = get_group_directory_service(settings)
    return service.get_group(group_id)


@router.patch(
    "/{group_id}",
    response_model=GroupMutationResponse,
    summary="Edit group description",
)
def update_group(
    group_id: str,
    payload: GroupUpdateRequest,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> GroupMutationResponse:
    service = get_group_directory_service(settings)
    return service.update_group(group_id, payload, actor=current_admin.username)


@router.post(
    "/{group_id}/members",
    response_model=GroupMutationResponse,
    summary="Add user to group",
)
def add_group_member(
    group_id: str,
    payload: GroupMemberAddRequest,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> GroupMutationResponse:
    service = get_group_directory_service(settings)
    return service.add_member(
        group_id, payload.user_id, actor=current_admin.username
    )


@router.delete(
    "/{group_id}/members/{user_id}",
    response_model=GroupMutationResponse,
    summary="Remove user from group",
)
def remove_group_member(
    group_id: str,
    user_id: str,
    settings: SettingsDep,
    current_admin: WriteAdminDep,
) -> GroupMutationResponse:
    service = get_group_directory_service(settings)
    return service.remove_member(
        group_id, user_id, actor=current_admin.username
    )
