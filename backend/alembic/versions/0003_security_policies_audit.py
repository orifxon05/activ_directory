"""Security policies table, audit metadata columns, new permissions.

Revision ID: 0003_security_policies_audit
Revises: 0002_auth_rbac
Create Date: 2026-12-10
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0003_security_policies_audit"
down_revision: str | Sequence[str] | None = "0002_auth_rbac"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


NEW_PERMISSIONS = [
    ("policies:read", "View security policies and compliance reports"),
    ("policies:write", "Modify the local application security policy baseline"),
    ("audit:export", "Export audit logs (CSV/JSON)"),
]


def upgrade() -> None:
    # Audit enrichment: actor identity + safe structured metadata.
    op.add_column(
        "audit_logs",
        sa.Column("actor_id", postgresql.UUID(as_uuid=True), nullable=True),
    )
    op.add_column("audit_logs", sa.Column("metadata", sa.JSON(), nullable=True))

    # Singleton local security policy baseline. In real AD mode the Windows
    # domain policy remains authoritative and read-only; this table never
    # modifies domain Group Policy.
    op.create_table(
        "security_policies",
        sa.Column("id", sa.String(length=32), nullable=False),
        sa.Column("min_password_length", sa.Integer(), nullable=False, server_default="12"),
        sa.Column("complexity_enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("require_uppercase", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("require_lowercase", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("require_digit", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("require_symbol", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("lockout_threshold", sa.Integer(), nullable=False, server_default="5"),
        sa.Column("lockout_duration_minutes", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("max_password_age_days", sa.Integer(), nullable=False, server_default="90"),
        sa.Column("min_password_age_days", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("inactive_account_days", sa.Integer(), nullable=False, server_default="45"),
        sa.Column(
            "privileged_monitoring_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.true(),
        ),
        sa.Column(
            "privileged_review_interval_days",
            sa.Integer(),
            nullable=False,
            server_default="90",
        ),
        sa.Column("updated_by", sa.String(length=120), nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("CURRENT_TIMESTAMP"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_security_policies")),
    )

    # Seed the singleton default row.
    op.bulk_insert(
        sa.table(
            "security_policies",
            sa.column("id", sa.String),
            sa.column("min_password_length", sa.Integer),
        ),
        [{"id": "default", "min_password_length": 12}],
    )

    # Seed new RBAC permissions (idempotent via ON CONFLICT DO NOTHING).
    permissions_table = sa.table(
        "permissions",
        sa.column("id", postgresql.UUID(as_uuid=True)),
        sa.column("code", sa.String),
        sa.column("description", sa.String),
    )
    rows = [
        {"id": uuid.uuid4(), "code": code, "description": desc}
        for code, desc in NEW_PERMISSIONS
    ]
    op.bulk_insert(permissions_table, rows)


def downgrade() -> None:
    op.execute(
        sa.text(
            "DELETE FROM permissions WHERE code IN "
            "('policies:read', 'policies:write', 'audit:export')"
        )
    )
    op.drop_table("security_policies")
    op.drop_column("audit_logs", "metadata")
    op.drop_column("audit_logs", "actor_id")
