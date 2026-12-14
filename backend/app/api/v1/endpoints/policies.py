"""Security policies API endpoints.

Authority model:
- GET exposes the effective policy with explicit source attribution. In real
  AD mode the Windows domain policy (read live, read-only) is authoritative
  and the local baseline is reference-only.
- PUT modifies ONLY the local application baseline, requires the elevated
  `policies:write` permission plus explicit `confirm: true` and a recorded
  reason, and is REFUSED (409) when AD mode is enabled — domain policy must
  be changed through approved Windows mechanisms, never from this app.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.middleware.rbac import require_permission
from app.models.admin import AdminUser
from app.schemas.policies import (
    InactiveAccountsResponse,
    PrivilegedAccountsResponse,
    SecurityPolicyRead,
    SecurityPolicyUpdate,
)
from app.services.policies import (
    build_policy_read,
    get_or_create_policy,
    list_inactive_accounts,
    list_privileged_accounts,
    update_policy,
)

router = APIRouter(prefix="/security-policies", tags=["Security Policies"])
SettingsDep = Annotated[Settings, Depends(get_settings)]
DbDep = Annotated[Session, Depends(get_db)]


def _current_admin(
    current_admin: Annotated[AdminUser, Depends(require_permission("policies:write"))],
) -> AdminUser:
    return current_admin


@router.get(
    "",
    response_model=SecurityPolicyRead,
    summary="Get the effective security policy (domain vs application source)",
    dependencies=[Depends(require_permission("policies:read"))],
)
def get_security_policy(settings: SettingsDep, db: DbDep) -> SecurityPolicyRead:
    row = get_or_create_policy(db)
    db.commit()
    return build_policy_read(row, settings)


@router.put(
    "",
    response_model=SecurityPolicyRead,
    summary="Update the local application security policy baseline",
)
def put_security_policy(
    payload: SecurityPolicyUpdate,
    settings: SettingsDep,
    db: DbDep,
    current_admin: Annotated[AdminUser, Depends(_current_admin)],
) -> SecurityPolicyRead:
    return update_policy(db, payload, settings, actor=current_admin.username)


@router.get(
    "/reports/inactive-accounts",
    response_model=InactiveAccountsResponse,
    summary="Report accounts inactive beyond the configured threshold",
    dependencies=[Depends(require_permission("policies:read"))],
)
def get_inactive_accounts(
    settings: SettingsDep, db: DbDep
) -> InactiveAccountsResponse:
    row = get_or_create_policy(db)
    db.commit()
    return list_inactive_accounts(settings, threshold_days=row.inactive_account_days)


@router.get(
    "/reports/privileged-accounts",
    response_model=PrivilegedAccountsResponse,
    summary="Report privileged group memberships for administrative monitoring",
    dependencies=[Depends(require_permission("policies:read"))],
)
def get_privileged_accounts(
    settings: SettingsDep, db: DbDep
) -> PrivilegedAccountsResponse:
    row = get_or_create_policy(db)
    db.commit()
    return list_privileged_accounts(settings, row)
