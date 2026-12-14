"""Active Directory Organizational Unit (OU) mapping and verification helper.

Keeps Organizational Units strictly separate from AD Security Groups:
- Organizational Units (objectClass=organizationalUnit) are hierarchical directory
  containers used for delegation and Group Policy (GPO) scope.
- Security Groups (objectClass=group) govern access control and permissions.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass

from ldap3 import SUBTREE
from ldap3.core.exceptions import LDAPException

from app.core.config import Settings
from app.integrations.ad.client import ActiveDirectoryClient

logger = logging.getLogger(__name__)

ROOT_OU_NAME = "ORIFTECH"


@dataclass(frozen=True)
class OuDiscoveryResult:
    """Result of querying real Organizational Units in Active Directory."""

    status: str  # "verified" | "not_configured" | "unreachable"
    discovered_dns: frozenset[str]


class ActiveDirectoryOuMapper:
    """Resolves department-to-OU Distinguished Names and queries real AD OUs."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @property
    def base_dn(self) -> str:
        if self._settings.ad_base_dn and self._settings.ad_base_dn.strip():
            return self._settings.ad_base_dn.strip()
        return "DC=oriftech,DC=demo"

    def root_ou_dn(self) -> str:
        return f"OU={ROOT_OU_NAME},{self.base_dn}"

    def department_ou_dn(self, ou_name: str) -> str:
        """Return the canonical AD OU Distinguished Name for a department."""
        return f"OU={ou_name},{self.root_ou_dn()}"

    def discover_real_ous(self) -> OuDiscoveryResult:
        """Query real AD DS for Organizational Units under OU=ORIFTECH."""
        client = ActiveDirectoryClient(self._settings)
        if not client.is_enabled():
            return OuDiscoveryResult(status="not_configured", discovered_dns=frozenset())
        if not self._settings.ad_base_dn:
            return OuDiscoveryResult(status="not_configured", discovered_dns=frozenset())
        if not (
            self._settings.ad_bind_dn_resolved and self._settings.ad_bind_password
        ):
            return OuDiscoveryResult(status="not_configured", discovered_dns=frozenset())

        probe = client.probe_health()
        if probe.status != "healthy":
            return OuDiscoveryResult(status="unreachable", discovered_dns=frozenset())

        try:
            server = client._build_server()
            from ldap3 import Connection

            conn = Connection(
                server,
                user=self._settings.ad_bind_dn,
                password=self._settings.ad_bind_password.get_secret_value(),  # type: ignore[union-attr]
                auto_bind=True,
                receive_timeout=self._settings.ad_timeout_seconds,
            )
            try:
                conn.search(
                    search_base=self.base_dn,
                    search_filter="(objectClass=organizationalUnit)",
                    search_scope=SUBTREE,
                    attributes=["ou", "distinguishedName"],
                )
                dns = frozenset(
                    str(entry.distinguishedName.value)
                    for entry in conn.entries
                    if hasattr(entry, "distinguishedName")
                )
                return OuDiscoveryResult(status="verified", discovered_dns=dns)
            finally:
                conn.unbind()
        except (LDAPException, OSError, ValueError) as exc:
            logger.warning("AD OU discovery failed: %s", exc.__class__.__name__)
            return OuDiscoveryResult(status="unreachable", discovered_dns=frozenset())
