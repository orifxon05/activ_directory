"""Pydantic schemas for User Management API endpoints."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, SecretStr, field_validator

AccountStatus = Literal["active", "disabled", "locked"]
UserSortField = Literal[
    "full_name",
    "username",
    "email",
    "department",
    "job_title",
    "status",
    "account_source",
    "last_synced_at",
]
SortOrder = Literal["asc", "desc"]

_USERNAME_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}$")
_EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")


class UserGroupMembership(BaseModel):
    """Group membership attached to a user record."""

    id: str
    name: str
    scope: Literal["Global", "Universal", "Domain Local"]
    group_type: Literal["Security", "Distribution"]
    assigned_at: str


class UserActivityItem(BaseModel):
    """Audit/activity event associated with a user."""

    id: str
    timestamp: str
    actor: str
    action: str
    detail: str
    source_ip: str
    result: Literal["success", "warning", "failed"]


class UserSummary(BaseModel):
    """Core user projection displayed in tables and mutation responses."""

    id: str
    first_name: str
    last_name: str
    full_name: str
    username: str
    email: str
    department: str
    job_title: str
    description: str = ""
    status: AccountStatus
    account_source: str
    ad_synced: bool = False
    last_synced_at: datetime | None = None
    sync_status_label: str = "Not synced (Demo)"
    distinguished_name: str | None = None
    mfa_enrolled: bool = False
    last_logon: str | None = None


class UserDirectoryStats(BaseModel):
    """Aggregated counts across the user directory."""

    total_users: int
    active_users: int
    disabled_users: int
    locked_users: int


class UserListResponse(BaseModel):
    """Paginated, filtered, and sorted user directory response."""

    items: list[UserSummary]
    total: int
    page: int
    page_size: int
    total_pages: int
    departments: list[str]
    summary: UserDirectoryStats
    demo_mode: bool
    notice: str


class UserDetailResponse(UserSummary):
    """Detailed user profile including group memberships and activity history."""

    groups: list[UserGroupMembership] = Field(default_factory=list)
    activity_history: list[UserActivityItem] = Field(default_factory=list)
    demo_mode: bool
    notice: str


class UserCreateRequest(BaseModel):
    """Validated payload for creating a user in the local demo store or future AD module."""

    first_name: str = Field(min_length=1, max_length=64)
    last_name: str = Field(min_length=1, max_length=64)
    username: str = Field(min_length=3, max_length=32)
    email: str = Field(min_length=5, max_length=160)
    department: str = Field(min_length=1, max_length=100)
    job_title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=256)
    initial_password: SecretStr = Field(min_length=12, max_length=128)

    @field_validator("first_name", "last_name", "department", "job_title")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("username")
    @classmethod
    def validate_username_format(cls, value: str) -> str:
        cleaned = value.strip()
        if not _USERNAME_RE.match(cleaned):
            raise ValueError(
                "Username must be 3-32 characters, start with a letter or digit, "
                "and contain only letters, digits, '.', '_', or '-'."
            )
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Please provide a valid corporate email address.")
        return cleaned

    @field_validator("initial_password")
    @classmethod
    def validate_password_complexity(cls, value: SecretStr) -> SecretStr:
        raw = value.get_secret_value()
        has_upper = any(c.isupper() for c in raw)
        has_lower = any(c.islower() for c in raw)
        has_digit = any(c.isdigit() for c in raw)
        has_special = any(not c.isalnum() for c in raw)
        if len(raw) < 12 or not (has_upper and has_lower and has_digit and has_special):
            raise ValueError(
                "Initial password must be at least 12 characters and include "
                "uppercase, lowercase, numeric, and special characters."
            )
        return value


class UserUpdateRequest(BaseModel):
    """Validated payload for updating editable user profile fields."""

    first_name: str = Field(min_length=1, max_length=64)
    last_name: str = Field(min_length=1, max_length=64)
    email: str = Field(min_length=5, max_length=160)
    department: str = Field(min_length=1, max_length=100)
    job_title: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=256)

    @field_validator("first_name", "last_name", "department", "job_title")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be empty or whitespace only.")
        return cleaned

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if not _EMAIL_RE.match(cleaned):
            raise ValueError("Please provide a valid corporate email address.")
        return cleaned


class UserMutationResponse(BaseModel):
    """Response wrapper for create/update/enable/disable operations."""

    user: UserSummary
    demo_mode: bool
    ad_synced: bool = False
    message: str
