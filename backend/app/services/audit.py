"""Application audit trail.

Events are kept in memory so the API works before PostgreSQL is migrated,
and they are appended to PostgreSQL when a database is configured.
Directory user objects are never written here.
"""

from __future__ import annotations

import logging
import uuid
from collections import Counter
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.db.session import get_engine
from app.models.audit import AuditLog
from app.schemas.platform import AuditLogListResponse, AuditLogRead, AuditStatsResponse
from app.utils.pagination import paginate
from app.utils.security import is_sensitive_key, redact_text

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Request-scoped audit context.
#
# Middleware populates request_id + source IP; the RBAC dependency populates
# the acting administrator. record_audit() reads these so service-layer code
# does not need to thread actor/IP through every signature.
# ---------------------------------------------------------------------------

_request_id_ctx: ContextVar[str | None] = ContextVar("audit_request_id", default=None)
_source_ip_ctx: ContextVar[str | None] = ContextVar("audit_source_ip", default=None)
_actor_ctx: ContextVar[tuple[str, str | None] | None] = ContextVar(
    "audit_actor", default=None
)


def set_request_context(*, request_id: str | None, source_ip: str | None) -> None:
    """Store per-request values used as defaults by record_audit()."""
    _request_id_ctx.set(request_id)
    _source_ip_ctx.set(source_ip)


def set_audit_actor(username: str, actor_id: str | None) -> None:
    """Record the authenticated administrator for subsequent audit events."""
    _actor_ctx.set((username, actor_id))


_EXACT_SECRET_KEYS = frozenset(
    {
        "access_token",
        "api_key",
        "apikey",
        "authorization",
        "client_secret",
        "passwd",
        "password",
        "pwd",
        "refresh_token",
        "secret",
        "token",
    }
)


def _sanitize_value(value: Any) -> Any:
    """Recursively sanitize one metadata value."""
    if isinstance(value, dict):
        return _sanitize_metadata(value)
    if isinstance(value, str):
        return redact_text(value)
    if isinstance(value, list):
        return [_sanitize_value(item) for item in value]
    if isinstance(value, (bool, int, float)) or value is None:
        return value
    return redact_text(str(value))


def _sanitize_metadata(metadata: dict[str, Any] | None) -> dict[str, Any] | None:
    """Drop secret-bearing keys and redact inline secret assignments.

    This is the last line of defense guaranteeing passwords and tokens never
    reach the audit store, even if a caller passes them by mistake.

    Exact secret field names are always dropped. Substring-matched names
    (e.g. ``min_password_length``) are only dropped when they carry a string
    value, so numeric/structured policy settings survive intact while any
    actual secret string is still removed.
    """
    if metadata is None:
        return None
    clean: dict[str, Any] = {}
    for key, value in metadata.items():
        key_str = str(key)
        normalized = key_str.strip().lower()
        if normalized in _EXACT_SECRET_KEYS:
            continue
        if is_sensitive_key(key_str) and isinstance(value, str):
            continue
        clean[key_str] = _sanitize_value(value)
    return clean or None


@dataclass
class _MemoryAudit:
    id: str
    occurred_at: datetime
    actor: str
    action: str
    category: str
    target_object: str
    detail: str
    source_ip: str
    result: str
    request_id: str | None = None
    actor_id: str | None = None
    metadata: dict[str, Any] | None = None


def _seed_events() -> list[_MemoryAudit]:
    now = datetime.now(UTC)
    return [
        _MemoryAudit(
            id="audit-seed-1",
            occurred_at=now,
            actor="system",
            action="DIRECTORY_SOURCE_DECLARED",
            category="Policy",
            target_object="postgresql",
            detail=(
                "PostgreSQL stores operators, audit records, and configuration. "
                "Active Directory remains the source for users and groups."
            ),
            source_ip="127.0.0.1",
            result="success",
        )
    ]


_memory: list[_MemoryAudit] = _seed_events()


def reset_audit_memory() -> None:
    """Restore the in-memory audit buffer. Used by tests."""
    _memory.clear()
    _memory.extend(_seed_events())


def record_audit(
    *,
    actor: str | None = None,
    action: str,
    category: str,
    target_object: str,
    detail: str,
    source_ip: str | None = None,
    result: str = "success",
    request_id: str | None = None,
    actor_id: str | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    """Append one audit event. Detail text is redacted before it is stored.

    Missing actor/IP/request values fall back to the request-scoped context
    (middleware + RBAC), then to safe defaults. Metadata keys that look like
    secrets (password/token/authorization/...) are dropped entirely.
    """
    actor_ctx = _actor_ctx.get()
    resolved_actor = actor or (actor_ctx[0] if actor_ctx else None) or "system"
    resolved_actor_id = actor_id or (actor_ctx[1] if actor_ctx else None)
    resolved_ip = source_ip or _source_ip_ctx.get() or "127.0.0.1"
    resolved_request_id = request_id or _request_id_ctx.get()

    safe_detail = redact_text(detail)
    entry = _MemoryAudit(
        id=f"audit-{uuid.uuid4().hex[:12]}",
        occurred_at=datetime.now(UTC),
        actor=resolved_actor,
        action=action,
        category=category,
        target_object=target_object,
        detail=safe_detail,
        source_ip=resolved_ip,
        result=result,
        request_id=resolved_request_id,
        actor_id=resolved_actor_id,
        metadata=_sanitize_metadata(metadata),
    )
    _memory.insert(0, entry)
    _persist(entry)
    logger.info(
        "audit action=%s actor=%s target=%s result=%s",
        action,
        resolved_actor,
        target_object,
        result,
    )


def _persist(entry: _MemoryAudit) -> None:
    engine = get_engine()
    if engine is None:
        return
    try:
        actor_uuid: uuid.UUID | None = None
        if entry.actor_id:
            try:
                actor_uuid = uuid.UUID(entry.actor_id)
            except ValueError:
                actor_uuid = None
        with Session(engine) as session:
            session.add(
                AuditLog(
                    occurred_at=entry.occurred_at,
                    actor=entry.actor,
                    actor_id=actor_uuid,
                    action=entry.action,
                    category=entry.category,
                    target_object=entry.target_object[:512],
                    detail=entry.detail,
                    metadata_=entry.metadata,
                    source_ip=entry.source_ip,
                    result=entry.result,
                    request_id=entry.request_id,
                )
            )
            session.commit()
    except Exception:
        logger.warning("Audit row was kept in memory because PostgreSQL write failed.")


def _entry_to_read(entry: _MemoryAudit) -> AuditLogRead:
    return AuditLogRead(
        id=entry.id,
        timestamp=entry.occurred_at.strftime("%Y-%m-%d %H:%M:%S"),
        actor=entry.actor,
        actor_id=entry.actor_id,
        action=entry.action,
        target_object=entry.target_object,
        category=entry.category,
        source_ip=entry.source_ip,
        result=entry.result,  # type: ignore[arg-type]
        detail=entry.detail,
        request_id=entry.request_id,
        metadata=entry.metadata,
    )


def _row_to_read(row: AuditLog) -> AuditLogRead:
    return AuditLogRead(
        id=str(row.id),
        timestamp=row.occurred_at.strftime("%Y-%m-%d %H:%M:%S"),
        actor=row.actor,
        actor_id=str(row.actor_id) if row.actor_id else None,
        action=row.action,
        target_object=row.target_object,
        category=row.category,
        source_ip=row.source_ip,
        result=row.result,  # type: ignore[arg-type]
        detail=row.detail,
        request_id=row.request_id,
        metadata=row.metadata_,
    )


def _matches(
    entry: _MemoryAudit,
    search: str | None,
    category: str | None,
    result: str | None,
) -> bool:
    if category and category != "all" and entry.category != category:
        return False
    if result and result != "all" and entry.result != result:
        return False
    if search and search.strip():
        blob = " ".join(
            [entry.actor, entry.action, entry.target_object, entry.detail]
        ).lower()
        if search.strip().lower() not in blob:
            return False
    return True


def list_audit_logs(
    *,
    search: str | None = None,
    category: str | None = None,
    result: str | None = None,
    page: int = 1,
    page_size: int = 20,
) -> AuditLogListResponse:
    """Return a filtered, paginated audit page from PostgreSQL or in-memory buffer."""
    engine = get_engine()
    if engine is not None:
        try:
            from app.repositories import AuditRepository

            with Session(engine) as session:
                repo = AuditRepository(session)
                offset = (max(1, page) - 1) * page_size
                rows, total = repo.list_filtered(
                    search=search,
                    category=category,
                    result=result,
                    limit=page_size,
                    offset=offset,
                )
                if total > 0:
                    import math

                    total_pages = max(1, math.ceil(total / page_size))
                    safe_page = min(max(1, page), total_pages)
                    success_count = sum(1 for row in rows if row.result == "success")
                    alert_count = sum(1 for row in rows if row.result != "success")
                    return AuditLogListResponse(
                        items=[_row_to_read(row) for row in rows],
                        total=total,
                        page=safe_page,
                        page_size=page_size,
                        total_pages=total_pages,
                        success_count=success_count,
                        alert_count=alert_count,
                    )
        except Exception:
            logger.warning("Audit read fell back to in-memory buffer.")

    filtered = [
        entry
        for entry in _memory
        if _matches(entry, search, category, result)
    ]
    page_items, total, safe_page, total_pages = paginate(
        filtered, page=page, page_size=page_size
    )
    success_count = sum(1 for entry in filtered if entry.result == "success")
    alert_count = sum(1 for entry in filtered if entry.result != "success")
    return AuditLogListResponse(
        items=[_entry_to_read(entry) for entry in page_items],
        total=total,
        page=safe_page,
        page_size=page_size,
        total_pages=total_pages,
        success_count=success_count,
        alert_count=alert_count,
    )


def _all_memory_entries() -> list[_MemoryAudit]:
    return list(_memory)


def export_audit_entries(
    *,
    search: str | None = None,
    category: str | None = None,
    result: str | None = None,
    limit: int = 10000,
) -> list[AuditLogRead]:
    """Return filtered audit entries for export (DB when available, else memory)."""
    engine = get_engine()
    if engine is not None:
        try:
            from app.repositories import AuditRepository

            with Session(engine) as session:
                repo = AuditRepository(session)
                rows, total = repo.list_filtered(
                    search=search,
                    category=category,
                    result=result,
                    limit=limit,
                    offset=0,
                )
                if total > 0:
                    return [_row_to_read(row) for row in rows]
        except Exception:
            logger.warning("Audit export fell back to in-memory buffer.")

    filtered = [
        entry
        for entry in _all_memory_entries()
        if _matches(entry, search, category, result)
    ]
    return [_entry_to_read(entry) for entry in filtered[:limit]]


def audit_stats(*, days: int = 30) -> AuditStatsResponse:
    """Aggregate security-event counters for the audit dashboard."""
    window_days = max(1, min(days, 365))
    cutoff = datetime.now(UTC) - timedelta(days=window_days)
    entries = export_audit_entries(limit=10000)
    windowed: list[AuditLogRead] = []
    for entry in entries:
        parsed = _parse_entry_time(entry.timestamp)
        if parsed is None or parsed >= cutoff:
            windowed.append(entry)

    def _count(action_names: set[str]) -> int:
        return sum(1 for e in windowed if e.action in action_names)

    failed = [e for e in windowed if e.result == "failed"]
    return AuditStatsResponse(
        window_days=window_days,
        total_events=len(windowed),
        success_count=sum(1 for e in windowed if e.result == "success"),
        warning_count=sum(1 for e in windowed if e.result == "warning"),
        failed_count=len(failed),
        failed_logins=_count({"ADMIN_LOGIN_FAILED"}),
        account_lockouts=_count({"ADMIN_ACCOUNT_LOCKED_OUT", "ADMIN_ACCOUNT_LOCKED"}),
        permission_denied=_count({"PERMISSION_DENIED"}),
        audit_exports=_count({"AUDIT_EXPORTED"}),
        policy_changes=_count({"SECURITY_POLICY_CHANGED"}),
        by_category=dict(Counter(e.category for e in windowed)),
        recent_failed=failed[:10],
    )


def _parse_entry_time(value: str) -> datetime | None:
    try:
        return datetime.strptime(value, "%Y-%m-%d %H:%M:%S").replace(tzinfo=UTC)
    except (ValueError, TypeError):
        return None
