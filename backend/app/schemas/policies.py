"""Security policy schemas.

Two distinct concepts are modeled explicitly:

- ``domain_policy``: the real Windows domain password/lockout policy read from
  Active Directory. Always read-only from this application; modifications must
  go through approved Windows mechanisms (Group Policy Management, ADSI Edit,
  or equivalent). This application never pretends local edits changed it.
- ``application_policy``: the local baseline stored in PostgreSQL. It is the
  authoritative policy only when AD integration is disabled.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

DomainPolicyStatus = Literal["ok", "unreachable", "misconfigured", "not_configured"]


class DomainPolicyRead(BaseModel):
    """Password/lockout policy read live from the Windows domain (read-only)."""

    status: DomainPolicyStatus
    min_password_length: int | None = None
    complexity_required: bool | None = None
    lockout_threshold: int | None = None
    lockout_duration_minutes: float | None = None
    lockout_observation_minutes: float | None = None
    max_password_age_days: float | None = None
    min_password_age_days: float | None = None
    password_history_length: int | None = None
    retrieved_at: datetime | None = None
    detail: str | None = None


class SecurityPolicyRead(BaseModel):
    """Effective security policy view with source attribution."""

    source: Literal["domain", "application"]
    ad_enabled: bool
    modifiable: bool
    notice: str

    min_password_length: int
    complexity_enabled: bool
    require_uppercase: bool
    require_lowercase: bool
    require_digit: bool
    require_symbol: bool
    lockout_threshold: int
    lockout_duration_minutes: int
    max_password_age_days: int
    min_password_age_days: int
    inactive_account_days: int
    privileged_monitoring_enabled: bool
    privileged_review_interval_days: int

    updated_by: str | None = None
    updated_at: datetime | None = None

    domain_policy: DomainPolicyRead


class SecurityPolicyUpdate(BaseModel):
    """Local baseline update. Requires explicit confirmation + reason.

    ``confirm`` must be literally True; requests without it fail validation.
    The ``reason`` is stored in the audit trail (never a secret).
    """

    confirm: Literal[True]
    reason: str = Field(min_length=3, max_length=500)

    min_password_length: int | None = Field(default=None, ge=8, le=64)
    complexity_enabled: bool | None = None
    require_uppercase: bool | None = None
    require_lowercase: bool | None = None
    require_digit: bool | None = None
    require_symbol: bool | None = None
    lockout_threshold: int | None = Field(default=None, ge=1, le=50)
    lockout_duration_minutes: int | None = Field(default=None, ge=1, le=10080)
    max_password_age_days: int | None = Field(default=None, ge=1, le=730)
    min_password_age_days: int | None = Field(default=None, ge=0, le=90)
    inactive_account_days: int | None = Field(default=None, ge=1, le=730)
    privileged_monitoring_enabled: bool | None = None
    privileged_review_interval_days: int | None = Field(default=None, ge=1, le=365)


class InactiveAccountRead(BaseModel):
    """Account with no logon inside the reporting threshold."""

    username: str
    display_name: str
    status: str
    last_logon: str | None = None
    days_inactive: int | None = None
    source: str


class InactiveAccountsResponse(BaseModel):
    threshold_days: int
    total: int
    items: list[InactiveAccountRead]
    notice: str


class PrivilegedAccountRead(BaseModel):
    """Membership in a highly privileged directory group."""

    account: str
    display_name: str | None = None
    privileged_group: str
    source: str


class PrivilegedAccountsResponse(BaseModel):
    monitoring_enabled: bool
    review_interval_days: int
    total: int
    items: list[PrivilegedAccountRead]
    notice: str
