"""SQLAlchemy repositories for application metadata tables."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.admin import AdminRole, AdminUser, Permission
from app.models.audit import AuditLog
from app.models.department import Department
from app.models.directory import DirectoryConnection, SyncJob
from app.models.setting import SystemSetting
from app.utils.security import hash_password


class AdminRepository:
    """Persistence for local operators. Password hashes are write-only."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def count_users(self) -> int:
        return int(self._session.scalar(select(func.count()).select_from(AdminUser)) or 0)

    def ensure_role(self, name: str, description: str) -> AdminRole:
        existing = self._session.scalar(select(AdminRole).where(AdminRole.name == name))
        if existing is not None:
            return existing
        role = AdminRole(name=name, description=description, is_system=True)
        self._session.add(role)
        self._session.flush()
        return role

    def ensure_permission(self, code: str, description: str) -> Permission:
        existing = self._session.scalar(select(Permission).where(Permission.code == code))
        if existing is not None:
            return existing
        permission = Permission(code=code, description=description)
        self._session.add(permission)
        self._session.flush()
        return permission

    def ensure_bootstrap_admin(
        self,
        *,
        username: str,
        email: str,
        display_name: str,
        password: str,
        role: AdminRole,
    ) -> None:
        existing = self._session.scalar(select(AdminUser).where(AdminUser.username == username))
        if existing is not None:
            return
        self._session.add(
            AdminUser(
                username=username,
                email=email,
                display_name=display_name,
                password_hash=hash_password(password),
                role_id=role.id,
                is_active=True,
            )
        )


class AuditRepository:
    """Read and append audit rows. Rows are not updated after insert."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def add(self, entry: AuditLog) -> AuditLog:
        self._session.add(entry)
        self._session.flush()
        return entry

    def list_filtered(
        self,
        *,
        search: str | None,
        category: str | None,
        result: str | None,
        limit: int,
        offset: int,
    ) -> tuple[list[AuditLog], int]:
        statement = select(AuditLog)
        count_statement = select(func.count()).select_from(AuditLog)
        if search and search.strip():
            like = f"%{search.strip()}%"
            criterion = or_(
                AuditLog.actor.ilike(like),
                AuditLog.action.ilike(like),
                AuditLog.target_object.ilike(like),
                AuditLog.detail.ilike(like),
            )
            statement = statement.where(criterion)
            count_statement = count_statement.where(criterion)
        if category and category != "all":
            statement = statement.where(AuditLog.category == category)
            count_statement = count_statement.where(AuditLog.category == category)
        if result and result != "all":
            statement = statement.where(AuditLog.result == result)
            count_statement = count_statement.where(AuditLog.result == result)
        total = int(self._session.scalar(count_statement) or 0)
        rows = list(
            self._session.scalars(
                statement.order_by(AuditLog.occurred_at.desc()).offset(offset).limit(limit)
            )
        )
        return rows, total


class DepartmentRepository:
    """Application department configuration."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def list_all(self) -> list[Department]:
        return list(self._session.scalars(select(Department).order_by(Department.name)))

    def ensure(self, *, code: str, name: str, description: str, manager_label: str) -> Department:
        existing = self._session.scalar(select(Department).where(Department.code == code))
        if existing is not None:
            return existing
        row = Department(
            code=code,
            name=name,
            description=description,
            manager_label=manager_label,
        )
        self._session.add(row)
        self._session.flush()
        return row


class DirectoryMetadataRepository:
    """Connection and sync-job metadata. Bind secrets are never selected for API output."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def count_connections(self) -> int:
        return int(
            self._session.scalar(select(func.count()).select_from(DirectoryConnection)) or 0
        )

    def ensure_connection(
        self,
        *,
        name: str,
        server_host: str,
        port: int,
        use_ssl: bool,
        base_dn: str,
        bind_dn: str,
    ) -> DirectoryConnection:
        existing = self._session.scalar(
            select(DirectoryConnection).where(DirectoryConnection.name == name)
        )
        if existing is not None:
            return existing
        row = DirectoryConnection(
            name=name,
            server_host=server_host,
            port=port,
            use_ssl=use_ssl,
            base_dn=base_dn,
            bind_dn=bind_dn,
            bind_secret=None,
            last_status="configured",
            is_enabled=True,
        )
        self._session.add(row)
        self._session.flush()
        return row

    def add_sync_job(
        self,
        *,
        connection_id: uuid.UUID,
        job_type: str,
        status: str,
        objects_seen: int,
        message: str,
    ) -> SyncJob:
        job = SyncJob(
            connection_id=connection_id,
            job_type=job_type,
            status=status,
            started_at=datetime.now(UTC),
            finished_at=datetime.now(UTC),
            objects_seen=objects_seen,
            message=message,
        )
        self._session.add(job)
        self._session.flush()
        return job


class SystemSettingRepository:
    """Application settings. Secret values are stored but never returned."""

    def __init__(self, session: Session) -> None:
        self._session = session

    def count(self) -> int:
        return int(self._session.scalar(select(func.count()).select_from(SystemSetting)) or 0)

    def ensure(self, *, key: str, value: str, description: str, is_secret: bool = False) -> None:
        existing = self._session.scalar(select(SystemSetting).where(SystemSetting.key == key))
        if existing is not None:
            return
        self._session.add(
            SystemSetting(key=key, value=value, description=description, is_secret=is_secret)
        )
