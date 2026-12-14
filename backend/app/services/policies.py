"""Security policy service: baseline storage, domain-policy visibility, reports.

Authority model (critical):
- When AD integration is ENABLED, the Windows domain policy is authoritative
  and READ-ONLY here. The local baseline is shown for reference only, and
  updates are refused with guidance to use approved Windows mechanisms
  (Group Policy Management Console / ADSI Edit).
- When AD is DISABLED, the local PostgreSQL baseline is authoritative for
  this application and can be modified with elevated authorization
  (`policies:write`) plus explicit confirmation and a recorded reason.
"""

from __future__ import annotations

import logging
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from ldap3 import SUBTREE, Connection
from ldap3.core.exceptions import LDAPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.integrations.ad.client import ActiveDirectoryClient
from app.integrations.ad.policy import domain_dn_for, read_domain_password_policy
from app.models.policy import SecurityPolicy
from app.schemas.policies import (
    DomainPolicyRead,
    InactiveAccountRead,
    InactiveAccountsResponse,
    PrivilegedAccountRead,
    PrivilegedAccountsResponse,
    SecurityPolicyRead,
    SecurityPolicyUpdate,
)
from app.services.audit import record_audit

logger = logging.getLogger(__name__)

POLICY_FIELDS = [
    "min_password_length",
    "complexity_enabled",
    "require_uppercase",
    "require_lowercase",
    "require_digit",
    "require_symbol",
    "lockout_threshold",
    "lockout_duration_minutes",
    "max_password_age_days",
    "min_password_age_days",
    "inactive_account_days",
    "privileged_monitoring_enabled",
    "privileged_review_interval_days",
]

PRIVILEGED_GROUP_NAMES = [
    "Domain Admins",
    "Enterprise Admins",
    "Schema Admins",
    "Administrators",
]

AD_MODIFY_REFUSED_DETAIL = (
    "Active Directory mode is enabled: the Windows domain password and "
    "lockout policy is authoritative and cannot be changed from this "
    "application. Use approved Windows administration mechanisms (Group "
    "Policy Management Console or ADSI Edit on a Domain Controller) to "
    "modify domain policy. Local baseline changes would not affect the domain."
)


def get_or_create_policy(db: Session) -> SecurityPolicy:
    """Return the singleton policy row, creating defaults on first use."""
    row = db.scalar(select(SecurityPolicy).where(SecurityPolicy.id == "default"))
    if row is None:
        row = SecurityPolicy(id="default")
        db.add(row)
        db.flush()
    return row


def _domain_read(domain_status: str, domain) -> DomainPolicyRead:  # type: ignore[no-untyped-def]
    return DomainPolicyRead(
        status=domain_status,  # type: ignore[arg-type]
        min_password_length=domain.min_password_length,
        complexity_required=domain.complexity_required,
        lockout_threshold=domain.lockout_threshold,
        lockout_duration_minutes=domain.lockout_duration_minutes,
        lockout_observation_minutes=domain.lockout_observation_minutes,
        max_password_age_days=domain.max_password_age_days,
        min_password_age_days=domain.min_password_age_days,
        password_history_length=domain.password_history_length,
        retrieved_at=domain.retrieved_at,
        detail=domain.detail,
    )


def build_policy_read(row: SecurityPolicy, settings: Settings) -> SecurityPolicyRead:
    """Compose the effective policy view with explicit source attribution."""
    ad_enabled = settings.ad_is_enabled
    domain_result = read_domain_password_policy(settings)

    if ad_enabled:
        source = "domain"
        modifiable = False
        notice = (
            "Real Active Directory mode is enabled. Values above are read live "
            "from the Windows domain object and are READ-ONLY in this "
            "application. The local baseline below is reference-only and does "
            "not modify domain Group Policy."
        )
    else:
        source = "application"
        modifiable = True
        notice = (
            "Active Directory integration is disabled. The local application "
            "baseline below is authoritative for this application only and "
            "does not change any Windows domain policy."
        )

    return SecurityPolicyRead(
        source=source,
        ad_enabled=ad_enabled,
        modifiable=modifiable,
        notice=notice,
        min_password_length=row.min_password_length,
        complexity_enabled=row.complexity_enabled,
        require_uppercase=row.require_uppercase,
        require_lowercase=row.require_lowercase,
        require_digit=row.require_digit,
        require_symbol=row.require_symbol,
        lockout_threshold=row.lockout_threshold,
        lockout_duration_minutes=row.lockout_duration_minutes,
        max_password_age_days=row.max_password_age_days,
        min_password_age_days=row.min_password_age_days,
        inactive_account_days=row.inactive_account_days,
        privileged_monitoring_enabled=row.privileged_monitoring_enabled,
        privileged_review_interval_days=row.privileged_review_interval_days,
        updated_by=row.updated_by,
        updated_at=row.updated_at,
        domain_policy=_domain_read(domain_result.status, domain_result),
    )


def update_policy(
    db: Session,
    payload: SecurityPolicyUpdate,
    settings: Settings,
    *,
    actor: str,
) -> SecurityPolicyRead:
    """Apply a confirmed local baseline change (refused in AD mode)."""
    if settings.ad_is_enabled:
        record_audit(
            actor=actor,
            action="SECURITY_POLICY_CHANGE_REFUSED",
            category="Security Policy",
            target_object="domain-password-policy",
            detail=(
                "Local policy modification refused: Active Directory domain "
                "policy is authoritative and read-only in this application."
            ),
            result="failed",
            metadata={"reason": payload.reason, "mode": "active_directory"},
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=AD_MODIFY_REFUSED_DETAIL,
        )

    row = get_or_create_policy(db)
    changes: dict[str, dict[str, object]] = {}
    for field_name in POLICY_FIELDS:
        new_value = getattr(payload, field_name)
        if new_value is not None and new_value != getattr(row, field_name):
            changes[field_name] = {
                "old": getattr(row, field_name),
                "new": new_value,
            }
            setattr(row, field_name, new_value)

    row.updated_by = actor
    db.add(row)
    db.flush()

    read = build_policy_read(row, settings)
    db.commit()

    record_audit(
        actor=actor,
        action="SECURITY_POLICY_CHANGED",
        category="Security Policy",
        target_object="application-security-baseline",
        detail=(
            f"Local security policy baseline updated ({len(changes)} field(s)). "
            "This does not modify any Windows domain policy."
        ),
        metadata={"reason": payload.reason, "changes": changes},
    )
    return read


@contextmanager
def _ad_connection(settings: Settings) -> Iterator[Connection]:
    """Yield a bound AD connection or raise 502/503 with an honest message."""
    client = ActiveDirectoryClient(settings)
    if not client.is_enabled():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Active Directory is not enabled (AD_ENABLED=false).",
        )
    conn: Connection | None = None
    try:
        server = client._build_server()
        bind_dn = settings.ad_bind_dn_resolved
        bind_password = settings.ad_bind_password
        if bind_dn and bind_password:
            conn = Connection(
                server,
                user=bind_dn,
                password=bind_password.get_secret_value(),
                auto_bind=True,
                receive_timeout=settings.ad_timeout_seconds,
            )
        else:
            conn = Connection(
                server,
                auto_bind=True,
                receive_timeout=settings.ad_timeout_seconds,
            )
        yield conn
    except HTTPException:
        raise
    except (LDAPException, OSError, ValueError) as exc:
        logger.warning("AD report query failed: %s", exc.__class__.__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Active Directory report query failed ({exc.__class__.__name__}).",
        ) from exc
    finally:
        if conn is not None:
            try:
                conn.unbind()
            except LDAPException:
                pass


def _parse_demo_last_logon(value: str | None) -> datetime | None:
    if not value:
        return None
    for fmt in ("%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
        try:
            return datetime.strptime(value.strip(), fmt).replace(tzinfo=UTC)
        except ValueError:
            continue
    return None


def list_inactive_accounts(
    settings: Settings, *, threshold_days: int
) -> InactiveAccountsResponse:
    """Report accounts inactive beyond the configured threshold."""
    if settings.ad_is_enabled:
        items = _inactive_accounts_ad(settings, threshold_days)
        notice = (
            "Live Active Directory query (enabled users by lastLogonTimestamp). "
            "Accounts that have never logged on report days_inactive=null."
        )
    else:
        items = _inactive_accounts_demo(threshold_days)
        notice = (
            "Demo store report. In production with AD enabled this lists real "
            "domain accounts by last logon time."
        )
    items.sort(
        key=lambda item: (item.days_inactive is None, -(item.days_inactive or 0))
    )
    return InactiveAccountsResponse(
        threshold_days=threshold_days,
        total=len(items),
        items=items,
        notice=notice,
    )


def _inactive_accounts_demo(threshold_days: int) -> list[InactiveAccountRead]:
    from app.services.users import _demo_user_service

    now = datetime.now(UTC)
    items: list[InactiveAccountRead] = []
    for record in _demo_user_service._records:  # noqa: SLF001 - demo store access
        last_logon_dt = _parse_demo_last_logon(record.last_logon)
        if last_logon_dt is None:
            items.append(
                InactiveAccountRead(
                    username=record.username,
                    display_name=record.full_name,
                    status=str(record.status),
                    last_logon=None,
                    days_inactive=None,
                    source="Demo Local Store (Not AD)",
                )
            )
            continue
        days = (now - last_logon_dt).days
        if days >= threshold_days:
            items.append(
                InactiveAccountRead(
                    username=record.username,
                    display_name=record.full_name,
                    status=str(record.status),
                    last_logon=record.last_logon,
                    days_inactive=days,
                    source="Demo Local Store (Not AD)",
                )
            )
    return items


def _inactive_accounts_ad(
    settings: Settings, threshold_days: int
) -> list[InactiveAccountRead]:
    base_dn = domain_dn_for(settings)
    if not base_dn:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AD_BASE_DN or AD_DOMAIN is required for directory reports.",
        )
    cutoff = datetime.now(UTC) - timedelta(days=threshold_days)
    items: list[InactiveAccountRead] = []
    with _ad_connection(settings) as conn:
        found = conn.search(
            search_base=base_dn,
            search_filter=(
                "(&(objectClass=user)(objectCategory=person)"
                "(!(userAccountControl:1.2.840.113556.1.4.803:=2)))"
            ),
            search_scope=SUBTREE,
            attributes=["sAMAccountName", "displayName", "lastLogonTimestamp"],
            size_limit=500,
        )
        if not found:
            return items
        for entry in conn.entries:
            username = str(entry.sAMAccountName.value or "")
            display = str(entry.displayName.value or username)
            raw_last = entry.lastLogonTimestamp.value if entry.lastLogonTimestamp else None
            last_dt = _coerce_last_logon(raw_last)
            if last_dt is None:
                items.append(
                    InactiveAccountRead(
                        username=username,
                        display_name=display,
                        status="never_logged_on",
                        last_logon=None,
                        days_inactive=None,
                        source="Microsoft Active Directory",
                    )
                )
            elif last_dt <= cutoff:
                items.append(
                    InactiveAccountRead(
                        username=username,
                        display_name=display,
                        status="active",
                        last_logon=last_dt.strftime("%Y-%m-%d %H:%M:%S"),
                        days_inactive=(datetime.now(UTC) - last_dt).days,
                        source="Microsoft Active Directory",
                    )
                )
    return items


def _coerce_last_logon(value: object) -> datetime | None:
    if value is None:
        return None
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=UTC)
    try:
        filetime = int(str(value))
    except (TypeError, ValueError):
        return None
    if filetime <= 0:
        return None
    epoch = datetime(1601, 1, 1, tzinfo=UTC)
    return epoch + timedelta(microseconds=filetime // 10)


def list_privileged_accounts(
    settings: Settings, row: SecurityPolicy
) -> PrivilegedAccountsResponse:
    """Report memberships of highly privileged directory groups."""
    if settings.ad_is_enabled:
        items = _privileged_accounts_ad(settings)
        notice = (
            "Live Active Directory membership of privileged groups "
            "(Domain Admins, Enterprise Admins, Schema Admins, Administrators)."
        )
    else:
        items = _privileged_accounts_demo()
        notice = (
            "Demo store report. In production with AD enabled this lists real "
            "privileged group membership from the domain."
        )
    return PrivilegedAccountsResponse(
        monitoring_enabled=row.privileged_monitoring_enabled,
        review_interval_days=row.privileged_review_interval_days,
        total=len(items),
        items=items,
        notice=notice,
    )


def _privileged_accounts_demo() -> list[PrivilegedAccountRead]:
    from app.services.groups import _demo_group_service
    from app.services.users import _demo_user_service

    wanted = {name.lower() for name in PRIVILEGED_GROUP_NAMES}
    items: list[PrivilegedAccountRead] = []
    for group in _demo_group_service._records:  # noqa: SLF001 - demo store access
        if group.name.lower() not in wanted:
            continue
        for user_id in group.member_ids:
            try:
                user = _demo_user_service._find_or_404(user_id)  # noqa: SLF001
            except HTTPException:
                continue
            items.append(
                PrivilegedAccountRead(
                    account=user.username,
                    display_name=user.full_name,
                    privileged_group=group.name,
                    source="Demo Local Store (Not AD)",
                )
            )
    return items


def _privileged_accounts_ad(settings: Settings) -> list[PrivilegedAccountRead]:
    base_dn = domain_dn_for(settings)
    if not base_dn:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AD_BASE_DN or AD_DOMAIN is required for directory reports.",
        )
    items: list[PrivilegedAccountRead] = []
    with _ad_connection(settings) as conn:
        for group_name in PRIVILEGED_GROUP_NAMES:
            found = conn.search(
                search_base=base_dn,
                search_filter=f"(cn={group_name})",
                search_scope=SUBTREE,
                attributes=["cn", "member"],
                size_limit=5,
            )
            if not found or not conn.entries:
                continue
            group_entry = conn.entries[0]
            members = group_entry.member.values if group_entry.member else []
            for member_dn in members:
                sam, display = _resolve_dn_identity(conn, str(member_dn))
                items.append(
                    PrivilegedAccountRead(
                        account=sam or str(member_dn),
                        display_name=display,
                        privileged_group=group_name,
                        source="Microsoft Active Directory",
                    )
                )
    return items


def _resolve_dn_identity(
    conn: Connection, dn: str
) -> tuple[str | None, str | None]:
    """Best-effort sAMAccountName/displayName lookup for a member DN."""
    try:
        found = conn.search(
            search_base=dn,
            search_filter="(objectClass=*)",
            search_scope="BASE",
            attributes=["sAMAccountName", "displayName"],
            size_limit=1,
        )
    except LDAPException:
        return None, None
    if not found or not conn.entries:
        return None, None
    entry = conn.entries[0]
    sam = str(entry.sAMAccountName.value) if entry.sAMAccountName else None
    display = str(entry.displayName.value) if entry.displayName else None
    return sam, display
