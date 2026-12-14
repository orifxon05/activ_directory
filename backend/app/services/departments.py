"""Department management & Organizational Unit (OU) hierarchy service."""

from __future__ import annotations

from dataclasses import dataclass

from app.core.config import AppEnvironment, Settings
from app.integrations.ad.ou_mapper import ROOT_OU_NAME, ActiveDirectoryOuMapper
from app.schemas.departments import (
    DepartmentItem,
    DepartmentListResponse,
    DepartmentStatus,
    OrganizationalUnitNode,
)
from app.services.users import _demo_user_service

ARCHITECTURE_NOTE = (
    "Organizational Units (OUs) are hierarchical Active Directory containers "
    "used for administrative delegation and Group Policy (GPO) application. "
    "They are distinct from Security Groups, which govern access permissions."
)


@dataclass(frozen=True)
class _DepartmentBlueprint:
    id: str
    name: str
    ou_name: str
    description: str
    manager: str
    status: DepartmentStatus


CANONICAL_DEPARTMENTS: tuple[_DepartmentBlueprint, ...] = (
    _DepartmentBlueprint(
        id="dept-administration",
        name="Administration",
        ou_name="Administration",
        description=(
            "Executive leadership, corporate governance, facilities, and office operations."
        ),
        manager="Azizbek Karimov",
        status="active",
    ),
    _DepartmentBlueprint(
        id="dept-it",
        name="IT Department",
        ou_name="IT",
        description=(
            "Enterprise infrastructure, IAM engineering, SOC operations, and internal platforms."
        ),
        manager="Sardorbek Alimov",
        status="active",
    ),
    _DepartmentBlueprint(
        id="dept-finance",
        name="Finance",
        ou_name="Finance",
        description="Corporate treasury, accounting controls, ERP approvals, and internal audit.",
        manager="Malika Rakhimova",
        status="active",
    ),
    _DepartmentBlueprint(
        id="dept-hr",
        name="HR Department",
        ou_name="HR",
        description="People operations, talent onboarding, offboarding lifecycle, and compliance.",
        manager="Nilufar Umarova",
        status="active",
    ),
    _DepartmentBlueprint(
        id="dept-marketing",
        name="Marketing",
        ou_name="Marketing",
        description="Brand strategy, digital campaigns, partner communications, and events.",
        manager="Kamola Yusupova",
        status="active",
    ),
)


def list_departments_and_ous(settings: Settings) -> DepartmentListResponse:
    """Return the 5 canonical ORIFTECH departments and OU hierarchy.

    - In `demo` mode: computes user counts from the local demo user store and marks
      records clearly as Demo Preview (not live Active Directory data).
    - In `production` mode: maps each department to its real AD OU Distinguished Name
      and checks real AD OU presence via `ActiveDirectoryOuMapper` without faking
      user counts.
    """
    mapper = ActiveDirectoryOuMapper(settings)
    is_demo = settings.app_env == AppEnvironment.DEMO

    if is_demo:
        user_counts: dict[str, int] = {}
        for user in _demo_user_service._records:
            user_counts[user.department] = user_counts.get(user.department, 0) + 1

        discovery_status = "demo_preview"
        discovered_dns: frozenset[str] = frozenset()
        data_source = "Demo Local Store (Not AD)"
        notice = (
            "Demo mode active: department user counts come from the local demo "
            "store and OU mappings illustrate the target ORIFTECH AD structure."
        )
    else:
        discovery = mapper.discover_real_ous()
        discovery_status = discovery.status  # type: ignore[assignment]
        discovered_dns = discovery.discovered_dns
        user_counts = {}
        data_source = "Active Directory OU Mapping"
        notice = (
            "Production mode: departments are mapped to real Active Directory "
            "Organizational Unit DNs. Live user-count sync awaits Phase 2 AD queries."
        )

    items: list[DepartmentItem] = []
    ou_children: list[OrganizationalUnitNode] = []

    for bp in CANONICAL_DEPARTMENTS:
        ou_dn = mapper.department_ou_dn(bp.ou_name)
        ad_verified = (not is_demo) and (
            ou_dn.lower() in {dn.lower() for dn in discovered_dns}
        )
        dept_status: DepartmentStatus = (
            bp.status
            if is_demo or ad_verified
            else "pending_sync"
        )
        count = user_counts.get(bp.name, 0)

        items.append(
            DepartmentItem(
                id=bp.id,
                name=bp.name,
                description=bp.description,
                manager=bp.manager,
                user_count=count,
                ou_name=bp.ou_name,
                ou_distinguished_name=ou_dn,
                status=dept_status,
                data_source=data_source,
                ad_verified=ad_verified,
            )
        )

        ou_children.append(
            OrganizationalUnitNode(
                ou_name=bp.ou_name,
                distinguished_name=ou_dn,
                parent_ou=ROOT_OU_NAME,
                department_name=bp.name,
                user_count=count,
                ad_verified=ad_verified,
                children=[],
            )
        )

    root_dn = mapper.root_ou_dn()
    root_verified = (not is_demo) and (
        root_dn.lower() in {dn.lower() for dn in discovered_dns}
    )

    hierarchy = OrganizationalUnitNode(
        ou_name=ROOT_OU_NAME,
        distinguished_name=root_dn,
        parent_ou=None,
        department_name="ORIFTECH Enterprise Root",
        user_count=sum(item.user_count for item in items),
        ad_verified=root_verified,
        children=ou_children,
    )

    return DepartmentListResponse(
        items=items,
        ou_hierarchy=hierarchy,
        total_departments=len(items),
        total_users=sum(item.user_count for item in items),
        demo_mode=is_demo,
        ad_ou_discovery_status=discovery_status,  # type: ignore[arg-type]
        architecture_note=ARCHITECTURE_NOTE,
        notice=notice,
    )
