"""Dashboard aggregation over the directory services and application metadata."""

from __future__ import annotations

import logging

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.db.session import get_engine
from app.repositories import AdminRepository, DirectoryMetadataRepository
from app.schemas.platform import (
    DashboardActivity,
    DashboardDepartment,
    DashboardLogin,
    DashboardResponse,
)
from app.services.audit import list_audit_logs
from app.services.departments import list_departments_and_ous
from app.services.groups import get_group_directory_service
from app.services.users import get_user_directory_service

logger = logging.getLogger(__name__)

POSTGRES_ROLE = (
    "PostgreSQL stores application administrators, audit records, "
    "synchronization metadata, and configuration. It is not the authoritative "
    "database for Active Directory users or groups."
)


def _metadata_counts() -> tuple[int, int]:
    engine = get_engine()
    if engine is None:
        return 0, 0
    try:
        with Session(engine) as session:
            admins = AdminRepository(session).count_users()
            connections = DirectoryMetadataRepository(session).count_connections()
            return admins, connections
    except Exception:
        logger.warning("Dashboard metadata counts skipped because PostgreSQL is unavailable.")
        return 0, 0


def build_dashboard(settings: Settings) -> DashboardResponse:
    """Assemble overview metrics without copying directory users into PostgreSQL."""
    admin_count, connection_count = _metadata_counts()
    audit_page = list_audit_logs(page=1, page_size=8)
    login_page = list_audit_logs(category="Authentication", page=1, page_size=8)

    directory_source = "unavailable"
    notice = "Directory metrics are unavailable until demo mode or Active Directory is configured."
    demo_mode = settings.app_env.value == "demo" and not settings.ad_is_configured
    total_users = active_users = disabled_users = locked_users = total_groups = 0
    departments: list[DashboardDepartment] = []

    if settings.ad_is_configured:
        directory_source = "active_directory"
        demo_mode = False
        notice = (
            "User and group counts were read from Active Directory. "
            "PostgreSQL does not store those accounts."
        )
    elif settings.app_env.value == "demo":
        directory_source = "demo_store"
        notice = (
            "Demo mode is active. Sample users and groups live in process memory "
            "and are not Active Directory accounts."
        )

    try:
        users = get_user_directory_service(settings).list_users(page=1, page_size=1)
        total_users = users.summary.total_users
        active_users = users.summary.active_users
        disabled_users = users.summary.disabled_users
        locked_users = users.summary.locked_users
    except HTTPException as exc:
        logger.info("Dashboard user metrics unavailable: status=%s", exc.status_code)

    try:
        groups = get_group_directory_service(settings).list_groups(page=1, page_size=1)
        total_groups = groups.summary.total_groups
    except HTTPException as exc:
        logger.info("Dashboard group metrics unavailable: status=%s", exc.status_code)

    try:
        department_listing = list_departments_and_ous(settings)
        departments = [
            DashboardDepartment(
                name=item.name,
                user_count=item.user_count,
                active_count=item.user_count,
                group_count=0,
                manager=item.manager,
                cost_center=item.ou_distinguished_name,
            )
            for item in department_listing.items
        ]
    except HTTPException as exc:
        logger.info("Dashboard departments unavailable: status=%s", exc.status_code)

    ratio = "0% active accounts"
    if total_users:
        ratio = f"{round((active_users / total_users) * 100, 1)}% active accounts"

    authoritative = (
        "Microsoft Active Directory"
        if directory_source == "active_directory"
        else "Demo memory store (not Active Directory)"
        if directory_source == "demo_store"
        else "Not connected"
    )

    return DashboardResponse(
        directory_source=directory_source,  # type: ignore[arg-type]
        authoritative_store=authoritative,
        postgres_role=POSTGRES_ROLE,
        demo_mode=demo_mode,
        notice=notice,
        total_users=total_users,
        active_users=active_users,
        disabled_users=disabled_users,
        locked_users=locked_users,
        total_groups=total_groups,
        active_ratio_label=ratio,
        departments=departments,
        recent_admin_activity=[
            DashboardActivity(
                id=item.id,
                actor=item.actor,
                action=item.action,
                target=item.target_object,
                timestamp=item.timestamp,
                category=item.category,
                status=item.result,
            )
            for item in audit_page.items
            if item.category != "Authentication"
        ],
        recent_logins=[
            DashboardLogin(
                id=item.id,
                user_principal=item.actor,
                display_name=item.actor,
                source_ip=item.source_ip,
                method=item.action,
                workstation=item.target_object,
                timestamp=item.timestamp,
                outcome=item.result,
            )
            for item in login_page.items
        ],
        application_admin_count=admin_count,
        directory_connection_count=connection_count,
    )
