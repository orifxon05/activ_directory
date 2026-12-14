"""RBAC dependencies: current admin resolver and permission guards."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.admin import AdminRole, AdminRolePermission, AdminUser
from app.services.auth import TokenService

_bearer = HTTPBearer(auto_error=True)


def get_current_admin(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(_bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
    db: Annotated[Session, Depends(get_db)],
) -> AdminUser:
    """Resolve the authenticated admin from a Bearer JWT access token.

    Loads the user with their role and permissions eagerly to prevent
    privilege escalation through stale token claims: permissions are always
    re-read from the database on every request.
    """
    token_service = TokenService(settings)
    token_data = token_service.decode_access_token(credentials.credentials)

    stmt = (
        select(AdminUser)
        .where(AdminUser.id == UUID(token_data.sub))
        .options(
            selectinload(AdminUser.role).selectinload(
                AdminRole.permission_links
            ).selectinload(AdminRolePermission.permission)
        )
    )
    user = db.scalar(stmt)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or disabled.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Recompute permissions from the database (source of truth) to prevent
    # stale or forged token claims from granting elevated access.
    permissions: list[str] = []
    if user.role:
        for link in user.role.permission_links:
            permissions.append(link.permission.code)

    # Attach resolved permissions to the user object for downstream use.
    user._resolved_permissions = permissions  # type: ignore[attr-defined]

    # Stamp the acting administrator into the audit context so every audit
    # event written during this request is attributed correctly.
    from app.services.audit import set_audit_actor

    set_audit_actor(user.username, str(user.id))
    return user


def _record_permission_denied(admin: AdminUser, required: str) -> None:
    """Write a failed audit event for a denied authorization attempt."""
    from app.services.audit import record_audit

    record_audit(
        actor=admin.username,
        actor_id=str(admin.id),
        action="PERMISSION_DENIED",
        category="Authentication",
        target_object=required,
        detail=f"Access denied: permission '{required}' is required.",
        result="failed",
        metadata={"required_permission": required},
    )


def require_permission(permission: str):
    """Dependency factory that enforces a specific permission on the current admin."""

    def _checker(
        current_admin: Annotated[AdminUser, Depends(get_current_admin)],
    ) -> AdminUser:
        permissions = getattr(current_admin, "_resolved_permissions", [])
        if permission not in permissions:
            _record_permission_denied(current_admin, permission)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission}' is required.",
            )
        return current_admin

    return _checker


def require_any_permission(*permissions: str):
    """Dependency factory that enforces at least one of the listed permissions."""

    def _checker(
        current_admin: Annotated[AdminUser, Depends(get_current_admin)],
    ) -> AdminUser:
        user_permissions = getattr(current_admin, "_resolved_permissions", [])
        if not any(p in user_permissions for p in permissions):
            _record_permission_denied(
                current_admin, "any-of:" + ",".join(permissions)
            )
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"One of permissions {permissions} is required.",
            )
        return current_admin

    return _checker


def require_role(role_name: str):
    """Dependency factory that enforces a specific role name."""

    def _checker(
        current_admin: Annotated[AdminUser, Depends(get_current_admin)],
    ) -> AdminUser:
        if current_admin.role is None or current_admin.role.name != role_name:
            _record_permission_denied(current_admin, f"role:{role_name}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{role_name}' is required.",
            )
        return current_admin

    return _checker


def get_current_admin_permissions(
    current_admin: Annotated[AdminUser, Depends(get_current_admin)],
) -> list[str]:
    """Return the resolved permissions of the current admin."""
    return getattr(current_admin, "_resolved_permissions", [])
