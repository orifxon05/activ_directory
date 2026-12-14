"""Pydantic schemas for Group Management API endpoints."""

from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field, field_validator

GroupType = Literal["Security", "Distribution"]
GroupScope = Literal["Global", "Universal", "Domain Local"]
SecurityClassification = Literal[
    "Privileged",
    "RBAC Access",
    "Department Standard",
    "Distribution",
]
GroupSortField = Literal[
    "name",
    "group_type",
    "scope",
    "security_classification",
    "member_count",
]
SortOrder = Literal["asc", "desc"]

_GROUP_NAME_RE = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$")


class GroupMemberSummary(BaseModel):
    """Lightweight user projection inside a group's membership table."""

    id: str
    full_name: str
    username: str
    email: str
    department: str
    status: Literal["active", "disabled", "locked"]


class GroupSummary(BaseModel):
    """Core group projection for table listing and mutations."""

    id: str
    name: str
    description: str
    group_type: GroupType
    scope: GroupScope
    security_classification: SecurityClassification
    managed_by: str
    distinguished_name: str
    member_count: int
    account_source: str
    ad_synced: bool = False


class GroupDirectoryStats(BaseModel):
    """Aggregated counts across directory groups."""

    total_groups: int
    security_groups: int
    distribution_groups: int
    privileged_groups: int


class GroupListResponse(BaseModel):
    """Paginated, filtered, and sorted group listing."""

    items: list[GroupSummary]
    total: int
    page: int
    page_size: int
    total_pages: int
    summary: GroupDirectoryStats
    demo_mode: bool
    notice: str


class GroupDetailResponse(GroupSummary):
    """Detailed group view including members and candidate users to add."""

    members: list[GroupMemberSummary] = Field(default_factory=list)
    available_users: list[GroupMemberSummary] = Field(default_factory=list)
    demo_mode: bool
    notice: str


class GroupCreateRequest(BaseModel):
    """Validated payload for creating a new group in demo store."""

    name: str = Field(min_length=3, max_length=64)
    description: str = Field(default="", max_length=256)
    group_type: GroupType = "Security"
    scope: GroupScope = "Global"
    security_classification: SecurityClassification = "Department Standard"
    managed_by: str = Field(default="s.alimov", min_length=2, max_length=64)

    @field_validator("name")
    @classmethod
    def validate_group_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not _GROUP_NAME_RE.match(cleaned):
            raise ValueError(
                "Group name must be 3-64 characters, start with a letter or digit, "
                "and use only letters, digits, '.', '_', or '-'."
            )
        return cleaned

    @field_validator("description", "managed_by")
    @classmethod
    def strip_text(cls, value: str) -> str:
        return value.strip()


class GroupUpdateRequest(BaseModel):
    """Validated payload for editing a group's description (and classification)."""

    description: str = Field(min_length=1, max_length=256)

    @field_validator("description")
    @classmethod
    def validate_description(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Group description cannot be empty.")
        return cleaned


class GroupMemberAddRequest(BaseModel):
    """Payload to add an existing user to a group."""

    user_id: str = Field(min_length=1, max_length=64)


class GroupMutationResponse(BaseModel):
    """Response wrapper for group mutations and membership updates."""

    group: GroupSummary
    demo_mode: bool
    ad_synced: bool = False
    message: str
