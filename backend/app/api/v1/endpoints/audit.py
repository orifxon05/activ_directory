"""Audit logs query, export, and statistics endpoints.

The audit trail is append-only from the API perspective: this module exposes
read, export, and aggregate endpoints only. No update or delete routes exist,
so ordinary administrators cannot modify recorded history.
"""

from __future__ import annotations

import csv
import io
import json
from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response

from app.middleware.rbac import require_permission
from app.schemas.platform import AuditLogListResponse, AuditStatsResponse
from app.services.audit import (
    audit_stats,
    export_audit_entries,
    list_audit_logs,
    record_audit,
)

router = APIRouter(prefix="/audit-logs", tags=["Audit Logs"])

_EXPORT_COLUMNS = [
    "timestamp",
    "actor",
    "actor_id",
    "action",
    "category",
    "target_object",
    "result",
    "source_ip",
    "request_id",
    "detail",
    "metadata",
]


@router.get(
    "",
    response_model=AuditLogListResponse,
    summary="List paginated and filtered audit logs",
    dependencies=[Depends(require_permission("audit:read"))],
)
def get_audit_logs(
    search: Annotated[str | None, Query(max_length=120)] = None,
    category: Annotated[str | None, Query(max_length=64)] = None,
    result: Annotated[str | None, Query(max_length=32)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> AuditLogListResponse:
    """Retrieve immutable application audit events."""
    return list_audit_logs(
        search=search,
        category=category,
        result=result,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/stats",
    response_model=AuditStatsResponse,
    summary="Security-event counters for the audit dashboard",
    dependencies=[Depends(require_permission("audit:read"))],
)
def get_audit_stats(
    days: Annotated[int, Query(ge=1, le=365)] = 30,
) -> AuditStatsResponse:
    """Aggregate failed logins, lockouts, exports, and category breakdown."""
    return audit_stats(days=days)


@router.get(
    "/export",
    summary="Export filtered audit logs as CSV or JSON",
    dependencies=[Depends(require_permission("audit:export"))],
)
def export_audit_logs(
    format: Annotated[Literal["csv", "json"], Query()] = "csv",
    search: Annotated[str | None, Query(max_length=120)] = None,
    category: Annotated[str | None, Query(max_length=64)] = None,
    result: Annotated[str | None, Query(max_length=32)] = None,
) -> Response:
    """Download audit records. The export itself is recorded in the trail."""
    entries = export_audit_entries(
        search=search, category=category, result=result, limit=10000
    )

    stamp = datetime.now(UTC).strftime("%Y%m%dT%H%M%SZ")
    if format == "json":
        payload = json.dumps(
            [entry.model_dump(mode="json") for entry in entries],
            indent=2,
            ensure_ascii=False,
        )
        content = payload.encode("utf-8")
        media_type = "application/json"
        filename = f"audit-logs-{stamp}.json"
    else:
        buffer = io.StringIO()
        writer = csv.DictWriter(buffer, fieldnames=_EXPORT_COLUMNS)
        writer.writeheader()
        for entry in entries:
            writer.writerow(
                {
                    "timestamp": entry.timestamp,
                    "actor": entry.actor,
                    "actor_id": entry.actor_id or "",
                    "action": entry.action,
                    "category": entry.category,
                    "target_object": entry.target_object,
                    "result": entry.result,
                    "source_ip": entry.source_ip,
                    "request_id": entry.request_id or "",
                    "detail": entry.detail,
                    "metadata": json.dumps(entry.metadata, ensure_ascii=False)
                    if entry.metadata
                    else "",
                }
            )
        content = buffer.getvalue().encode("utf-8")
        media_type = "text/csv; charset=utf-8"
        filename = f"audit-logs-{stamp}.csv"

    record_audit(
        action="AUDIT_EXPORTED",
        category="Audit",
        target_object=filename,
        detail=f"Audit logs exported as {format.upper()} ({len(entries)} records).",
        metadata={
            "format": format,
            "record_count": len(entries),
            "category_filter": category or "all",
            "result_filter": result or "all",
        },
    )

    return Response(
        content=content,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Records-Exported": str(len(entries)),
        },
    )
