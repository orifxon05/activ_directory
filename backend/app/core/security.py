"""Security middleware and secret-handling helpers."""

from __future__ import annotations

import uuid

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Propagate/generate X-Request-ID and capture the client source IP.

    Values are stored in audit contextvars so every audit event written
    during the request carries the same request ID and source IP, enabling
    correlation across service-layer log statements without threading
    parameters through every function signature.
    """

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        from app.services.audit import set_request_context

        request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex
        forwarded_for = request.headers.get("X-Forwarded-For", "")
        if forwarded_for.strip():
            source_ip = forwarded_for.split(",")[0].strip()
        elif request.client is not None:
            source_ip = request.client.host
        else:
            source_ip = "127.0.0.1"

        set_request_context(request_id=request_id, source_ip=source_ip)
        response = await call_next(request)
        response.headers.setdefault("X-Request-ID", request_id)
        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Attach baseline HTTP security headers to every API response."""

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Cache-Control", "no-store")
        response.headers.setdefault(
            "Permissions-Policy", "geolocation=(), microphone=(), camera=()"
        )
        return response


def mask_sensitive_value(value: str | None) -> str:
    """Return a redacted representation safe for diagnostic messages."""
    if not value:
        return "<unset>"
    if len(value) <= 4:
        return "****"
    return f"{value[:2]}****{value[-2:]}"
