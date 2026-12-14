"""Idempotent demo-mode bootstrapper for instant local showcase startup.

Refuses to run in production mode. Never hardcodes credentials in source control;
reads DEMO_ADMIN_PASSWORD from environment or backend/.env.
"""

from __future__ import annotations

import os
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

import app.models  # noqa: F401 - register all ORM models
from app.core.config import AppEnvironment, Settings, get_settings
from app.db.base import Base
from app.db.session import get_engine
from app.models.admin import AdminRolePermission, AdminUser, Permission
from app.models.policy import SecurityPolicy
from app.repositories import AdminRepository, DepartmentRepository
from app.services.auth import PasswordService
from app.services.departments import CANONICAL_DEPARTMENTS

ALL_PERMISSIONS: list[tuple[str, str]] = [
    ("dashboard:read", "View platform overview dashboard"),
    ("users:read", "View directory users and profiles"),
    ("users:write", "Create, edit, enable, and disable users"),
    ("groups:read", "View security and distribution groups"),
    ("groups:write", "Create, edit, and manage group memberships"),
    ("departments:read", "View organizational departments and OU hierarchy"),
    ("roles:read", "View operator roles and permission matrix"),
    ("roles:write", "Manage operator roles and permission assignments"),
    ("policies:read", "View security policy baselines and reports"),
    ("policies:write", "Update local application security policy baseline"),
    ("audit:read", "View immutable audit logs"),
    ("audit:export", "Export audit logs to CSV or JSON"),
]


def bootstrap_demo_database(
    *,
    settings: Settings | None = None,
    admin_password: str | None = None,
) -> dict[str, str]:
    """Initialize schema, RBAC permissions, departments, and demo Super Admin."""
    cfg = settings or get_settings()
    if cfg.app_env != AppEnvironment.DEMO:
        raise RuntimeError(
            "demo_bootstrap can only run when APP_ENV=demo."
        )

    engine = get_engine(cfg)
    if engine is None:
        raise RuntimeError(
            "DATABASE_URL must be configured before running demo_bootstrap."
        )

    Base.metadata.create_all(engine)

    with Session(engine) as session:
        admin_repo = AdminRepository(session)
        dept_repo = DepartmentRepository(session)

        # Ensure all RBAC permissions exist
        perm_map: dict[str, Permission] = {}
        for code, desc in ALL_PERMISSIONS:
            perm_map[code] = admin_repo.ensure_permission(code, desc)

        # Ensure Super Admin role has every permission
        super_role = admin_repo.ensure_role(
            "Super Admin",
            "Full IAM control plane administrator for demo showcase.",
        )
        existing_links = {
            link.permission_id
            for link in session.scalars(
                select(AdminRolePermission).where(
                    AdminRolePermission.role_id == super_role.id
                )
            )
        }
        for perm in perm_map.values():
            if perm.id not in existing_links:
                session.add(
                    AdminRolePermission(
                        role_id=super_role.id,
                        permission_id=perm.id,
                    )
                )

        # Ensure secondary showcase roles
        helpdesk_role = admin_repo.ensure_role(
            "Helpdesk Operator",
            "Day-to-day user and group support without policy or RBAC editing.",
        )
        helpdesk_codes = (
            "dashboard:read",
            "users:read",
            "users:write",
            "groups:read",
            "groups:write",
            "departments:read",
        )
        existing_hd = {
            link.permission_id
            for link in session.scalars(
                select(AdminRolePermission).where(
                    AdminRolePermission.role_id == helpdesk_role.id
                )
            )
        }
        for code in helpdesk_codes:
            perm = perm_map[code]
            if perm.id not in existing_hd:
                session.add(
                    AdminRolePermission(
                        role_id=helpdesk_role.id,
                        permission_id=perm.id,
                    )
                )

        # Ensure canonical departments exist in PostgreSQL/SQLite metadata
        for bp in CANONICAL_DEPARTMENTS:
            dept_repo.ensure(
                code=bp.id,
                name=bp.name,
                description=bp.description,
                manager_label=bp.manager,
            )

        # Ensure default SecurityPolicy singleton row exists
        if session.get(SecurityPolicy, "default") is None:
            session.add(SecurityPolicy(id="default"))

        # Ensure demo Super Admin user exists using password from env
        demo_username = os.getenv("DEMO_ADMIN_USERNAME", "superadmin").strip() or "superadmin"
        existing_admin = session.scalar(
            select(AdminUser).where(AdminUser.username == demo_username)
        )
        pw = admin_password or os.getenv("DEMO_ADMIN_PASSWORD", "").strip()
        if existing_admin is None:
            if not pw or len(pw) < 12:
                raise RuntimeError(
                    "DEMO_ADMIN_PASSWORD (min 12 chars) must be set in backend/.env "
                    "to create the initial demo administrator."
                )
            session.add(
                AdminUser(
                    username=demo_username,
                    email=f"{demo_username}@oriftech.demo",
                    display_name="Demo Super Administrator",
                    password_hash=PasswordService.hash_password(pw),
                    role_id=super_role.id,
                    is_active=True,
                )
            )
            status_msg = "created"
        else:
            status_msg = "existing"

        session.commit()

    return {
        "username": demo_username,
        "status": status_msg,
        "role": "Super Admin",
    }


def main() -> int:
    try:
        from dotenv import load_dotenv

        load_dotenv()
        result = bootstrap_demo_database()
        print(
            f"Demo bootstrap ready: user={result['username']} "
            f"({result['status']}) role={result['role']}"
        )
        return 0
    except Exception as exc:
        print(f"Demo bootstrap failed: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
