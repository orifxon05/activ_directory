"""Real Microsoft Active Directory Domain Services client using ldap3.

This foundation module strictly performs real LDAP/LDAPS connection setup and
health verification. No mock or simulated Active Directory responses exist.

AD integration is gated behind AD_ENABLED. Until AD_ENABLED=true and a real
Domain Controller is reachable, all operations report not_configured and
never fabricate directory data.
"""

from __future__ import annotations

import logging
import ssl
import time
from dataclasses import dataclass

from ldap3 import ALL, Connection, Server, Tls
from ldap3.core.exceptions import LDAPException

from app.core.config import Settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ActiveDirectoryHealthResult:
    """Structured result of an Active Directory LDAPS connectivity check."""

    status: str
    configured: bool
    tls_enabled: bool
    latency_ms: float | None = None
    detail: str | None = None


class ActiveDirectoryClient:
    """Thin foundation wrapper around ldap3 for real AD DS connectivity."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def _build_server(self) -> Server:
        server_address = self._settings.ad_server_resolved
        if not server_address:
            raise ValueError("AD_SERVER is not configured.")

        tls_config: Tls | None = None
        if self._settings.ad_use_ssl:
            validate_mode = (
                ssl.CERT_REQUIRED if self._settings.ad_verify_ssl else ssl.CERT_NONE
            )
            tls_config = Tls(
                validate=validate_mode,
                ca_certs_file=self._settings.ad_ca_cert_path or None,
            )

        return Server(
            host=server_address,
            port=self._settings.ad_port,
            use_ssl=self._settings.ad_use_ssl,
            tls=tls_config,
            get_info=ALL,
            connect_timeout=self._settings.ad_timeout_seconds,
        )

    def is_enabled(self) -> bool:
        """Return True when AD integration is explicitly enabled via AD_ENABLED."""
        return bool(self._settings.ad_is_enabled)

    def probe_health(self) -> ActiveDirectoryHealthResult:
        """Verify real LDAP/LDAPS connectivity against the configured Domain Controller.

        If AD_ENABLED is false or AD_SERVER is not set, returns not_configured.
        Never fabricates a successful connection.
        """
        if not self.is_enabled():
            return ActiveDirectoryHealthResult(
                status="not_configured",
                configured=False,
                tls_enabled=self._settings.ad_use_ssl,
                detail="AD_ENABLED is false. Active Directory integration is disabled.",
            )

        server_address = self._settings.ad_server_resolved
        if not server_address:
            return ActiveDirectoryHealthResult(
                status="not_configured",
                configured=False,
                tls_enabled=self._settings.ad_use_ssl,
                detail="AD_SERVER is not configured.",
            )

        has_bind_dn = bool(
            self._settings.ad_bind_dn_resolved
            and self._settings.ad_bind_dn_resolved.strip()
        )
        has_bind_pw = bool(
            self._settings.ad_bind_password
            and self._settings.ad_bind_password.get_secret_value().strip()
        )
        if has_bind_dn != has_bind_pw:
            return ActiveDirectoryHealthResult(
                status="misconfigured",
                configured=True,
                tls_enabled=self._settings.ad_use_ssl,
                detail="AD_BIND_USER and AD_BIND_PASSWORD must both be set together.",
            )

        start = time.perf_counter()
        conn: Connection | None = None
        try:
            server = self._build_server()
            if has_bind_dn and has_bind_pw:
                conn = Connection(
                    server,
                    user=self._settings.ad_bind_dn_resolved,  # type: ignore[arg-type]
                    password=self._settings.ad_bind_password.get_secret_value(),  # type: ignore[union-attr]
                    auto_bind=True,
                    receive_timeout=self._settings.ad_timeout_seconds,
                )
            else:
                conn = Connection(
                    server,
                    auto_bind=True,
                    receive_timeout=self._settings.ad_timeout_seconds,
                )

            elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
            return ActiveDirectoryHealthResult(
                status="healthy",
                configured=True,
                tls_enabled=self._settings.ad_use_ssl,
                latency_ms=elapsed_ms,
                detail="Active Directory bind succeeded.",
            )
        except (LDAPException, OSError, ssl.SSLError, ValueError) as exc:
            elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
            logger.warning("Active Directory probe failed: %s", exc.__class__.__name__)
            return ActiveDirectoryHealthResult(
                status="unreachable",
                configured=True,
                tls_enabled=self._settings.ad_use_ssl,
                latency_ms=elapsed_ms,
                detail=f"Active Directory connection failed ({exc.__class__.__name__}).",
            )
        finally:
            if conn is not None:
                try:
                    conn.unbind()
                except LDAPException:
                    pass
