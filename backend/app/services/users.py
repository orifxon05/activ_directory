"""User management service abstraction.

In `demo` mode, operations run against an explicitly labeled in-memory demo store
and NEVER claim records are created or synchronized in Active Directory.
In `production` mode, endpoints fail cleanly with HTTP 501 until real AD DS
user management modules are implemented.
"""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import uuid4

from fastapi import HTTPException, status

from app.core.config import AppEnvironment, Settings
from app.integrations.ad.directory import ActiveDirectoryUserService
from app.schemas.users import (
    AccountStatus,
    SortOrder,
    UserActivityItem,
    UserCreateRequest,
    UserDetailResponse,
    UserDirectoryStats,
    UserGroupMembership,
    UserListResponse,
    UserMutationResponse,
    UserSortField,
    UserSummary,
    UserUpdateRequest,
)
from app.services.audit import record_audit

logger = logging.getLogger(__name__)

DEMO_ACCOUNT_SOURCE = "Demo Local Store (Not AD)"
DEMO_NOTICE = (
    "Demo mode active: records are stored in local demo memory and are NOT "
    "created, modified, or synchronized in Microsoft Active Directory."
)


@dataclass
class _DemoUserRecord:
    id: str
    first_name: str
    last_name: str
    username: str
    email: str
    department: str
    job_title: str
    description: str
    status: AccountStatus
    distinguished_name: str
    mfa_enrolled: bool
    last_logon: str | None
    groups: list[UserGroupMembership] = field(default_factory=list)
    activity_history: list[UserActivityItem] = field(default_factory=list)

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def to_summary(self) -> UserSummary:
        return UserSummary(
            id=self.id,
            first_name=self.first_name,
            last_name=self.last_name,
            full_name=self.full_name,
            username=self.username,
            email=self.email,
            department=self.department,
            job_title=self.job_title,
            description=self.description,
            status=self.status,
            account_source=DEMO_ACCOUNT_SOURCE,
            ad_synced=False,
            last_synced_at=None,
            sync_status_label="Not synced (Demo)",
            distinguished_name=self.distinguished_name,
            mfa_enrolled=self.mfa_enrolled,
            last_logon=self.last_logon,
        )


def _seed_demo_users() -> list[_DemoUserRecord]:
    return [
        _DemoUserRecord(
            id="usr-001",
            first_name="Azizbek",
            last_name="Karimov",
            username="a.karimov",
            email="a.karimov@oriftech.demo",
            department="Administration",
            job_title="Chief Operations Administrator",
            description="Corporate administration and executive governance oversight.",
            status="active",
            distinguished_name=(
                "CN=Azizbek Karimov,OU=Administration,OU=ORIFTECH,DC=oriftech,DC=demo"
            ),
            mfa_enrolled=True,
            last_logon="2026-12-05 09:38",
            groups=[
                UserGroupMembership(
                    id="grp-02",
                    name="SG-Engineering-All",
                    scope="Universal",
                    group_type="Security",
                    assigned_at="2025-03-14",
                ),
                UserGroupMembership(
                    id="grp-04",
                    name="SG-VPN-Corporate-Users",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-03-14",
                ),
            ],
            activity_history=[
                UserActivityItem(
                    id="ev-101",
                    timestamp="2026-12-05 09:38",
                    actor="a.karimov",
                    action="DEMO_SESSION_PREVIEW",
                    detail="Simulated Kerberos SSO workstation logon event",
                    source_ip="10.24.18.42",
                    result="success",
                ),
            ],
        ),
        _DemoUserRecord(
            id="usr-002",
            first_name="Sardorbek",
            last_name="Alimov",
            username="s.alimov",
            email="s.alimov@oriftech.demo",
            department="IT Department",
            job_title="Principal IAM Architect",
            description="Leads Active Directory security architecture and RBAC governance.",
            status="active",
            distinguished_name="CN=Sardorbek Alimov,OU=IT,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 09:31",
            groups=[
                UserGroupMembership(
                    id="grp-01",
                    name="SG-Cloud-Infrastructure-Admins",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-01-10",
                ),
                UserGroupMembership(
                    id="grp-06",
                    name="SG-Workstation-LocalAdmins",
                    scope="Domain Local",
                    group_type="Security",
                    assigned_at="2025-02-01",
                ),
            ],
            activity_history=[
                UserActivityItem(
                    id="ev-102",
                    timestamp="2026-12-05 09:31",
                    actor="s.alimov",
                    action="DEMO_MFA_CHALLENGE",
                    detail="Simulated OIDC + hardware token verification",
                    source_ip="10.24.4.19",
                    result="success",
                ),
            ],
        ),
        _DemoUserRecord(
            id="usr-003",
            first_name="Malika",
            last_name="Rakhimova",
            username="m.rakhimova",
            email="m.rakhimova@oriftech.demo",
            department="Finance",
            job_title="Head of Internal Audit",
            description="Oversees SOX compliance, ERP approvals, and quarterly access reviews.",
            status="active",
            distinguished_name="CN=Malika Rakhimova,OU=Finance,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 08:14",
            groups=[
                UserGroupMembership(
                    id="grp-03",
                    name="SG-Finance-ERP-Approvers",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-04-02",
                ),
                UserGroupMembership(
                    id="grp-05",
                    name="DG-Finance-Treasury",
                    scope="Universal",
                    group_type="Distribution",
                    assigned_at="2025-04-02",
                ),
            ],
            activity_history=[
                UserActivityItem(
                    id="ev-103",
                    timestamp="2026-12-05 08:14",
                    actor="m.rakhimova",
                    action="DEMO_AUDIT_EXPORT_VIEW",
                    detail="Viewed simulated quarterly access attestation",
                    source_ip="10.24.30.15",
                    result="success",
                ),
            ],
        ),
        _DemoUserRecord(
            id="usr-004",
            first_name="Temur",
            last_name="Isroilov",
            username="t.isroilov",
            email="t.isroilov@oriftech.demo",
            department="Marketing",
            job_title="Digital Campaign Lead",
            description="Brand growth and enterprise marketing automation.",
            status="locked",
            distinguished_name="CN=Temur Isroilov,OU=Marketing,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-04 17:42",
            groups=[
                UserGroupMembership(
                    id="grp-04",
                    name="SG-VPN-Corporate-Users",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-06-21",
                ),
            ],
            activity_history=[
                UserActivityItem(
                    id="ev-104",
                    timestamp="2026-12-05 09:11",
                    actor="system-policy",
                    action="DEMO_LOCKOUT_THRESHOLD",
                    detail="Simulated lockout after 5 invalid authentication attempts",
                    source_ip="198.51.100.77",
                    result="failed",
                ),
            ],
        ),
        _DemoUserRecord(
            id="usr-005",
            first_name="Jasur",
            last_name="Nazarov",
            username="j.nazarov",
            email="j.nazarov@oriftech.demo",
            department="Administration",
            job_title="Facilities Coordinator",
            description="Offboarded administration coordinator account retained for audit.",
            status="disabled",
            distinguished_name="CN=Jasur Nazarov,OU=Administration,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=False,
            last_logon="2026-11-18 14:05",
            groups=[],
            activity_history=[
                UserActivityItem(
                    id="ev-105",
                    timestamp="2026-11-19 09:00",
                    actor="iam-helpdesk",
                    action="DEMO_ACCOUNT_DISABLED",
                    detail="Account disabled during simulated offboarding #482",
                    source_ip="10.24.8.51",
                    result="success",
                ),
            ],
        ),
        _DemoUserRecord(
            id="usr-006",
            first_name="Nilufar",
            last_name="Umarova",
            username="n.umarova",
            email="n.umarova@oriftech.demo",
            department="HR Department",
            job_title="People Operations Director",
            description="Coordinates employee onboarding and offboarding workflows.",
            status="active",
            distinguished_name="CN=Nilufar Umarova,OU=HR,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 09:05",
            groups=[
                UserGroupMembership(
                    id="grp-04",
                    name="SG-VPN-Corporate-Users",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-02-19",
                ),
            ],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-007",
            first_name="Bekzod",
            last_name="Khasanov",
            username="ext.khasanov",
            email="ext.khasanov@oriftech.demo",
            department="HR Department",
            job_title="External HR Specialist",
            description="Temporary contractor account disabled due to 90-day inactivity.",
            status="disabled",
            distinguished_name="CN=Bekzod Khasanov,OU=HR,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=False,
            last_logon="2026-09-02 11:19",
            groups=[],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-008",
            first_name="Dilnoza",
            last_name="Saidova",
            username="d.saidova",
            email="d.saidova@oriftech.demo",
            department="IT Department",
            job_title="Senior Site Reliability Engineer",
            description="Kubernetes infrastructure and observability reliability lead.",
            status="active",
            distinguished_name="CN=Dilnoza Saidova,OU=IT,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 09:20",
            groups=[
                UserGroupMembership(
                    id="grp-02",
                    name="SG-Engineering-All",
                    scope="Universal",
                    group_type="Security",
                    assigned_at="2025-05-11",
                ),
            ],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-009",
            first_name="Otabek",
            last_name="Mirzaev",
            username="o.mirzaev",
            email="o.mirzaev@oriftech.demo",
            department="IT Department",
            job_title="SOC Analyst II",
            description="SIEM monitoring, threat hunting, and identity incident response.",
            status="active",
            distinguished_name="CN=Otabek Mirzaev,OU=IT,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 07:55",
            groups=[
                UserGroupMembership(
                    id="grp-04",
                    name="SG-VPN-Corporate-Users",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-07-03",
                ),
            ],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-010",
            first_name="Kamola",
            last_name="Yusupova",
            username="k.yusupova",
            email="k.yusupova@oriftech.demo",
            department="Marketing",
            job_title="Director of Brand & Marketing",
            description="Leads corporate communications, events, and partner marketing.",
            status="active",
            distinguished_name="CN=Kamola Yusupova,OU=Marketing,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 08:47",
            groups=[
                UserGroupMembership(
                    id="grp-04",
                    name="SG-VPN-Corporate-Users",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-03-01",
                ),
            ],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-011",
            first_name="Farrukh",
            last_name="Rustamov",
            username="f.rustamov",
            email="f.rustamov@oriftech.demo",
            department="IT Department",
            job_title="Backend Platform Engineer",
            description="Identity API and Python services engineering.",
            status="active",
            distinguished_name="CN=Farrukh Rustamov,OU=IT,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-05 09:12",
            groups=[
                UserGroupMembership(
                    id="grp-02",
                    name="SG-Engineering-All",
                    scope="Universal",
                    group_type="Security",
                    assigned_at="2025-08-19",
                ),
            ],
            activity_history=[],
        ),
        _DemoUserRecord(
            id="usr-012",
            first_name="Zarina",
            last_name="Kadirova",
            username="z.kadirova",
            email="z.kadirova@oriftech.demo",
            department="Finance",
            job_title="Senior Financial Controller",
            description="Corporate treasury controls and vendor payment approvals.",
            status="active",
            distinguished_name="CN=Zarina Kadirova,OU=Finance,OU=ORIFTECH,DC=oriftech,DC=demo",
            mfa_enrolled=True,
            last_logon="2026-12-04 19:03",
            groups=[
                UserGroupMembership(
                    id="grp-03",
                    name="SG-Finance-ERP-Approvers",
                    scope="Global",
                    group_type="Security",
                    assigned_at="2025-09-01",
                ),
            ],
            activity_history=[],
        ),
    ]


class DemoUserDirectoryService:
    """In-memory demo user store used strictly when APP_ENV=demo."""

    def __init__(self) -> None:
        self._records: list[_DemoUserRecord] = _seed_demo_users()

    def reset(self) -> None:
        """Restore initial seeded demo records (used by tests)."""
        self._records = _seed_demo_users()

    def _find_or_404(self, user_id: str) -> _DemoUserRecord:
        for record in self._records:
            if record.id == user_id:
                return record
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User '{user_id}' was not found in the demo directory store.",
        )

    def list_users(
        self,
        *,
        search: str | None = None,
        department: str | None = None,
        account_status: AccountStatus | None = None,
        sort_by: UserSortField = "full_name",
        sort_order: SortOrder = "asc",
        page: int = 1,
        page_size: int = 10,
    ) -> UserListResponse:
        stats = UserDirectoryStats(
            total_users=len(self._records),
            active_users=sum(1 for r in self._records if r.status == "active"),
            disabled_users=sum(1 for r in self._records if r.status == "disabled"),
            locked_users=sum(1 for r in self._records if r.status == "locked"),
        )
        departments = sorted({r.department for r in self._records})

        filtered = self._records
        if search and search.strip():
            q = search.strip().lower()
            filtered = [
                r
                for r in filtered
                if q in r.username.lower()
                or q in r.full_name.lower()
                or q in r.email.lower()
            ]
        if department and department.strip() and department != "all":
            filtered = [r for r in filtered if r.department == department]
        if account_status:
            filtered = [r for r in filtered if r.status == account_status]

        reverse = sort_order == "desc"

        def _sort_key(rec: _DemoUserRecord) -> str:
            if sort_by == "full_name":
                return rec.full_name.lower()
            if sort_by == "account_source":
                return DEMO_ACCOUNT_SOURCE.lower()
            if sort_by == "last_synced_at":
                return rec.last_logon or ""
            return str(getattr(rec, sort_by, "")).lower()

        sorted_records = sorted(filtered, key=_sort_key, reverse=reverse)
        total = len(sorted_records)
        total_pages = max(1, math.ceil(total / page_size))
        safe_page = min(max(1, page), total_pages)
        start = (safe_page - 1) * page_size
        page_items = [
            rec.to_summary() for rec in sorted_records[start : start + page_size]
        ]

        return UserListResponse(
            items=page_items,
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
            departments=departments,
            summary=stats,
            demo_mode=True,
            notice=DEMO_NOTICE,
        )

    def get_user(self, user_id: str) -> UserDetailResponse:
        record = self._find_or_404(user_id)
        summary = record.to_summary()
        return UserDetailResponse(
            **summary.model_dump(),
            groups=record.groups,
            activity_history=record.activity_history,
            demo_mode=True,
            notice=DEMO_NOTICE,
        )

    def create_user(
        self, payload: UserCreateRequest, *, actor: str | None = None
    ) -> UserMutationResponse:
        # Check duplicate username (case-insensitive)
        requested_username = payload.username.lower()
        for existing in self._records:
            if existing.username.lower() == requested_username:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Username '{payload.username}' already exists.",
                )

        # Password is validated via Pydantic SecretStr; never logged or stored in plaintext.
        _ = payload.initial_password.get_secret_value()

        now_label = datetime.now(UTC).strftime("%Y-%m-%d %H:%M")
        new_id = f"usr-{uuid4().hex[:6]}"
        record = _DemoUserRecord(
            id=new_id,
            first_name=payload.first_name,
            last_name=payload.last_name,
            username=payload.username,
            email=payload.email,
            department=payload.department,
            job_title=payload.job_title,
            description=payload.description,
            status="active",
            distinguished_name=(
                f"CN={payload.first_name} {payload.last_name},"
                f"OU=DemoPending,DC=oriftech,DC=demo"
            ),
            mfa_enrolled=False,
            last_logon=None,
            groups=[],
            activity_history=[
                UserActivityItem(
                    id=f"ev-{uuid4().hex[:6]}",
                    timestamp=now_label,
                    actor="demo-operator",
                    action="DEMO_USER_CREATED",
                    detail=(
                        "User created in local demo store (initial password validated "
                        "and discarded; not written to Active Directory)."
                    ),
                    source_ip="127.0.0.1",
                    result="success",
                )
            ],
        )
        self._records.insert(0, record)
        logger.info("Created demo user record: username=%s id=%s", record.username, record.id)
        record_audit(
            actor=actor,
            action="USER_CREATED",
            category="User Lifecycle",
            target_object=record.username,
            detail="User account created in local demo store (not written to Active Directory).",
            metadata={
                "department": record.department,
                "job_title": record.job_title,
                "store": "demo",
            },
        )

        return UserMutationResponse(
            user=record.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"User '{record.username}' created in local demo store. "
                "No Active Directory account was created."
            ),
        )

    def update_user(
        self, user_id: str, payload: UserUpdateRequest, *, actor: str | None = None
    ) -> UserMutationResponse:
        record = self._find_or_404(user_id)
        record.first_name = payload.first_name
        record.last_name = payload.last_name
        record.email = payload.email
        record.department = payload.department
        record.job_title = payload.job_title
        record.description = payload.description

        now_label = datetime.now(UTC).strftime("%Y-%m-%d %H:%M")
        record.activity_history.insert(
            0,
            UserActivityItem(
                id=f"ev-{uuid4().hex[:6]}",
                timestamp=now_label,
                actor="demo-operator",
                action="DEMO_USER_UPDATED",
                detail="Profile attributes updated in local demo store.",
                source_ip="127.0.0.1",
                result="success",
            ),
        )
        logger.info("Updated demo user record: username=%s id=%s", record.username, record.id)
        record_audit(
            actor=actor,
            action="USER_UPDATED",
            category="User Lifecycle",
            target_object=record.username,
            detail="User profile attributes updated in local demo store.",
            metadata={
                "fields": [
                    "first_name",
                    "last_name",
                    "email",
                    "department",
                    "job_title",
                    "description",
                ],
                "store": "demo",
            },
        )

        return UserMutationResponse(
            user=record.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"User '{record.username}' updated in local demo store. "
                "Changes were not written to Active Directory."
            ),
        )

    def set_account_status(
        self, user_id: str, new_status: AccountStatus, *, actor: str | None = None
    ) -> UserMutationResponse:
        record = self._find_or_404(user_id)
        record.status = new_status
        now_label = datetime.now(UTC).strftime("%Y-%m-%d %H:%M")
        action_name = (
            "DEMO_ACCOUNT_ENABLED"
            if new_status == "active"
            else "DEMO_ACCOUNT_DISABLED"
        )
        record.activity_history.insert(
            0,
            UserActivityItem(
                id=f"ev-{uuid4().hex[:6]}",
                timestamp=now_label,
                actor="demo-operator",
                action=action_name,
                detail=f"Account status changed to '{new_status}' in local demo store.",
                source_ip="127.0.0.1",
                result="success",
            ),
        )
        logger.info(
            "Updated demo user status: username=%s status=%s",
            record.username,
            new_status,
        )
        record_audit(
            actor=actor,
            action=(
                "USER_ENABLED" if new_status == "active" else "USER_DISABLED"
            ),
            category="User Lifecycle",
            target_object=record.username,
            detail=f"Account status changed to '{new_status}' in local demo store.",
            metadata={"status": new_status, "store": "demo"},
        )
        return UserMutationResponse(
            user=record.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"Account '{record.username}' marked '{new_status}' in local demo store. "
                "Active Directory was not modified."
            ),
        )


_demo_user_service = DemoUserDirectoryService()


def get_user_directory_service(
    settings: Settings,
) -> DemoUserDirectoryService | ActiveDirectoryUserService:
    """Return the active directory service.

    When ``AD_ENABLED`` is true and ``AD_SERVER`` is configured, real Active
    Directory is used via ``ActiveDirectoryUserService`` and nothing is copied
    into PostgreSQL. In ``demo`` mode without AD configured, the in-memory
    demo store is used. In production without AD, endpoints are blocked with
    HTTP 501.
    """
    if settings.ad_is_configured:
        return ActiveDirectoryUserService(settings)
    if settings.app_env != AppEnvironment.DEMO:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                "Active Directory integration is not enabled. Set AD_ENABLED=true "
                "and configure AD_SERVER to manage real domain users in production."
            ),
        )
    return _demo_user_service
