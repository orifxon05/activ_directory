"""Role and permission management API endpoints."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.middleware.rbac import require_permission
from app.models.admin import AdminRole, AdminRolePermission, AdminUser, Permission
from app.schemas.auth import (
    AdminRoleCreate,
    AdminRoleRead,
    AdminRoleUpdate,
    PermissionCreate,
    PermissionRead,
    RolePermissionAssign,
)
from app.services.audit import record_audit

router = APIRouter(prefix="/roles", tags=["Roles & Permissions"])
DbDep = Annotated[Session, Depends(get_db)]
WriteAdminDep = Annotated[AdminUser, Depends(require_permission("roles:write"))]


def _role_to_read(role: AdminRole) -> AdminRoleRead:
    permission_codes = [link.permission.code for link in role.permission_links]
    return AdminRoleRead(
        id=role.id,
        name=role.name,
        description=role.description,
        is_system=role.is_system,
        permission_codes=permission_codes,
        created_at=role.created_at,
    )


@router.get(
    "/permissions",
    response_model=list[PermissionRead],
    summary="List all available permissions",
    dependencies=[Depends(require_permission("roles:read"))],
)
def list_permissions(db: DbDep) -> list[PermissionRead]:
    perms = db.scalars(select(Permission).order_by(Permission.code)).all()
    return [
        PermissionRead(id=p.id, code=p.code, description=p.description) for p in perms
    ]


@router.post(
    "/permissions",
    response_model=PermissionRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new permission",
)
def create_permission(
    payload: PermissionCreate, db: DbDep, current_admin: WriteAdminDep
) -> PermissionRead:
    existing = db.scalar(select(Permission).where(Permission.code == payload.code))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Permission '{payload.code}' already exists.",
        )
    perm = Permission(code=payload.code, description=payload.description)
    db.add(perm)
    db.flush()
    db.refresh(perm)
    db.commit()
    record_audit(
        actor=current_admin.username,
        action="PERMISSION_CREATED",
        category="Access Control",
        target_object=perm.code,
        detail=f"Permission '{perm.code}' created.",
        metadata={"permission_code": perm.code},
    )
    return PermissionRead(id=perm.id, code=perm.code, description=perm.description)


@router.get(
    "",
    response_model=list[AdminRoleRead],
    summary="List all admin roles with their permissions",
    dependencies=[Depends(require_permission("roles:read"))],
)
def list_roles(db: DbDep) -> list[AdminRoleRead]:
    roles = db.scalars(
        select(AdminRole)
        .options(selectinload(AdminRole.permission_links).selectinload(AdminRolePermission.permission))
        .order_by(AdminRole.name)
    )
    return [_role_to_read(r) for r in roles]


@router.post(
    "",
    response_model=AdminRoleRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new admin role",
)
def create_role(
    payload: AdminRoleCreate, db: DbDep, current_admin: WriteAdminDep
) -> AdminRoleRead:
    existing = db.scalar(select(AdminRole).where(AdminRole.name == payload.name))
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Role '{payload.name}' already exists.",
        )

    role = AdminRole(
        name=payload.name,
        description=payload.description,
        is_system=payload.is_system,
    )
    db.add(role)
    db.flush()

    if payload.permission_codes:
        permissions = db.scalars(
            select(Permission).where(Permission.code.in_(payload.permission_codes))
        ).all()
        found_codes = {p.code for p in permissions}
        for code in payload.permission_codes:
            if code not in found_codes:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Permission '{code}' does not exist.",
                )
        for perm in permissions:
            db.add(AdminRolePermission(role_id=role.id, permission_id=perm.id))
        db.flush()

    loaded = db.scalar(
        select(AdminRole)
        .where(AdminRole.id == role.id)
        .options(selectinload(AdminRole.permission_links).selectinload(AdminRolePermission.permission))
    )
    if loaded is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load created role.",
        )
    result = _role_to_read(loaded)
    db.commit()
    record_audit(
        actor=current_admin.username,
        action="ROLE_CREATED",
        category="Access Control",
        target_object=result.name,
        detail=f"Admin role '{result.name}' created.",
        metadata={
            "role_name": result.name,
            "permission_codes": sorted(result.permission_codes),
        },
    )
    return result


@router.get(
    "/{role_id}",
    response_model=AdminRoleRead,
    summary="Get a role by ID",
    dependencies=[Depends(require_permission("roles:read"))],
)
def get_role(role_id: UUID, db: DbDep) -> AdminRoleRead:
    role = db.scalar(
        select(AdminRole)
        .where(AdminRole.id == role_id)
        .options(selectinload(AdminRole.permission_links).selectinload(AdminRolePermission.permission))
    )
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found.",
        )
    return _role_to_read(role)


@router.patch(
    "/{role_id}",
    response_model=AdminRoleRead,
    summary="Update a role's metadata",
)
def update_role(
    role_id: UUID,
    payload: AdminRoleUpdate,
    db: DbDep,
    current_admin: WriteAdminDep,
) -> AdminRoleRead:
    role = db.get(AdminRole, role_id)
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found.",
        )
    changed_fields: list[str] = []
    if payload.name is not None:
        existing = db.scalar(select(AdminRole).where(AdminRole.name == payload.name))
        if existing is not None and existing.id != role.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Role name '{payload.name}' is already in use.",
            )
        role.name = payload.name
        changed_fields.append("name")
    if payload.description is not None:
        role.description = payload.description
        changed_fields.append("description")
    if payload.is_system is not None:
        role.is_system = payload.is_system
        changed_fields.append("is_system")
    db.add(role)
    db.flush()
    result = db.scalar(
        select(AdminRole)
        .where(AdminRole.id == role.id)
        .options(selectinload(AdminRole.permission_links).selectinload(AdminRolePermission.permission))
    )
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load updated role.",
        )
    read = _role_to_read(result)
    db.commit()
    record_audit(
        actor=current_admin.username,
        action="ROLE_UPDATED",
        category="Access Control",
        target_object=read.name,
        detail=f"Admin role '{read.name}' updated.",
        metadata={"role_name": read.name, "changed_fields": changed_fields},
    )
    return read


@router.put(
    "/{role_id}/permissions",
    response_model=AdminRoleRead,
    summary="Replace all permissions for a role",
)
def assign_permissions(
    role_id: UUID,
    payload: RolePermissionAssign,
    db: DbDep,
    current_admin: WriteAdminDep,
) -> AdminRoleRead:
    role = db.get(AdminRole, role_id)
    if role is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found.",
        )

    permissions = db.scalars(
        select(Permission).where(Permission.code.in_(payload.permission_codes))
    ).all()
    found_codes = {p.code for p in permissions}
    for code in payload.permission_codes:
        if code not in found_codes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Permission '{code}' does not exist.",
            )

    existing_links = db.scalars(
        select(AdminRolePermission).where(AdminRolePermission.role_id == role.id)
    ).all()
    old_codes = {
        db.get(Permission, link.permission_id).code  # type: ignore[union-attr]
        for link in existing_links
    }
    old_codes.discard(None)
    for link in existing_links:
        db.delete(link)
    db.flush()

    for perm in permissions:
        db.add(AdminRolePermission(role_id=role.id, permission_id=perm.id))
    db.flush()

    result = db.scalar(
        select(AdminRole)
        .where(AdminRole.id == role.id)
        .options(selectinload(AdminRole.permission_links).selectinload(AdminRolePermission.permission))
    )
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to load role after permission assignment.",
        )
    read = _role_to_read(result)
    db.commit()
    new_code_set = set(read.permission_codes)
    record_audit(
        actor=current_admin.username,
        action="ROLE_PERMISSIONS_CHANGED",
        category="Access Control",
        target_object=read.name,
        detail=f"Permissions for role '{read.name}' replaced.",
        metadata={
            "role_name": read.name,
            "granted": sorted(new_code_set - old_codes),
            "revoked": sorted(old_codes - new_code_set),
        },
    )
    return read
