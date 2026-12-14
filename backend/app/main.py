"""FastAPI application entrypoint for ORIFTECH AD Manager."""

from __future__ import annotations

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging
from app.core.security import RequestContextMiddleware, SecurityHeadersMiddleware
from app.db.session import check_database_health
from app.middleware.errors import register_exception_handlers

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Verify startup configuration and log initial dependency status."""
    settings: Settings = app.state.settings
    db_health = check_database_health(settings)
    logger.info(
        "Starting %s (%s) | env=%s | database=%s | ad_configured=%s",
        settings.app_name,
        settings.app_version,
        settings.app_env.value,
        db_health.status,
        settings.ad_is_configured,
    )
    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Application factory creating a configured FastAPI instance."""
    settings = settings_override or get_settings()
    configure_logging(settings.log_level)

    docs_url = None if settings.is_production else "/api/docs"
    redoc_url = None if settings.is_production else "/api/redoc"
    openapi_url = None if settings.is_production else "/api/openapi.json"

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        docs_url=docs_url,
        redoc_url=redoc_url,
        openapi_url=openapi_url,
        lifespan=lifespan,
    )
    application.state.settings = settings

    register_exception_handlers(application)
    application.add_middleware(SecurityHeadersMiddleware)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
    )
    # Outermost middleware: stamps request ID + source IP into audit context.
    application.add_middleware(RequestContextMiddleware)

    application.include_router(api_router, prefix="/api")
    application.include_router(api_router, prefix="/api/v1", include_in_schema=False)

    @application.get("/", include_in_schema=False)
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "environment": settings.app_env.value,
            "health": "/api/health",
        }

    return application


app = create_app()
