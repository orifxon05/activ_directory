"""Read-only Windows domain password/lockout policy reader (ldap3).

The domain object at the naming-context head carries the effective domain
password policy (minPwdLength, maxPwdAge, lockoutThreshold, ...). This module
only READS those attributes. Modifying domain policy requires approved
Windows administration mechanisms (Group Policy Management Console, ADSI
Edit, or `net accounts`/`secedit` on a Domain Controller) and is intentionally
not offered here: local application settings must never be presented as if
they changed the Windows domain policy.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import UTC, datetime

from ldap3 import BASE, Connection
from ldap3.core.exceptions import LDAPException

from app.core.config import Settings
from app.integrations.ad.client import ActiveDirectoryClient

logger = logging.getLogger(__name__)

_FILETIME_PER_DAY = 86400 * 10_000_000
_FILETIME_PER_MINUTE = 60 * 10_000_000


@dataclass(frozen=True)
class DomainPasswordPolicy:
    """Effective domain password/lockout policy read from AD DS."""

    status: str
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


def domain_dn_for(settings: Settings) -> str | None:
    """Resolve the domain naming-context DN from settings."""
    if settings.ad_base_dn and settings.ad_base_dn.strip():
        return settings.ad_base_dn.strip()
    domain = settings.ad_domain
    if domain and domain.strip():
        parts = [p.strip() for p in domain.strip().split(".") if p.strip()]
        if parts:
            return ",".join(f"DC={part}" for part in parts)
    return None


def _interval_to_days(value: object) -> float | None:
    """Convert an AD FILETIME interval (negative 100-ns ticks) to days."""
    if value is None:
        return None
    try:
        ticks = abs(int(str(value)))
    except (TypeError, ValueError):
        return None
    return round(ticks / _FILETIME_PER_DAY, 2)


def _interval_to_minutes(value: object) -> float | None:
    if value is None:
        return None
    try:
        ticks = abs(int(str(value)))
    except (TypeError, ValueError):
        return None
    return round(ticks / _FILETIME_PER_MINUTE, 2)


def _as_int(value: object) -> int | None:
    if value is None:
        return None
    try:
        return int(str(value))
    except (TypeError, ValueError):
        return None


def read_domain_password_policy(settings: Settings) -> DomainPasswordPolicy:
    """Read the effective domain password policy from AD DS (read-only)."""
    client = ActiveDirectoryClient(settings)
    if not client.is_enabled():
        return DomainPasswordPolicy(
            status="not_configured",
            detail="AD_ENABLED is false; no domain policy can be read.",
        )

    domain_dn = domain_dn_for(settings)
    if not domain_dn:
        return DomainPasswordPolicy(
            status="misconfigured",
            detail="AD_BASE_DN or AD_DOMAIN is required to locate the domain object.",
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

        found = conn.search(
            search_base=domain_dn,
            search_filter="(objectClass=domain)",
            search_scope=BASE,
            attributes=[
                "minPwdLength",
                "maxPwdAge",
                "minPwdAge",
                "pwdHistoryLength",
                "pwdProperties",
                "lockoutThreshold",
                "lockoutDuration",
                "lockoutObservationWindow",
            ],
        )
        if not found or not conn.entries:
            return DomainPasswordPolicy(
                status="unreachable",
                detail="Domain object was not returned by the directory server.",
            )

        entry = conn.entries[0]
        pwd_properties = _as_int(entry.pwdProperties.value if entry.pwdProperties else None)
        return DomainPasswordPolicy(
            status="ok",
            min_password_length=_as_int(
                entry.minPwdLength.value if entry.minPwdLength else None
            ),
            complexity_required=(
                bool(pwd_properties & 0x01) if pwd_properties is not None else None
            ),
            lockout_threshold=_as_int(
                entry.lockoutThreshold.value if entry.lockoutThreshold else None
            ),
            lockout_duration_minutes=_interval_to_minutes(
                entry.lockoutDuration.value if entry.lockoutDuration else None
            ),
            lockout_observation_minutes=_interval_to_minutes(
                entry.lockoutObservationWindow.value
                if entry.lockoutObservationWindow
                else None
            ),
            max_password_age_days=_interval_to_days(
                entry.maxPwdAge.value if entry.maxPwdAge else None
            ),
            min_password_age_days=_interval_to_days(
                entry.minPwdAge.value if entry.minPwdAge else None
            ),
            password_history_length=_as_int(
                entry.pwdHistoryLength.value if entry.pwdHistoryLength else None
            ),
            retrieved_at=datetime.now(UTC),
            detail="Domain password policy read from Active Directory.",
        )
    except (LDAPException, OSError, ValueError) as exc:
        logger.warning(
            "Domain policy read failed: %s", exc.__class__.__name__
        )
        return DomainPasswordPolicy(
            status="unreachable",
            detail=f"Domain policy read failed ({exc.__class__.__name__}).",
        )
    finally:
        if conn is not None:
            try:
                conn.unbind()
            except LDAPException:
                pass


__all__ = ["DomainPasswordPolicy", "domain_dn_for", "read_domain_password_policy"]
