"""Local application security policy baseline (singleton row).

IMPORTANT: In real Active Directory mode the Windows domain password and
lockout policies are authoritative and read-only from this application.
This table stores the local application baseline used when AD is disabled,
plus the reporting thresholds (inactive accounts, privileged review).
Changing rows here NEVER modifies Windows domain Group Policy.
"""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class SecurityPolicy(Base):
    """Singleton security policy baseline (exactly one row, id=1 semantics)."""

    __tablename__ = "security_policies"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default="default")
    min_password_length: Mapped[int] = mapped_column(Integer, default=12)
    complexity_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    require_uppercase: Mapped[bool] = mapped_column(Boolean, default=True)
    require_lowercase: Mapped[bool] = mapped_column(Boolean, default=True)
    require_digit: Mapped[bool] = mapped_column(Boolean, default=True)
    require_symbol: Mapped[bool] = mapped_column(Boolean, default=True)
    lockout_threshold: Mapped[int] = mapped_column(Integer, default=5)
    lockout_duration_minutes: Mapped[int] = mapped_column(Integer, default=30)
    max_password_age_days: Mapped[int] = mapped_column(Integer, default=90)
    min_password_age_days: Mapped[int] = mapped_column(Integer, default=1)
    inactive_account_days: Mapped[int] = mapped_column(Integer, default=45)
    privileged_monitoring_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    privileged_review_interval_days: Mapped[int] = mapped_column(Integer, default=90)
    updated_by: Mapped[str | None] = mapped_column(String(120), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
