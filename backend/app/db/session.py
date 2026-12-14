"""SQLAlchemy engine, session factory, and database health probe."""

from __future__ import annotations

import logging
import time
from collections.abc import Generator
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated

from fastapi import Depends
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class DatabaseHealthResult:
    """Structured result of a PostgreSQL connectivity probe."""

    status: str
    configured: bool
    latency_ms: float | None = None
    detail: str | None = None


@lru_cache
def _create_engine_for_url(database_url: str) -> Engine:
    if database_url.startswith("sqlite"):
        return create_engine(
            database_url,
            connect_args={"check_same_thread": False},
        )
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        pool_timeout=10,
    )


def get_engine(settings: Settings | None = None) -> Engine | None:
    """Return configured SQLAlchemy Engine, or None if DATABASE_URL is unset."""
    cfg = settings or get_settings()
    if not cfg.database_url:
        return None
    raw_url = cfg.database_url.get_secret_value().strip()
    if not raw_url:
        return None
    return _create_engine_for_url(raw_url)


def get_db(
    settings: Annotated[Settings, Depends(get_settings)],
) -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy Session per request."""
    engine = get_engine(settings)
    if engine is None:
        raise RuntimeError("DATABASE_URL is not configured.")
    session_factory = sessionmaker(
        bind=engine,
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
    )
    db = session_factory()
    try:
        yield db
    finally:
        db.close()


def check_database_health(settings: Settings | None = None) -> DatabaseHealthResult:
    """Execute a lightweight SELECT 1 probe against PostgreSQL."""
    engine = get_engine(settings)
    if engine is None:
        return DatabaseHealthResult(
            status="not_configured",
            configured=False,
            detail="DATABASE_URL environment variable is not set.",
        )

    start = time.perf_counter()
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        return DatabaseHealthResult(
            status="healthy",
            configured=True,
            latency_ms=elapsed_ms,
            detail="PostgreSQL connection verified.",
        )
    except SQLAlchemyError as exc:
        elapsed_ms = round((time.perf_counter() - start) * 1000, 2)
        logger.warning("Database health check failed: %s", exc.__class__.__name__)
        return DatabaseHealthResult(
            status="unhealthy",
            configured=True,
            latency_ms=elapsed_ms,
            detail=f"Database connection failed ({exc.__class__.__name__}).",
        )
