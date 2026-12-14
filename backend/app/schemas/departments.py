"""Pydantic schemas for Department Management and Organizational Unit (OU) hierarchy."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

DepartmentStatus = Literal["active", "inactive", "pending_sync"]


class OrganizationalUnitNode(BaseModel):
    """Hierarchical node representing an Active Directory Organizational Unit."""

    ou_name: str
    distinguished_name: str
    parent_ou: str | None = None
    department_name: str | None = None
    user_count: int = 0
    ad_verified: bool = False
    children: list[OrganizationalUnitNode] = Field(default_factory=list)


class DepartmentItem(BaseModel):
    """Organizational department mapped to a dedicated AD Organizational Unit."""

    id: str
    name: str
    description: str
    manager: str
    user_count: int
    ou_name: str
    ou_distinguished_name: str
    status: DepartmentStatus
    data_source: str
    ad_verified: bool = False


class DepartmentListResponse(BaseModel):
    """Departments registry combined with the ORIFTECH OU visual hierarchy."""

    items: list[DepartmentItem]
    ou_hierarchy: OrganizationalUnitNode
    total_departments: int
    total_users: int
    demo_mode: bool
    ad_ou_discovery_status: Literal[
        "demo_preview", "verified", "not_configured", "unreachable"
    ]
    architecture_note: str
    notice: str
