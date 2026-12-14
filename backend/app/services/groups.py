"""Group management service abstraction (Demo Store / Future AD DS Integration)."""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import uuid4

from fastapi import HTTPException, status

from app.core.config import AppEnvironment, Settings
from app.integrations.ad.directory import ActiveDirectoryGroupService
from app.schemas.groups import (
    GroupCreateRequest,
    GroupDetailResponse,
    GroupDirectoryStats,
    GroupListResponse,
    GroupMemberSummary,
    GroupMutationResponse,
    GroupScope,
    GroupSortField,
    GroupSummary,
    GroupType,
    GroupUpdateRequest,
    SecurityClassification,
    SortOrder,
)
from app.schemas.users import UserActivityItem, UserGroupMembership
from app.services.audit import record_audit
from app.services.users import _demo_user_service

logger = logging.getLogger(__name__)

DEMO_GROUP_SOURCE = "Demo Local Store (Not AD)"
DEMO_GROUP_NOTICE = (
    "Demo mode active: groups and memberships are stored in local demo memory "
    "and are NOT created or modified in Microsoft Active Directory."
)


@dataclass
class _DemoGroupRecord:
    id: str
    name: str
    description: str
    group_type: GroupType
    scope: GroupScope
    security_classification: SecurityClassification
    managed_by: str
    distinguished_name: str
    member_ids: list[str] = field(default_factory=list)

    def to_summary(self) -> GroupSummary:
        return GroupSummary(
            id=self.id,
            name=self.name,
            description=self.description,
            group_type=self.group_type,
            scope=self.scope,
            security_classification=self.security_classification,
            managed_by=self.managed_by,
            distinguished_name=self.distinguished_name,
            member_count=len(self.member_ids),
            account_source=DEMO_GROUP_SOURCE,
            ad_synced=False,
        )


def _seed_demo_groups() -> list[_DemoGroupRecord]:
    return [
        _DemoGroupRecord(
            id="grp-01",
            name="SG-Cloud-Infrastructure-Admins",
            description="Privileged access to production Kubernetes, hypervisors, and IAM planes.",
            group_type="Security",
            scope="Global",
            security_classification="Privileged",
            managed_by="s.alimov",
            distinguished_name="CN=SG-Cloud-Infrastructure-Admins,OU=SecurityGroups,DC=oriftech,DC=demo",
            member_ids=["usr-002"],
        ),
        _DemoGroupRecord(
            id="grp-02",
            name="SG-Engineering-All",
            description="Baseline IT engineering tooling, Git repositories, and CI/CD SSO access.",
            group_type="Security",
            scope="Universal",
            security_classification="Department Standard",
            managed_by="s.alimov",
            distinguished_name="CN=SG-Engineering-All,OU=SecurityGroups,DC=oriftech,DC=demo",
            member_ids=["usr-001", "usr-008", "usr-011"],
        ),
        _DemoGroupRecord(
            id="grp-03",
            name="SG-Finance-ERP-Approvers",
            description="Authorized ERP payment and general ledger sign-off security group.",
            group_type="Security",
            scope="Global",
            security_classification="RBAC Access",
            managed_by="m.rakhimova",
            distinguished_name="CN=SG-Finance-ERP-Approvers,OU=SecurityGroups,DC=oriftech,DC=demo",
            member_ids=["usr-003", "usr-012"],
        ),
        _DemoGroupRecord(
            id="grp-04",
            name="SG-VPN-Corporate-Users",
            description="RADIUS / WireGuard corporate remote access entitlement.",
            group_type="Security",
            scope="Global",
            security_classification="RBAC Access",
            managed_by="s.alimov",
            distinguished_name="CN=SG-VPN-Corporate-Users,OU=SecurityGroups,DC=oriftech,DC=demo",
            member_ids=["usr-001", "usr-004", "usr-006", "usr-009", "usr-010"],
        ),
        _DemoGroupRecord(
            id="grp-05",
            name="DG-Finance-Treasury",
            description="Treasury and corporate banking correspondence distribution list.",
            group_type="Distribution",
            scope="Universal",
            security_classification="Distribution",
            managed_by="m.rakhimova",
            distinguished_name="CN=DG-Finance-Treasury,OU=DistributionLists,DC=oriftech,DC=demo",
            member_ids=["usr-003"],
        ),
        _DemoGroupRecord(
            id="grp-06",
            name="SG-Workstation-LocalAdmins",
            description="Tier-2 endpoint support local elevation group (LAPS-backed).",
            group_type="Security",
            scope="Domain Local",
            security_classification="Privileged",
            managed_by="s.alimov",
            distinguished_name="CN=SG-Workstation-LocalAdmins,OU=SecurityGroups,DC=oriftech,DC=demo",
            member_ids=["usr-002"],
        ),
        _DemoGroupRecord(
            id="grp-07",
            name="DG-Marketing-Campaigns",
            description="Marketing launch announcements and external agency coordination list.",
            group_type="Distribution",
            scope="Universal",
            security_classification="Distribution",
            managed_by="k.yusupova",
            distinguished_name="CN=DG-Marketing-Campaigns,OU=DistributionLists,DC=oriftech,DC=demo",
            member_ids=["usr-010"],
        ),
    ]


class DemoGroupDirectoryService:
    """In-memory demo group store used strictly when APP_ENV=demo."""

    def __init__(self) -> None:
        self._records: list[_DemoGroupRecord] = _seed_demo_groups()

    def reset(self) -> None:
        self._records = _seed_demo_groups()

    def _find_or_404(self, group_id: str) -> _DemoGroupRecord:
        for rec in self._records:
            if rec.id == group_id:
                return rec
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Group '{group_id}' was not found in the demo directory store.",
        )

    def list_groups(
        self,
        *,
        search: str | None = None,
        group_type: GroupType | None = None,
        classification: SecurityClassification | None = None,
        scope: GroupScope | None = None,
        sort_by: GroupSortField = "name",
        sort_order: SortOrder = "asc",
        page: int = 1,
        page_size: int = 10,
    ) -> GroupListResponse:
        stats = GroupDirectoryStats(
            total_groups=len(self._records),
            security_groups=sum(1 for g in self._records if g.group_type == "Security"),
            distribution_groups=sum(
                1 for g in self._records if g.group_type == "Distribution"
            ),
            privileged_groups=sum(
                1 for g in self._records if g.security_classification == "Privileged"
            ),
        )

        filtered = self._records
        if search and search.strip():
            q = search.strip().lower()
            filtered = [
                g
                for g in filtered
                if q in g.name.lower() or q in g.description.lower()
            ]
        if group_type:
            filtered = [g for g in filtered if g.group_type == group_type]
        if classification:
            filtered = [
                g for g in filtered if g.security_classification == classification
            ]
        if scope:
            filtered = [g for g in filtered if g.scope == scope]

        reverse = sort_order == "desc"

        def _sort_key(rec: _DemoGroupRecord) -> tuple[int, str]:
            if sort_by == "member_count":
                return (len(rec.member_ids), rec.name.lower())
            return (0, str(getattr(rec, sort_by, "")).lower())

        sorted_records = sorted(filtered, key=_sort_key, reverse=reverse)
        total = len(sorted_records)
        total_pages = max(1, math.ceil(total / page_size))
        safe_page = min(max(1, page), total_pages)
        start = (safe_page - 1) * page_size
        page_items = [
            rec.to_summary() for rec in sorted_records[start : start + page_size]
        ]

        return GroupListResponse(
            items=page_items,
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
            summary=stats,
            demo_mode=True,
            notice=DEMO_GROUP_NOTICE,
        )

    def get_group(self, group_id: str) -> GroupDetailResponse:
        rec = self._find_or_404(group_id)
        all_users = {u.id: u for u in _demo_user_service._records}

        members: list[GroupMemberSummary] = []
        for uid in rec.member_ids:
            u = all_users.get(uid)
            if u:
                members.append(
                    GroupMemberSummary(
                        id=u.id,
                        full_name=u.full_name,
                        username=u.username,
                        email=u.email,
                        department=u.department,
                        status=u.status,
                    )
                )

        member_set = set(rec.member_ids)
        available = [
            GroupMemberSummary(
                id=u.id,
                full_name=u.full_name,
                username=u.username,
                email=u.email,
                department=u.department,
                status=u.status,
            )
            for u in _demo_user_service._records
            if u.id not in member_set
        ]

        return GroupDetailResponse(
            **rec.to_summary().model_dump(),
            members=members,
            available_users=available,
            demo_mode=True,
            notice=DEMO_GROUP_NOTICE,
        )

    def create_group(
        self, payload: GroupCreateRequest, *, actor: str | None = None
    ) -> GroupMutationResponse:
        requested = payload.name.lower()
        if any(g.name.lower() == requested for g in self._records):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Group '{payload.name}' already exists.",
            )

        classification: SecurityClassification = payload.security_classification
        if payload.group_type == "Distribution":
            classification = "Distribution"

        container = (
            "OU=SecurityGroups"
            if payload.group_type == "Security"
            else "OU=DistributionLists"
        )
        new_rec = _DemoGroupRecord(
            id=f"grp-{uuid4().hex[:6]}",
            name=payload.name,
            description=payload.description,
            group_type=payload.group_type,
            scope=payload.scope,
            security_classification=classification,
            managed_by=payload.managed_by or "s.alimov",
            distinguished_name=f"CN={payload.name},{container},DC=oriftech,DC=demo",
            member_ids=[],
        )
        self._records.insert(0, new_rec)
        logger.info("Created demo group: name=%s id=%s", new_rec.name, new_rec.id)
        record_audit(
            actor=actor,
            action="GROUP_CREATED",
            category="Group Lifecycle",
            target_object=new_rec.name,
            detail="Group created in local demo store (not written to Active Directory).",
            metadata={
                "group_type": new_rec.group_type,
                "scope": new_rec.scope,
                "classification": new_rec.security_classification,
                "store": "demo",
            },
        )

        return GroupMutationResponse(
            group=new_rec.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"Group '{new_rec.name}' created in local demo store. "
                "No Active Directory group was created."
            ),
        )

    def update_group(
        self, group_id: str, payload: GroupUpdateRequest, *, actor: str | None = None
    ) -> GroupMutationResponse:
        rec = self._find_or_404(group_id)
        rec.description = payload.description
        logger.info("Updated demo group description: name=%s", rec.name)
        record_audit(
            actor=actor,
            action="GROUP_UPDATED",
            category="Group Lifecycle",
            target_object=rec.name,
            detail="Group description updated in local demo store.",
            metadata={"fields": ["description"], "store": "demo"},
        )

        return GroupMutationResponse(
            group=rec.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"Description for '{rec.name}' updated in local demo store. "
                "Active Directory was not modified."
            ),
        )

    def add_member(
        self, group_id: str, user_id: str, *, actor: str | None = None
    ) -> GroupMutationResponse:
        rec = self._find_or_404(group_id)
        user = _demo_user_service._find_or_404(user_id)

        if user_id in rec.member_ids:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"User '{user.username}' is already a member of '{rec.name}'.",
            )

        rec.member_ids.append(user_id)
        now_date = datetime.now(UTC).strftime("%Y-%m-%d")
        now_ts = datetime.now(UTC).strftime("%Y-%m-%d %H:%M")

        if not any(g.id == rec.id for g in user.groups):
            user.groups.append(
                UserGroupMembership(
                    id=rec.id,
                    name=rec.name,
                    scope=rec.scope,
                    group_type=rec.group_type,
                    assigned_at=now_date,
                )
            )
        user.activity_history.insert(
            0,
            UserActivityItem(
                id=f"ev-{uuid4().hex[:6]}",
                timestamp=now_ts,
                actor="demo-operator",
                action="DEMO_GROUP_MEMBER_ADDED",
                detail=f"Added to group '{rec.name}' in local demo store.",
                source_ip="127.0.0.1",
                result="success",
            ),
        )
        logger.info("Added user=%s to demo group=%s", user.username, rec.name)
        record_audit(
            actor=actor,
            action="GROUP_MEMBER_ADDED",
            category="Group Lifecycle",
            target_object=rec.name,
            detail=f"User '{user.username}' added to group in local demo store.",
            metadata={"user": user.username, "store": "demo"},
        )

        return GroupMutationResponse(
            group=rec.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"Added '{user.username}' to '{rec.name}' in local demo store. "
                "Active Directory was not modified."
            ),
        )

    def remove_member(
        self, group_id: str, user_id: str, *, actor: str | None = None
    ) -> GroupMutationResponse:
        rec = self._find_or_404(group_id)
        user = _demo_user_service._find_or_404(user_id)

        if user_id not in rec.member_ids:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User '{user.username}' is not a member of '{rec.name}'.",
            )

        rec.member_ids = [uid for uid in rec.member_ids if uid != user_id]
        user.groups = [g for g in user.groups if g.id != rec.id]
        now_ts = datetime.now(UTC).strftime("%Y-%m-%d %H:%M")
        user.activity_history.insert(
            0,
            UserActivityItem(
                id=f"ev-{uuid4().hex[:6]}",
                timestamp=now_ts,
                actor="demo-operator",
                action="DEMO_GROUP_MEMBER_REMOVED",
                detail=f"Removed from group '{rec.name}' in local demo store.",
                source_ip="127.0.0.1",
                result="success",
            ),
        )
        logger.info("Removed user=%s from demo group=%s", user.username, rec.name)
        record_audit(
            actor=actor,
            action="GROUP_MEMBER_REMOVED",
            category="Group Lifecycle",
            target_object=rec.name,
            detail=f"User '{user.username}' removed from group in local demo store.",
            metadata={"user": user.username, "store": "demo"},
        )

        return GroupMutationResponse(
            group=rec.to_summary(),
            demo_mode=True,
            ad_synced=False,
            message=(
                f"Removed '{user.username}' from '{rec.name}' in local demo store. "
                "Active Directory was not modified."
            ),
        )


_demo_group_service = DemoGroupDirectoryService()


def get_group_directory_service(
    settings: Settings,
) -> DemoGroupDirectoryService | ActiveDirectoryGroupService:
    """Return the active directory service.

    When ``AD_ENABLED`` is true and ``AD_SERVER`` is configured, real Active
    Directory is used via ``ActiveDirectoryGroupService``. In ``demo`` mode
    without AD configured, the in-memory demo store is used. In production
    without AD, endpoints are blocked with HTTP 501.
    """
    if settings.ad_is_configured:
        return ActiveDirectoryGroupService(settings)
    if settings.app_env != AppEnvironment.DEMO:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=(
                "Active Directory integration is not enabled. Set AD_ENABLED=true "
                "and configure AD_SERVER to manage real domain groups in production."
            ),
        )
    return _demo_group_service
