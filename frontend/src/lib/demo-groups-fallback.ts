import { listFallbackDemoUsers } from "@/lib/demo-users-fallback";
import type {
  GroupCreatePayload,
  GroupDetailResponse,
  GroupListResponse,
  GroupMemberSummary,
  GroupMutationResponse,
  GroupSummary,
  ListGroupsParams,
} from "@/lib/group-types";

const FALLBACK_SOURCE = "Demo Browser Store (Not AD)";
const FALLBACK_NOTICE =
  "Offline browser demo fallback active (FastAPI backend not reachable). Groups exist only in this browser tab and are NOT in Active Directory.";

interface InternalFallbackGroup extends GroupSummary {
  member_ids: string[];
}

let fallbackGroups: InternalFallbackGroup[] = [
  {
    id: "grp-01",
    name: "SG-Cloud-Infrastructure-Admins",
    description:
      "Privileged access to production Kubernetes, hypervisors, and IAM planes.",
    group_type: "Security",
    scope: "Global",
    security_classification: "Privileged",
    managed_by: "s.alimov",
    distinguished_name:
      "CN=SG-Cloud-Infrastructure-Admins,OU=SecurityGroups,DC=oriftech,DC=demo",
    member_count: 1,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-002"],
  },
  {
    id: "grp-02",
    name: "SG-Engineering-All",
    description:
      "Baseline IT engineering tooling, Git repositories, and CI/CD SSO access.",
    group_type: "Security",
    scope: "Universal",
    security_classification: "Department Standard",
    managed_by: "s.alimov",
    distinguished_name:
      "CN=SG-Engineering-All,OU=SecurityGroups,DC=oriftech,DC=demo",
    member_count: 1,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-001"],
  },
  {
    id: "grp-03",
    name: "SG-Finance-ERP-Approvers",
    description:
      "Authorized ERP payment and general ledger sign-off security group.",
    group_type: "Security",
    scope: "Global",
    security_classification: "RBAC Access",
    managed_by: "m.rakhimova",
    distinguished_name:
      "CN=SG-Finance-ERP-Approvers,OU=SecurityGroups,DC=oriftech,DC=demo",
    member_count: 1,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-003"],
  },
  {
    id: "grp-04",
    name: "SG-VPN-Corporate-Users",
    description: "RADIUS / WireGuard corporate remote access entitlement.",
    group_type: "Security",
    scope: "Global",
    security_classification: "RBAC Access",
    managed_by: "s.alimov",
    distinguished_name:
      "CN=SG-VPN-Corporate-Users,OU=SecurityGroups,DC=oriftech,DC=demo",
    member_count: 3,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-001", "usr-004", "usr-006"],
  },
  {
    id: "grp-05",
    name: "DG-Finance-Treasury",
    description:
      "Treasury and corporate banking correspondence distribution list.",
    group_type: "Distribution",
    scope: "Universal",
    security_classification: "Distribution",
    managed_by: "m.rakhimova",
    distinguished_name:
      "CN=DG-Finance-Treasury,OU=DistributionLists,DC=oriftech,DC=demo",
    member_count: 1,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-003"],
  },
  {
    id: "grp-06",
    name: "SG-Workstation-LocalAdmins",
    description: "Tier-2 endpoint support local elevation group (LAPS-backed).",
    group_type: "Security",
    scope: "Domain Local",
    security_classification: "Privileged",
    managed_by: "s.alimov",
    distinguished_name:
      "CN=SG-Workstation-LocalAdmins,OU=SecurityGroups,DC=oriftech,DC=demo",
    member_count: 1,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: ["usr-002"],
  },
];

function toSummary(grp: InternalFallbackGroup): GroupSummary {
  return {
    id: grp.id,
    name: grp.name,
    description: grp.description,
    group_type: grp.group_type,
    scope: grp.scope,
    security_classification: grp.security_classification,
    managed_by: grp.managed_by,
    distinguished_name: grp.distinguished_name,
    member_count: grp.member_ids.length,
    account_source: grp.account_source,
    ad_synced: grp.ad_synced,
  };
}

export function listFallbackDemoGroups(
  params: ListGroupsParams
): GroupListResponse {
  const summary = {
    total_groups: fallbackGroups.length,
    security_groups: fallbackGroups.filter((g) => g.group_type === "Security")
      .length,
    distribution_groups: fallbackGroups.filter(
      (g) => g.group_type === "Distribution"
    ).length,
    privileged_groups: fallbackGroups.filter(
      (g) => g.security_classification === "Privileged"
    ).length,
  };

  let filtered = [...fallbackGroups];
  if (params.search?.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q)
    );
  }
  if (params.group_type && params.group_type !== "all") {
    filtered = filtered.filter((g) => g.group_type === params.group_type);
  }
  if (params.classification && params.classification !== "all") {
    filtered = filtered.filter(
      (g) => g.security_classification === params.classification
    );
  }
  if (params.scope && params.scope !== "all") {
    filtered = filtered.filter((g) => g.scope === params.scope);
  }

  const sortBy = params.sort_by ?? "name";
  const desc = params.sort_order === "desc";
  filtered.sort((a, b) => {
    const cmp =
      sortBy === "member_count"
        ? a.member_ids.length - b.member_ids.length
        : String(a[sortBy]).localeCompare(String(b[sortBy]));
    return desc ? -cmp : cmp;
  });

  const pageSize = params.page_size ?? 10;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, params.page ?? 1), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize).map(toSummary),
    total,
    page: safePage,
    page_size: pageSize,
    total_pages: totalPages,
    summary,
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  };
}

export function getFallbackDemoGroup(id: string): GroupDetailResponse | null {
  const grp = fallbackGroups.find((g) => g.id === id);
  if (!grp) return null;

  const allUsers = listFallbackDemoUsers({ page: 1, page_size: 100 }).items;
  const toMember = (u: (typeof allUsers)[number]): GroupMemberSummary => ({
    id: u.id,
    full_name: u.full_name,
    username: u.username,
    email: u.email,
    department: u.department,
    status: u.status,
  });

  const memberSet = new Set(grp.member_ids);
  return {
    ...toSummary(grp),
    members: allUsers.filter((u) => memberSet.has(u.id)).map(toMember),
    available_users: allUsers
      .filter((u) => !memberSet.has(u.id))
      .map(toMember),
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  };
}

export function createFallbackDemoGroup(
  payload: GroupCreatePayload
): { ok: true; data: GroupMutationResponse } | { ok: false; error: string } {
  const exists = fallbackGroups.some(
    (g) => g.name.toLowerCase() === payload.name.trim().toLowerCase()
  );
  if (exists) {
    return { ok: false, error: `Group '${payload.name}' already exists.` };
  }

  const container =
    payload.group_type === "Security"
      ? "OU=SecurityGroups"
      : "OU=DistributionLists";
  const created: InternalFallbackGroup = {
    id: `grp-${Math.random().toString(36).slice(2, 8)}`,
    name: payload.name.trim(),
    description: payload.description.trim(),
    group_type: payload.group_type,
    scope: payload.scope,
    security_classification:
      payload.group_type === "Distribution"
        ? "Distribution"
        : payload.security_classification,
    managed_by: payload.managed_by.trim() || "s.alimov",
    distinguished_name: `CN=${payload.name.trim()},${container},DC=oriftech,DC=demo`,
    member_count: 0,
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    member_ids: [],
  };

  fallbackGroups = [created, ...fallbackGroups];
  return {
    ok: true,
    data: {
      group: toSummary(created),
      demo_mode: true,
      ad_synced: false,
      message: `Group '${created.name}' created in offline browser demo store.`,
    },
  };
}

export function updateFallbackDemoGroupDescription(
  id: string,
  description: string
): GroupMutationResponse | null {
  const grp = fallbackGroups.find((g) => g.id === id);
  if (!grp) return null;
  grp.description = description.trim();
  return {
    group: toSummary(grp),
    demo_mode: true,
    ad_synced: false,
    message: `Description for '${grp.name}' updated in offline browser demo store.`,
  };
}

export function addFallbackDemoGroupMember(
  groupId: string,
  userId: string
): GroupMutationResponse | null {
  const grp = fallbackGroups.find((g) => g.id === groupId);
  if (!grp) return null;
  if (!grp.member_ids.includes(userId)) {
    grp.member_ids.push(userId);
  }
  return {
    group: toSummary(grp),
    demo_mode: true,
    ad_synced: false,
    message: `Added user to '${grp.name}' in offline browser demo store.`,
  };
}

export function removeFallbackDemoGroupMember(
  groupId: string,
  userId: string
): GroupMutationResponse | null {
  const grp = fallbackGroups.find((g) => g.id === groupId);
  if (!grp) return null;
  grp.member_ids = grp.member_ids.filter((id) => id !== userId);
  return {
    group: toSummary(grp),
    demo_mode: true,
    ad_synced: false,
    message: `Removed user from '${grp.name}' in offline browser demo store.`,
  };
}
