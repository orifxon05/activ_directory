"""Structured HTTP error responses."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


def register_exception_handlers(application: FastAPI) -> None:
    """Return consistent error bodies while keeping FastAPI's ``detail`` field."""

    @application.exception_handler(HTTPException)
    async def http_exception_handler(
        _request: Request, exc: HTTPException
    ) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "error": {"code": f"http_{exc.status_code}", "message": message},
            },
        )

    @application.exception_handler(StarletteHTTPException)
    async def starlette_exception_handler(
        _request: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        message = exc.detail if isinstance(exc.detail, str) else "Request failed."
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "detail": exc.detail,
                "error": {"code": f"http_{exc.status_code}", "message": message},
            },
        )

    @application.exception_handler(RequestValidationError)
    async def validation_exception_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        serializable_errors = []
        for error in exc.errors():
            serializable_errors.append(
                {
                    "type": error.get("type", ""),
                    "loc": list(error.get("loc", [])),
                    "msg": str(error.get("msg", "")),
                    "ctx": {
                        k: str(v) for k, v in (error.get("ctx") or {}).items()
                    },
                }
            )
        return JSONResponse(
            status_code=422,
            content={
                "detail": serializable_errors,
                "error": {
                    "code": "validation_error",
                    "message": "One or more fields failed validation.",
                },
            },
        )

    @application.exception_handler(Exception)
    async def unhandled_exception_handler(
        _request: Request, _exc: Exception
    ) -> JSONResponse:
        return JSONResponse(
            status_code=500,
            content={
                "detail": "An unexpected error occurred.",
                "error": {
                    "code": "internal_error",
                    "message": "An unexpected error occurred.",
                },
            },
        )
