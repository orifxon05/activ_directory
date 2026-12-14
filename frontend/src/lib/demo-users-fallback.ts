import type {
  AccountStatus,
  ListUsersParams,
  UserCreatePayload,
  UserDetailResponse,
  UserListResponse,
  UserMutationResponse,
  UserUpdatePayload,
} from "@/lib/user-types";

const FALLBACK_SOURCE = "Demo Browser Store (Not AD)";
const FALLBACK_NOTICE =
  "Offline browser demo fallback active (FastAPI backend not reachable). Records exist only in this browser tab and are NOT in Active Directory.";

const INITIAL_FALLBACK_RECORDS: UserDetailResponse[] = [
  {
    id: "usr-001",
    first_name: "Azizbek",
    last_name: "Karimov",
    full_name: "Azizbek Karimov",
    username: "a.karimov",
    email: "a.karimov@oriftech.demo",
    department: "Administration",
    job_title: "Chief Operations Administrator",
    description: "Corporate administration and executive governance oversight.",
    status: "active",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Azizbek Karimov,OU=Administration,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: true,
    last_logon: "2026-12-05 09:38",
    groups: [
      {
        id: "grp-02",
        name: "SG-Engineering-All",
        scope: "Universal",
        group_type: "Security",
        assigned_at: "2025-03-14",
      },
      {
        id: "grp-04",
        name: "SG-VPN-Corporate-Users",
        scope: "Global",
        group_type: "Security",
        assigned_at: "2025-03-14",
      },
    ],
    activity_history: [
      {
        id: "ev-101",
        timestamp: "2026-12-05 09:38",
        actor: "a.karimov",
        action: "DEMO_SESSION_PREVIEW",
        detail: "Simulated Kerberos SSO workstation logon event",
        source_ip: "10.24.18.42",
        result: "success",
      },
    ],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
  {
    id: "usr-002",
    first_name: "Sardorbek",
    last_name: "Alimov",
    full_name: "Sardorbek Alimov",
    username: "s.alimov",
    email: "s.alimov@oriftech.demo",
    department: "IT Department",
    job_title: "Principal IAM Architect",
    description: "Leads Active Directory security architecture and RBAC governance.",
    status: "active",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Sardorbek Alimov,OU=IT,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: true,
    last_logon: "2026-12-05 09:31",
    groups: [
      {
        id: "grp-01",
        name: "SG-Cloud-Infrastructure-Admins",
        scope: "Global",
        group_type: "Security",
        assigned_at: "2025-01-10",
      },
    ],
    activity_history: [
      {
        id: "ev-102",
        timestamp: "2026-12-05 09:31",
        actor: "s.alimov",
        action: "DEMO_MFA_CHALLENGE",
        detail: "Simulated OIDC + hardware token verification",
        source_ip: "10.24.4.19",
        result: "success",
      },
    ],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
  {
    id: "usr-003",
    first_name: "Malika",
    last_name: "Rakhimova",
    full_name: "Malika Rakhimova",
    username: "m.rakhimova",
    email: "m.rakhimova@oriftech.demo",
    department: "Finance",
    job_title: "Head of Internal Audit",
    description: "Oversees SOX compliance, ERP approvals, and quarterly access reviews.",
    status: "active",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Malika Rakhimova,OU=Finance,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: true,
    last_logon: "2026-12-05 08:14",
    groups: [
      {
        id: "grp-03",
        name: "SG-Finance-ERP-Approvers",
        scope: "Global",
        group_type: "Security",
        assigned_at: "2025-04-02",
      },
    ],
    activity_history: [],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
  {
    id: "usr-004",
    first_name: "Temur",
    last_name: "Isroilov",
    full_name: "Temur Isroilov",
    username: "t.isroilov",
    email: "t.isroilov@oriftech.demo",
    department: "Marketing",
    job_title: "Digital Campaign Lead",
    description: "Brand growth and enterprise marketing automation.",
    status: "locked",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Temur Isroilov,OU=Marketing,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: true,
    last_logon: "2026-12-04 17:42",
    groups: [],
    activity_history: [
      {
        id: "ev-104",
        timestamp: "2026-12-05 09:11",
        actor: "system-policy",
        action: "DEMO_LOCKOUT_THRESHOLD",
        detail: "Simulated lockout after 5 invalid authentication attempts",
        source_ip: "198.51.100.77",
        result: "failed",
      },
    ],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
  {
    id: "usr-005",
    first_name: "Jasur",
    last_name: "Nazarov",
    full_name: "Jasur Nazarov",
    username: "j.nazarov",
    email: "j.nazarov@oriftech.demo",
    department: "Administration",
    job_title: "Facilities Coordinator",
    description: "Offboarded administration coordinator account retained for audit.",
    status: "disabled",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Jasur Nazarov,OU=Administration,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: false,
    last_logon: "2026-11-18 14:05",
    groups: [],
    activity_history: [],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
  {
    id: "usr-006",
    first_name: "Nilufar",
    last_name: "Umarova",
    full_name: "Nilufar Umarova",
    username: "n.umarova",
    email: "n.umarova@oriftech.demo",
    department: "HR Department",
    job_title: "People Operations Director",
    description: "Coordinates employee onboarding and offboarding workflows.",
    status: "active",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: "CN=Nilufar Umarova,OU=HR,OU=ORIFTECH,DC=oriftech,DC=demo",
    mfa_enrolled: true,
    last_logon: "2026-12-05 09:05",
    groups: [],
    activity_history: [],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  },
];

let fallbackStore: UserDetailResponse[] = [...INITIAL_FALLBACK_RECORDS];

export function listFallbackDemoUsers(
  params: ListUsersParams
): UserListResponse {
  const departments = Array.from(
    new Set(fallbackStore.map((u) => u.department))
  ).sort();

  const summary = {
    total_users: fallbackStore.length,
    active_users: fallbackStore.filter((u) => u.status === "active").length,
    disabled_users: fallbackStore.filter((u) => u.status === "disabled").length,
    locked_users: fallbackStore.filter((u) => u.status === "locked").length,
  };

  let filtered = [...fallbackStore];
  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }
  if (params.department && params.department !== "all") {
    filtered = filtered.filter((u) => u.department === params.department);
  }
  if (params.status && params.status !== "all") {
    filtered = filtered.filter((u) => u.status === params.status);
  }

  const sortBy = params.sort_by ?? "full_name";
  const desc = params.sort_order === "desc";
  filtered.sort((a, b) => {
    const valA =
      sortBy === "last_synced_at"
        ? (a.last_logon ?? "")
        : String(a[sortBy] ?? "").toLowerCase();
    const valB =
      sortBy === "last_synced_at"
        ? (b.last_logon ?? "")
        : String(b[sortBy] ?? "").toLowerCase();
    const cmp = valA.localeCompare(valB);
    return desc ? -cmp : cmp;
  });

  const pageSize = params.page_size ?? 10;
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, params.page ?? 1), totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page: safePage,
    page_size: pageSize,
    total_pages: totalPages,
    departments,
    summary,
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  };
}

export function getFallbackDemoUser(id: string): UserDetailResponse | null {
  return fallbackStore.find((u) => u.id === id) ?? null;
}

export function createFallbackDemoUser(
  payload: UserCreatePayload
): { ok: true; data: UserMutationResponse } | { ok: false; error: string } {
  const duplicate = fallbackStore.some(
    (u) => u.username.toLowerCase() === payload.username.trim().toLowerCase()
  );
  if (duplicate) {
    return {
      ok: false,
      error: `Username '${payload.username}' already exists.`,
    };
  }

  // Initial password is intentionally discarded and never stored or returned.
  const id = `usr-${Math.random().toString(36).slice(2, 8)}`;
  const fullName = `${payload.first_name.trim()} ${payload.last_name.trim()}`;
  const created: UserDetailResponse = {
    id,
    first_name: payload.first_name.trim(),
    last_name: payload.last_name.trim(),
    full_name: fullName,
    username: payload.username.trim(),
    email: payload.email.trim().toLowerCase(),
    department: payload.department.trim(),
    job_title: payload.job_title.trim(),
    description: payload.description.trim(),
    status: "active",
    account_source: FALLBACK_SOURCE,
    ad_synced: false,
    last_synced_at: null,
    sync_status_label: "Not synced (Demo)",
    distinguished_name: `CN=${fullName},OU=DemoPending,DC=oriftech,DC=demo`,
    mfa_enrolled: false,
    last_logon: null,
    groups: [],
    activity_history: [
      {
        id: `ev-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
        actor: "demo-operator",
        action: "DEMO_USER_CREATED",
        detail:
          "Created in browser demo store only (not created in Active Directory).",
        source_ip: "127.0.0.1",
        result: "success",
      },
    ],
    demo_mode: true,
    notice: FALLBACK_NOTICE,
  };

  fallbackStore = [created, ...fallbackStore];

  return {
    ok: true,
    data: {
      user: created,
      demo_mode: true,
      ad_synced: false,
      message: `User '${created.username}' created in offline demo store. No Active Directory account was created.`,
    },
  };
}

export function updateFallbackDemoUser(
  id: string,
  payload: UserUpdatePayload
): UserMutationResponse | null {
  const existing = fallbackStore.find((u) => u.id === id);
  if (!existing) return null;

  existing.first_name = payload.first_name.trim();
  existing.last_name = payload.last_name.trim();
  existing.full_name = `${existing.first_name} ${existing.last_name}`;
  existing.email = payload.email.trim().toLowerCase();
  existing.department = payload.department.trim();
  existing.job_title = payload.job_title.trim();
  existing.description = payload.description.trim();
  existing.activity_history = [
    {
      id: `ev-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
      actor: "demo-operator",
      action: "DEMO_USER_UPDATED",
      detail: "Attributes updated in offline browser demo store.",
      source_ip: "127.0.0.1",
      result: "success",
    },
    ...existing.activity_history,
  ];

  return {
    user: existing,
    demo_mode: true,
    ad_synced: false,
    message: `User '${existing.username}' updated in offline demo store.`,
  };
}

export function setFallbackDemoUserStatus(
  id: string,
  status: AccountStatus
): UserMutationResponse | null {
  const existing = fallbackStore.find((u) => u.id === id);
  if (!existing) return null;

  existing.status = status;
  existing.activity_history = [
    {
      id: `ev-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: new Date().toISOString().slice(0, 16).replace("T", " "),
      actor: "demo-operator",
      action:
        status === "active"
          ? "DEMO_ACCOUNT_ENABLED"
          : "DEMO_ACCOUNT_DISABLED",
      detail: `Status set to '${status}' in offline browser demo store.`,
      source_ip: "127.0.0.1",
      result: "success",
    },
    ...existing.activity_history,
  ];

  return {
    user: existing,
    demo_mode: true,
    ad_synced: false,
    message: `Account '${existing.username}' marked '${status}' in offline demo store.`,
  };
}
