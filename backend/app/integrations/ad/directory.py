"""Live Active Directory reads and writes.

PostgreSQL is never used as a cache of these user or group objects.
"""

from __future__ import annotations

import logging
import math
import uuid
from collections.abc import Iterator
from contextlib import contextmanager

from fastapi import HTTPException, status
from ldap3 import MODIFY_ADD, MODIFY_DELETE, MODIFY_REPLACE, Connection
from ldap3.core.exceptions import LDAPException
from ldap3.utils.conv import escape_filter_chars

from app.core.config import Settings
from app.integrations.ad.client import ActiveDirectoryClient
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
from app.schemas.users import (
    AccountStatus,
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
from app.utils.pagination import paginate

logger = logging.getLogger(__name__)

ACCOUNT_SOURCE = "Microsoft Active Directory"
DIRECTORY_NOTICE = (
    "This response was read from Active Directory. PostgreSQL does not store "
    "these user or group accounts."
)
ACCOUNT_DISABLE = 0x0002
NORMAL_ACCOUNT = 0x0200
SEARCH_LIMIT = 500

USER_ATTRIBUTES = [
    "objectGUID",
    "givenName",
    "sn",
    "displayName",
    "sAMAccountName",
    "mail",
    "userPrincipalName",
    "department",
    "title",
    "description",
    "userAccountControl",
    "distinguishedName",
    "memberOf",
    "lockoutTime",
]
GROUP_ATTRIBUTES = [
    "objectGUID",
    "cn",
    "description",
    "groupType",
    "managedBy",
    "distinguishedName",
    "member",
]


def _first(value: object, default: str = "") -> str:
    if value is None:
        return default
    if isinstance(value, list):
        if not value:
            return default
        return str(value[0])
    return str(value)


def _guid(value: object) -> str:
    raw = value[0] if isinstance(value, list) and value else value
    if isinstance(raw, bytes) and len(raw) == 16:
        return str(uuid.UUID(bytes_le=raw))
    if isinstance(raw, str) and raw:
        return raw
    return uuid.uuid4().hex


def guid_ldap_filter(object_id: str) -> str:
    """Build an objectGUID equality filter from a canonical UUID string."""
    try:
        parsed = uuid.UUID(object_id)
    except ValueError:
        safe = escape_filter_chars(object_id)
        return f"(sAMAccountName={safe})"
    escaped = "".join(f"\\{byte:02x}" for byte in parsed.bytes_le)
    return f"(objectGUID={escaped})"


def account_status(user_account_control: int, lockout_time: int) -> AccountStatus:
    """Map AD account flags to the API status vocabulary."""
    if lockout_time > 0:
        return "locked"
    if user_account_control & ACCOUNT_DISABLE:
        return "disabled"
    return "active"


def group_scope_and_type(group_type: int) -> tuple[GroupType, GroupScope, SecurityClassification]:
    """Decode the AD groupType bitfield."""
    security_enabled = bool(group_type & 0x80000000)
    kind: GroupType = "Security" if security_enabled else "Distribution"
    if group_type & 0x4:
        scope: GroupScope = "Domain Local"
    elif group_type & 0x8:
        scope = "Universal"
    else:
        scope = "Global"
    classification: SecurityClassification = (
        "Distribution" if kind == "Distribution" else "Department Standard"
    )
    return kind, scope, classification


def group_type_value(kind: GroupType, scope: GroupScope) -> int:
    """Encode an API group type into the AD groupType integer."""
    scope_bit = {"Global": 0x2, "Domain Local": 0x4, "Universal": 0x8}[scope]
    security_bit = 0x80000000 if kind == "Security" else 0
    return scope_bit | security_bit


class _DirectorySession:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    @contextmanager
    def connection(self) -> Iterator[Connection]:
        client = ActiveDirectoryClient(self._settings)
        if not client.is_enabled():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Active Directory is not enabled. Set AD_ENABLED=true "
                    "and configure AD_SERVER."
                ),
            )
        if not self._settings.ad_base_dn:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="AD_BASE_DN is required to query Active Directory.",
            )
        conn: Connection | None = None
        try:
            server = client._build_server()
            bind_dn = self._settings.ad_bind_dn_resolved
            bind_password = self._settings.ad_bind_password
            if bind_dn and bind_password:
                conn = Connection(
                    server,
                    user=bind_dn,
                    password=bind_password.get_secret_value(),
                    auto_bind=True,
                    receive_timeout=self._settings.ad_timeout_seconds,
                )
            else:
                conn = Connection(
                    server,
                    auto_bind=True,
                    receive_timeout=self._settings.ad_timeout_seconds,
                )
            yield conn
        except HTTPException:
            raise
        except (LDAPException, OSError, ValueError) as exc:
            logger.warning("Active Directory operation failed: %s", exc.__class__.__name__)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Active Directory request failed ({exc.__class__.__name__}).",
            ) from exc
        finally:
            if conn is not None:
                try:
                    conn.unbind()
                except LDAPException:
                    pass

    def _require_entry(self, conn: Connection, object_id: str, object_class: str) -> dict:
        search_filter = f"(&(objectClass={object_class}){guid_ldap_filter(object_id)})"
        attributes = USER_ATTRIBUTES if object_class == "user" else GROUP_ATTRIBUTES
        conn.search(
            search_base=self._settings.ad_base_dn or "",
            search_filter=search_filter,
            attributes=attributes,
            size_limit=1,
        )
        if not conn.entries:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Directory object '{object_id}' was not found in Active Directory.",
            )
        return conn.entries[0].entry_attributes_as_dict | {
            "distinguishedName": [conn.entries[0].entry_dn]
        }


def _user_summary(attributes: dict, distinguished_name: str) -> UserSummary:
    uac = int(_first(attributes.get("userAccountControl"), "512") or "512")
    lockout = int(_first(attributes.get("lockoutTime"), "0") or "0")
    first_name = _first(attributes.get("givenName"), "Unknown")
    last_name = _first(attributes.get("sn"), "User")
    username = _first(attributes.get("sAMAccountName"))
    email = _first(attributes.get("mail")) or _first(attributes.get("userPrincipalName"))
    return UserSummary(
        id=_guid(attributes.get("objectGUID")),
        first_name=first_name,
        last_name=last_name,
        full_name=f"{first_name} {last_name}".strip(),
        username=username,
        email=email,
        department=_first(attributes.get("department"), "Unassigned"),
        job_title=_first(attributes.get("title"), "Unspecified"),
        description=_first(attributes.get("description")),
        status=account_status(uac, lockout),
        account_source=ACCOUNT_SOURCE,
        ad_synced=True,
        last_synced_at=None,
        sync_status_label="Read from Active Directory",
        distinguished_name=distinguished_name,
        mfa_enrolled=False,
        last_logon=None,
    )


def _memberships(attributes: dict) -> list[UserGroupMembership]:
    raw = attributes.get("memberOf") or []
    if isinstance(raw, str):
        raw = [raw]
    memberships: list[UserGroupMembership] = []
    for dn in raw:
        cn = dn.split(",", 1)[0].removeprefix("CN=")
        memberships.append(
            UserGroupMembership(
                id=cn,
                name=cn,
                scope="Global",
                group_type="Security",
                assigned_at="",
            )
        )
    return memberships


class ActiveDirectoryUserService:
    """User lifecycle against Active Directory. Nothing is copied into PostgreSQL."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._session = _DirectorySession(settings)

    def list_users(
        self,
        *,
        search: str | None = None,
        department: str | None = None,
        account_status_filter: AccountStatus | None = None,
        sort_by: UserSortField = "full_name",
        sort_order: SortOrder = "asc",
        page: int = 1,
        page_size: int = 10,
        account_status: AccountStatus | None = None,
    ) -> UserListResponse:
        selected_status = account_status if account_status is not None else account_status_filter
        clauses = ["(objectCategory=person)", "(objectClass=user)", "(!(objectClass=computer))"]
        if search and search.strip():
            safe = escape_filter_chars(search.strip())
            clauses.append(
                f"(|(sAMAccountName=*{safe}*)(displayName=*{safe}*)(mail=*{safe}*))"
            )
        if department and department.strip() and department != "all":
            clauses.append(f"(department={escape_filter_chars(department.strip())})")
        ldap_filter = f"(&{''.join(clauses)})"
        with self._session.connection() as conn:
            conn.search(
                search_base=self._settings.ad_base_dn or "",
                search_filter=ldap_filter,
                attributes=USER_ATTRIBUTES,
                size_limit=SEARCH_LIMIT,
            )
            summaries = [
                _user_summary(entry.entry_attributes_as_dict, entry.entry_dn)
                for entry in conn.entries
            ]
        if selected_status:
            summaries = [item for item in summaries if item.status == selected_status]
        reverse = sort_order == "desc"
        summaries.sort(key=lambda item: str(getattr(item, sort_by, "")).lower(), reverse=reverse)
        departments = sorted({item.department for item in summaries})
        page_items, total, safe_page, total_pages = paginate(
            summaries, page=page, page_size=page_size
        )
        stats = UserDirectoryStats(
            total_users=total,
            active_users=sum(1 for item in summaries if item.status == "active"),
            disabled_users=sum(1 for item in summaries if item.status == "disabled"),
            locked_users=sum(1 for item in summaries if item.status == "locked"),
        )
        notice = DIRECTORY_NOTICE
        if len(conn_truncated := summaries) >= SEARCH_LIMIT:
            notice = f"{DIRECTORY_NOTICE} Results are limited to {SEARCH_LIMIT} accounts."
        _ = conn_truncated
        _ = math
        return UserListResponse(
            items=page_items,
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
            departments=departments,
            summary=stats,
            demo_mode=False,
            notice=notice,
        )

    def get_user(self, user_id: str) -> UserDetailResponse:
        with self._session.connection() as conn:
            attributes = self._session._require_entry(conn, user_id, "user")
        summary = _user_summary(attributes, _first(attributes.get("distinguishedName")))
        return UserDetailResponse(
            **summary.model_dump(),
            groups=_memberships(attributes),
            activity_history=[],
            demo_mode=False,
            notice=DIRECTORY_NOTICE,
        )

    def create_user(
        self, payload: UserCreateRequest, *, actor: str | None = None
    ) -> UserMutationResponse:
        password = payload.initial_password.get_secret_value()
        common_name = f"{payload.first_name} {payload.last_name}"
        distinguished_name = f"CN={common_name},{self._settings.ad_base_dn}"
        encoded_password = f'"{password}"'.encode("utf-16-le")
        attributes = {
            "objectClass": ["top", "person", "organizationalPerson", "user"],
            "sAMAccountName": payload.username,
            "userPrincipalName": payload.email,
            "givenName": payload.first_name,
            "sn": payload.last_name,
            "displayName": common_name,
            "mail": payload.email,
            "department": payload.department,
            "title": payload.job_title,
            "description": payload.description,
            "userAccountControl": NORMAL_ACCOUNT,
            "unicodePwd": encoded_password,
        }
        with self._session.connection() as conn:
            created = conn.add(distinguished_name, attributes=attributes)
            if not created:
                description = _first(
                    conn.result.get("description"),
                    "Active Directory rejected the user.",
                )
                raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=description)
            found = self._session._require_entry(conn, payload.username, "user")
        summary = _user_summary(found, distinguished_name)
        record_audit(
            actor=actor,
            action="AD_USER_CREATED",
            category="User Lifecycle",
            target_object=payload.username,
            detail="User account created in Active Directory. The password was not stored.",
        )
        logger.info("Created Active Directory user sam=%s", payload.username)
        return UserMutationResponse(
            user=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"User '{payload.username}' was created in Active Directory.",
        )

    def update_user(
        self, user_id: str, payload: UserUpdateRequest, *, actor: str | None = None
    ) -> UserMutationResponse:
        with self._session.connection() as conn:
            current = self._session._require_entry(conn, user_id, "user")
            distinguished_name = _first(current.get("distinguishedName"))
            changes = {
                "givenName": [(MODIFY_REPLACE, [payload.first_name])],
                "sn": [(MODIFY_REPLACE, [payload.last_name])],
                "mail": [(MODIFY_REPLACE, [payload.email])],
                "department": [(MODIFY_REPLACE, [payload.department])],
                "title": [(MODIFY_REPLACE, [payload.job_title])],
                "description": [(MODIFY_REPLACE, [payload.description])],
            }
            if not conn.modify(distinguished_name, changes):
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Active Directory rejected the profile update.",
                )
            refreshed = self._session._require_entry(conn, user_id, "user")
        summary = _user_summary(refreshed, distinguished_name)
        record_audit(
            actor=actor,
            action="AD_USER_UPDATED",
            category="User Lifecycle",
            target_object=summary.username,
            detail="Profile attributes updated in Active Directory.",
        )
        return UserMutationResponse(
            user=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"User '{summary.username}' was updated in Active Directory.",
        )

    def set_account_status(
        self, user_id: str, new_status: AccountStatus, *, actor: str | None = None
    ) -> UserMutationResponse:
        with self._session.connection() as conn:
            current = self._session._require_entry(conn, user_id, "user")
            distinguished_name = _first(current.get("distinguishedName"))
            current_uac = int(_first(current.get("userAccountControl"), str(NORMAL_ACCOUNT)))
            if new_status == "disabled":
                updated_uac = current_uac | ACCOUNT_DISABLE
            else:
                updated_uac = (current_uac & ~ACCOUNT_DISABLE) | NORMAL_ACCOUNT
            if not conn.modify(
                distinguished_name,
                {"userAccountControl": [(MODIFY_REPLACE, [updated_uac])]},
            ):
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Active Directory rejected the account status change.",
                )
            refreshed = self._session._require_entry(conn, user_id, "user")
        summary = _user_summary(refreshed, distinguished_name)
        record_audit(
            actor=actor,
            action="AD_USER_STATUS_CHANGED",
            category="User Lifecycle",
            target_object=summary.username,
            detail=f"Account status set to {new_status} in Active Directory.",
        )
        return UserMutationResponse(
            user=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"Account '{summary.username}' is now '{new_status}' in Active Directory.",
        )


def _group_summary(attributes: dict, distinguished_name: str) -> GroupSummary:
    group_type_raw = int(_first(attributes.get("groupType"), "0") or "0")
    kind, scope, classification = group_scope_and_type(group_type_raw)
    members = attributes.get("member") or []
    if isinstance(members, str):
        members = [members]
    name = _first(attributes.get("cn"), distinguished_name)
    return GroupSummary(
        id=_guid(attributes.get("objectGUID")),
        name=name,
        description=_first(attributes.get("description")),
        group_type=kind,
        scope=scope,
        security_classification=classification,
        managed_by=_first(attributes.get("managedBy"), "Unassigned"),
        distinguished_name=distinguished_name,
        member_count=len(members),
        account_source=ACCOUNT_SOURCE,
        ad_synced=True,
    )


class ActiveDirectoryGroupService:
    """Group lifecycle against Active Directory."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._session = _DirectorySession(settings)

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
        clauses = ["(objectClass=group)"]
        if search and search.strip():
            safe = escape_filter_chars(search.strip())
            clauses.append(f"(|(cn=*{safe}*)(description=*{safe}*))")
        ldap_filter = f"(&{''.join(clauses)})"
        with self._session.connection() as conn:
            conn.search(
                search_base=self._settings.ad_base_dn or "",
                search_filter=ldap_filter,
                attributes=GROUP_ATTRIBUTES,
                size_limit=SEARCH_LIMIT,
            )
            items = [
                _group_summary(entry.entry_attributes_as_dict, entry.entry_dn)
                for entry in conn.entries
            ]
        if group_type:
            items = [item for item in items if item.group_type == group_type]
        if classification:
            items = [item for item in items if item.security_classification == classification]
        if scope:
            items = [item for item in items if item.scope == scope]
        reverse = sort_order == "desc"
        items.sort(
            key=lambda item: (
                item.member_count
                if sort_by == "member_count"
                else str(getattr(item, sort_by, "")).lower()
            ),
            reverse=reverse,
        )
        page_items, total, safe_page, total_pages = paginate(items, page=page, page_size=page_size)
        stats = GroupDirectoryStats(
            total_groups=total,
            security_groups=sum(1 for item in items if item.group_type == "Security"),
            distribution_groups=sum(1 for item in items if item.group_type == "Distribution"),
            privileged_groups=sum(
                1 for item in items if item.security_classification == "Privileged"
            ),
        )
        return GroupListResponse(
            items=page_items,
            total=total,
            page=safe_page,
            page_size=page_size,
            total_pages=total_pages,
            summary=stats,
            demo_mode=False,
            notice=DIRECTORY_NOTICE,
        )

    def get_group(self, group_id: str) -> GroupDetailResponse:
        with self._session.connection() as conn:
            attributes = self._session._require_entry(conn, group_id, "group")
        summary = _group_summary(attributes, _first(attributes.get("distinguishedName")))
        members_raw = attributes.get("member") or []
        if isinstance(members_raw, str):
            members_raw = [members_raw]
        members = [
            GroupMemberSummary(
                id=dn,
                full_name=dn.split(",", 1)[0].removeprefix("CN="),
                username=dn.split(",", 1)[0].removeprefix("CN="),
                email="",
                department="",
                status="active",
            )
            for dn in members_raw
        ]
        return GroupDetailResponse(
            **summary.model_dump(),
            members=members,
            available_users=[],
            demo_mode=False,
            notice=DIRECTORY_NOTICE,
        )

    def create_group(
        self, payload: GroupCreateRequest, *, actor: str | None = None
    ) -> GroupMutationResponse:
        distinguished_name = f"CN={payload.name},{self._settings.ad_base_dn}"
        attributes = {
            "objectClass": ["top", "group"],
            "sAMAccountName": payload.name,
            "description": payload.description,
            "groupType": group_type_value(payload.group_type, payload.scope),
        }
        with self._session.connection() as conn:
            if not conn.add(distinguished_name, attributes=attributes):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=_first(
                        conn.result.get("description"),
                        "Active Directory rejected the group.",
                    ),
                )
            found = self._session._require_entry(conn, payload.name, "group")
        summary = _group_summary(found, distinguished_name)
        record_audit(
            actor=actor,
            action="AD_GROUP_CREATED",
            category="Group Membership",
            target_object=payload.name,
            detail="Group created in Active Directory.",
        )
        return GroupMutationResponse(
            group=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"Group '{payload.name}' was created in Active Directory.",
        )

    def update_group(
        self, group_id: str, payload: GroupUpdateRequest, *, actor: str | None = None
    ) -> GroupMutationResponse:
        with self._session.connection() as conn:
            current = self._session._require_entry(conn, group_id, "group")
            distinguished_name = _first(current.get("distinguishedName"))
            if not conn.modify(
                distinguished_name,
                {"description": [(MODIFY_REPLACE, [payload.description])]},
            ):
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail="Active Directory rejected the group update.",
                )
            refreshed = self._session._require_entry(conn, group_id, "group")
        summary = _group_summary(refreshed, distinguished_name)
        record_audit(
            actor=actor,
            action="AD_GROUP_UPDATED",
            category="Group Membership",
            target_object=summary.name,
            detail="Group description updated in Active Directory.",
        )
        return GroupMutationResponse(
            group=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"Group '{summary.name}' was updated in Active Directory.",
        )

    def add_member(
        self, group_id: str, user_id: str, *, actor: str | None = None
    ) -> GroupMutationResponse:
        return self._change_member(group_id, user_id, MODIFY_ADD, "added to", actor=actor)

    def remove_member(
        self, group_id: str, user_id: str, *, actor: str | None = None
    ) -> GroupMutationResponse:
        return self._change_member(
            group_id, user_id, MODIFY_DELETE, "removed from", actor=actor
        )

    def _change_member(
        self,
        group_id: str,
        user_id: str,
        operation: str,
        verb: str,
        *,
        actor: str | None = None,
    ) -> GroupMutationResponse:
        with self._session.connection() as conn:
            group = self._session._require_entry(conn, group_id, "group")
            user = self._session._require_entry(conn, user_id, "user")
            group_dn = _first(group.get("distinguishedName"))
            user_dn = _first(user.get("distinguishedName"))
            if not conn.modify(group_dn, {"member": [(operation, [user_dn])]}):
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Active Directory rejected the membership change.",
                )
            refreshed = self._session._require_entry(conn, group_id, "group")
        summary = _group_summary(refreshed, group_dn)
        record_audit(
            actor=actor,
            action="AD_GROUP_MEMBERSHIP_CHANGED",
            category="Group Membership",
            target_object=summary.name,
            detail=f"Member was {verb} the group in Active Directory.",
        )
        return GroupMutationResponse(
            group=summary,
            demo_mode=False,
            ad_synced=True,
            message=f"Membership for '{summary.name}' was updated in Active Directory.",
        )


_ = UserActivityItem
