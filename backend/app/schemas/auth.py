"""Pydantic schemas for authentication and RBAC."""

from __future__ import annotations

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, Field, SecretStr


class AdminLoginRequest(BaseModel):
    """Credentials for administrator login."""

    username: str = Field(min_length=1, max_length=64)
    password: SecretStr = Field(min_length=1)


class AdminLoginResponse(BaseModel):
    """Authentication tokens returned on successful login."""

    access_token: str
    refresh_token: str
    token_type: str = "Bearer"
    expires_in: int
    user: AdminUserWithRole


class TokenRefreshRequest(BaseModel):
    """Request to refresh an access token using a refresh token."""

    refresh_token: str


class TokenRefreshResponse(BaseModel):
    """New access token pair returned on refresh."""

    access_token: str
    refresh_token: str
    token_type: str = "Bearer"
    expires_in: int


class AdminUserBase(BaseModel):
    """Base fields for admin user representation."""

    username: str
    email: str
    display_name: str
    is_active: bool


class AdminUserRead(AdminUserBase):
    """Admin user projection without sensitive fields."""

    id: UUID
    role_name: str | None = None
    last_login_at: datetime | None = None

    model_config = {"from_attributes": True}


class AdminUserWithRole(AdminUserRead):
    """Admin user including assigned permissions."""

    permissions: list[str] = Field(default_factory=list)


class AdminRoleBase(BaseModel):
    """Base fields for admin role."""

    name: str = Field(min_length=1, max_length=64)
    description: str = Field(default="", max_length=255)
    is_system: bool = False


class AdminRoleCreate(AdminRoleBase):
    """Payload for creating a new admin role."""

    permission_codes: list[str] = Field(default_factory=list)


class AdminRoleUpdate(BaseModel):
    """Payload for updating an admin role."""

    name: Annotated[str | None, Field(min_length=1, max_length=64)] = None
    description: Annotated[str | None, Field(max_length=255)] = None
    is_system: Annotated[bool | None, Field()] = None


class AdminRoleRead(AdminRoleBase):
    """Role projection including permission codes."""

    id: UUID
    permission_codes: list[str] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class PermissionBase(BaseModel):
    """Base fields for a permission."""

    code: str = Field(min_length=1, max_length=80)
    description: str = Field(default="", max_length=255)


class PermissionCreate(PermissionBase):
    """Payload for creating a new permission."""


class PermissionRead(PermissionBase):
    """Permission projection."""

    id: UUID

    model_config = {"from_attributes": True}


class RolePermissionAssign(BaseModel):
    """Payload to assign permissions to a role."""

    permission_codes: list[str]


class AdminUserRoleAssign(BaseModel):
    """Payload to assign a role to an admin user."""

    role_id: UUID


class TokenData(BaseModel):
    """Decoded JWT access token payload."""

    sub: str  # user id
    username: str
    role: str | None = None
    permissions: list[str] = Field(default_factory=list)
    type: str = "access"


class RefreshTokenData(BaseModel):
    """Decoded JWT refresh token payload."""

    sub: str  # user id
    token_type: str = "refresh"
    session_id: str