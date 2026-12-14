"""Public schemas that never include credentials."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel

DirectorySource = Literal["active_directory", "demo_store", "unavailable"]
AuditResult = Literal["success", "warning", "failed"]


class ErrorBody(BaseModel):
    """Machine-readable error payload returned with HTTP errors."""

    code: str
    message: str


class ErrorResponse(BaseModel):
    """Structured API error. FastAPI validation details stay in ``detail``."""

    error: ErrorBody
    detail: str | list | dict | None = None


class AdminUserRead(BaseModel):
    """Operator projection. Password hashes are intentionally absent."""

    id: UUID
    username: str
    email: str
    display_name: str
    role_name: str
    is_active: bool
    last_login_at: datetime | None = None

    model_config = {"from_attributes": True}


class AuditLogRead(BaseModel):
    """Single audit event safe for the UI.

    Metadata is sanitized server-side: secret-bearing keys are removed and
    inline secret assignments are redacted before storage, so this payload
    never contains passwords or access tokens.
    """

    id: str
    timestamp: str
    actor: str
    actor_id: str | None = None
    action: str
    target_object: str
    category: str
    source_ip: str
    result: AuditResult
    detail: str = ""
    request_id: str | None = None
    metadata: dict[str, Any] | None = None


class AuditLogListResponse(BaseModel):
    """Paginated audit log listing."""

    items: list[AuditLogRead]
    total: int
    page: int
    page_size: int
    total_pages: int
    success_count: int
    alert_count: int


class AuditStatsResponse(BaseModel):
    """Aggregated security-event counters for the audit dashboard."""

    window_days: int
    total_events: int
    success_count: int
    warning_count: int
    failed_count: int
    failed_logins: int
    account_lockouts: int
    permission_denied: int
    audit_exports: int
    policy_changes: int
    by_category: dict[str, int]
    recent_failed: list[AuditLogRead]


class DashboardDepartment(BaseModel):
    """Department slice shown on the overview dashboard."""

    name: str
    user_count: int
    active_count: int
    group_count: int
    manager: str
    cost_center: str


class DashboardActivity(BaseModel):
    """Recent administrative action."""

    id: str
    actor: str
    action: str
    target: str
    timestamp: str
    category: str
    status: str


class DashboardLogin(BaseModel):
    """Recent authentication-related audit event."""

    id: str
    user_principal: str
    display_name: str
    source_ip: str
    method: str
    workstation: str
    timestamp: str
    outcome: str


class DashboardResponse(BaseModel):
    """Overview metrics assembled from the live directory and application store."""

    directory_source: DirectorySource
    authoritative_store: str
    postgres_role: str
    demo_mode: bool
    notice: str
    total_users: int
    active_users: int
    disabled_users: int
    locked_users: int
    total_groups: int
    active_ratio_label: str
    departments: list[DashboardDepartment]
    recent_admin_activity: list[DashboardActivity]
    recent_logins: list[DashboardLogin]
    application_admin_count: int
    directory_connection_count: int
