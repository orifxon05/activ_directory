import { getPublicEnv } from "@/lib/env";

export function isDemoMode(): boolean {
  return getPublicEnv().appEnv === "demo";
}

export interface DashboardMetrics {
  totalUsers: number;
  activeUsers: number;
  disabledUsers: number;
  totalGroups: number;
  activeRatioLabel: string;
}

export interface DepartmentStat {
  name: string;
  userCount: number;
  activeCount: number;
  groupCount: number;
  manager: string;
  costCenter: string;
  colorClass: string;
}

export interface AdminActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  category: "Identity" | "Group" | "Policy" | "Security";
  status: "success" | "pending" | "warning";
}

export interface LoginActivityItem {
  id: string;
  userPrincipal: string;
  displayName: string;
  sourceIp: string;
  method: "Kerberos SSO" | "LDAPS Bind" | "OIDC + MFA";
  workstation: string;
  timestamp: string;
  outcome: "success" | "mfa_required" | "blocked";
}

export interface DirectoryUserRecord {
  id: string;
  displayName: string;
  samAccountName: string;
  userPrincipalName: string;
  department: string;
  title: string;
  ou: string;
  status: "active" | "disabled" | "locked";
  mfaEnrolled: boolean;
  lastLogon: string;
}

export interface DirectoryGroupRecord {
  id: string;
  name: string;
  scope: "Global" | "Universal" | "Domain Local";
  groupType: "Security" | "Distribution";
  memberCount: number;
  managedBy: string;
  ou: string;
  description: string;
}

export interface RoleDefinitionRecord {
  id: string;
  name: string;
  description: string;
  assignedOperators: number;
  scope: string;
  privileges: {
    usersRead: boolean;
    usersWrite: boolean;
    groupsManage: boolean;
    passwordReset: boolean;
    policyEdit: boolean;
    auditExport: boolean;
  };
}

export interface SecurityPolicyRecord {
  id: string;
  name: string;
  category: "Password" | "Lockout" | "Transport" | "Session" | "Kerberos";
  configuredValue: string;
  baselineTarget: string;
  scope: string;
  status: "enforced" | "warning";
  lastReviewed: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  targetObject: string;
  category: "User Lifecycle" | "Group Membership" | "Policy" | "Authentication";
  sourceIp: string;
  result: "success" | "failed" | "warning";
}

export interface ReportCatalogItem {
  id: string;
  title: string;
  category: string;
  cadence: string;
  lastGenerated: string;
  format: "CSV" | "PDF" | "JSON";
  status: "ready" | "scheduled";
}

export interface DemoDirectoryTopologyPreview {
  forestName: string;
  domainNetbios: string;
  functionalLevel: string;
  controllers: {
    hostname: string;
    site: string;
    ipAddress: string;
    roles: string;
    ldapsPort: number;
  }[];
}

const DEMO_METRICS: DashboardMetrics = {
  totalUsers: 1284,
  activeUsers: 1196,
  disabledUsers: 88,
  totalGroups: 142,
  activeRatioLabel: "93.1% active accounts",
};

const DEMO_DEPARTMENTS: DepartmentStat[] = [
  {
    name: "IT Department",
    userCount: 4,
    activeCount: 4,
    groupCount: 3,
    manager: "Sardorbek Alimov",
    costCenter: "OU=IT,OU=ORIFTECH",
    colorClass: "bg-sky-400",
  },
  {
    name: "Administration",
    userCount: 2,
    activeCount: 1,
    groupCount: 2,
    manager: "Azizbek Karimov",
    costCenter: "OU=Administration,OU=ORIFTECH",
    colorClass: "bg-indigo-400",
  },
  {
    name: "Finance",
    userCount: 2,
    activeCount: 2,
    groupCount: 2,
    manager: "Malika Rakhimova",
    costCenter: "OU=Finance,OU=ORIFTECH",
    colorClass: "bg-emerald-400",
  },
  {
    name: "HR Department",
    userCount: 2,
    activeCount: 1,
    groupCount: 1,
    manager: "Nilufar Umarova",
    costCenter: "OU=HR,OU=ORIFTECH",
    colorClass: "bg-cyan-400",
  },
  {
    name: "Marketing",
    userCount: 2,
    activeCount: 1,
    groupCount: 2,
    manager: "Kamola Yusupova",
    costCenter: "OU=Marketing,OU=ORIFTECH",
    colorClass: "bg-violet-400",
  },
];

const DEMO_ADMIN_ACTIVITIES: AdminActivityItem[] = [
  {
    id: "act-01",
    actor: "s.alimov@oriftech.demo",
    action: "Reviewed privileged group membership",
    target: "SG-Cloud-Infrastructure-Admins",
    timestamp: "12 mins ago",
    category: "Group",
    status: "success",
  },
  {
    id: "act-02",
    actor: "iam-helpdesk@oriftech.demo",
    action: "Simulated account disable request",
    target: "j.nazarov (Offboarding #482)",
    timestamp: "38 mins ago",
    category: "Identity",
    status: "pending",
  },
  {
    id: "act-03",
    actor: "sec-ops@oriftech.demo",
    action: "Verified LDAPS cipher suite baseline",
    target: "TLS 1.2 / 1.3 Policy",
    timestamp: "2 hours ago",
    category: "Policy",
    status: "success",
  },
  {
    id: "act-04",
    actor: "m.rakhimova@oriftech.demo",
    action: "Flagged dormant contractor account",
    target: "ext.khasanov (94 days inactive)",
    timestamp: "4 hours ago",
    category: "Security",
    status: "warning",
  },
  {
    id: "act-05",
    actor: "s.alimov@oriftech.demo",
    action: "Created department distribution group",
    target: "DG-Finance-Treasury",
    timestamp: "Yesterday",
    category: "Group",
    status: "success",
  },
];

const DEMO_LOGIN_ACTIVITIES: LoginActivityItem[] = [
  {
    id: "log-01",
    userPrincipal: "a.karimov@oriftech.demo",
    displayName: "Azizbek Karimov",
    sourceIp: "10.24.18.42",
    method: "Kerberos SSO",
    workstation: "WS-ENG-0142",
    timestamp: "2 mins ago",
    outcome: "success",
  },
  {
    id: "log-02",
    userPrincipal: "s.alimov@oriftech.demo",
    displayName: "Sardorbek Alimov",
    sourceIp: "10.24.4.19",
    method: "OIDC + MFA",
    workstation: "WS-SEC-0008",
    timestamp: "9 mins ago",
    outcome: "success",
  },
  {
    id: "log-03",
    userPrincipal: "ext.rustamov@oriftech.demo",
    displayName: "Rustamov (Contractor)",
    sourceIp: "172.16.92.114",
    method: "LDAPS Bind",
    workstation: "VPN-EDGE-03",
    timestamp: "27 mins ago",
    outcome: "mfa_required",
  },
  {
    id: "log-04",
    userPrincipal: "t.isroilov@oriftech.demo",
    displayName: "Temur Isroilov",
    sourceIp: "198.51.100.77",
    method: "LDAPS Bind",
    workstation: "UNMANAGED-HOST",
    timestamp: "1 hour ago",
    outcome: "blocked",
  },
  {
    id: "log-05",
    userPrincipal: "m.rakhimova@oriftech.demo",
    displayName: "Malika Rakhimova",
    sourceIp: "10.24.30.15",
    method: "Kerberos SSO",
    workstation: "WS-FIN-0041",
    timestamp: "2 hours ago",
    outcome: "success",
  },
];

const DEMO_USERS: DirectoryUserRecord[] = [
  {
    id: "usr-01",
    displayName: "Azizbek Karimov",
    samAccountName: "a.karimov",
    userPrincipalName: "a.karimov@oriftech.demo",
    department: "Engineering & Platform",
    title: "VP of Engineering",
    ou: "OU=Engineering,OU=Corporate,DC=oriftech,DC=demo",
    status: "active",
    mfaEnrolled: true,
    lastLogon: "2026-12-05 09:38",
  },
  {
    id: "usr-02",
    displayName: "Sardorbek Alimov",
    samAccountName: "s.alimov",
    userPrincipalName: "s.alimov@oriftech.demo",
    department: "Information Security & IT",
    title: "Principal IAM Architect",
    ou: "OU=Security,OU=Corporate,DC=oriftech,DC=demo",
    status: "active",
    mfaEnrolled: true,
    lastLogon: "2026-12-05 09:31",
  },
  {
    id: "usr-03",
    displayName: "Malika Rakhimova",
    samAccountName: "m.rakhimova",
    userPrincipalName: "m.rakhimova@oriftech.demo",
    department: "Finance & Audit",
    title: "Head of Internal Audit",
    ou: "OU=Finance,OU=Corporate,DC=oriftech,DC=demo",
    status: "active",
    mfaEnrolled: true,
    lastLogon: "2026-12-05 08:14",
  },
  {
    id: "usr-04",
    displayName: "Temur Isroilov",
    samAccountName: "t.isroilov",
    userPrincipalName: "t.isroilov@oriftech.demo",
    department: "Enterprise Sales",
    title: "Regional Account Executive",
    ou: "OU=Sales,OU=Corporate,DC=oriftech,DC=demo",
    status: "locked",
    mfaEnrolled: true,
    lastLogon: "2026-12-04 17:42",
  },
  {
    id: "usr-05",
    displayName: "Jasur Nazarov",
    samAccountName: "j.nazarov",
    userPrincipalName: "j.nazarov@oriftech.demo",
    department: "Operations & Logistics",
    title: "Fleet Coordinator",
    ou: "OU=Offboarded,OU=Archive,DC=oriftech,DC=demo",
    status: "disabled",
    mfaEnrolled: false,
    lastLogon: "2026-11-18 14:05",
  },
  {
    id: "usr-06",
    displayName: "Nilufar Umarova",
    samAccountName: "n.umarova",
    userPrincipalName: "n.umarova@oriftech.demo",
    department: "Human Resources & Legal",
    title: "People Operations Director",
    ou: "OU=HR,OU=Corporate,DC=oriftech,DC=demo",
    status: "active",
    mfaEnrolled: true,
    lastLogon: "2026-12-05 09:05",
  },
  {
    id: "usr-07",
    displayName: "Bekzod Khasanov",
    samAccountName: "ext.khasanov",
    userPrincipalName: "ext.khasanov@oriftech.demo",
    department: "Operations & Logistics",
    title: "External Vendor Specialist",
    ou: "OU=Contractors,OU=External,DC=oriftech,DC=demo",
    status: "disabled",
    mfaEnrolled: false,
    lastLogon: "2026-09-02 11:19",
  },
];

const DEMO_GROUPS: DirectoryGroupRecord[] = [
  {
    id: "grp-01",
    name: "SG-Cloud-Infrastructure-Admins",
    scope: "Global",
    groupType: "Security",
    memberCount: 12,
    managedBy: "s.alimov",
    ou: "OU=PrivilegedGroups,DC=oriftech,DC=demo",
    description: "Privileged access to production Kubernetes & hypervisor planes",
  },
  {
    id: "grp-02",
    name: "SG-Engineering-All",
    scope: "Universal",
    groupType: "Security",
    memberCount: 398,
    managedBy: "a.karimov",
    ou: "OU=DepartmentGroups,DC=oriftech,DC=demo",
    description: "Baseline developer tooling, Git, and CI/CD SSO entitlement",
  },
  {
    id: "grp-03",
    name: "SG-Finance-ERP-Approvers",
    scope: "Global",
    groupType: "Security",
    memberCount: 28,
    managedBy: "m.rakhimova",
    ou: "OU=DepartmentGroups,DC=oriftech,DC=demo",
    description: "Authorized ERP payment and ledger sign-off group",
  },
  {
    id: "grp-04",
    name: "SG-VPN-Corporate-Users",
    scope: "Global",
    groupType: "Security",
    memberCount: 1045,
    managedBy: "netsec-ops",
    ou: "OU=AccessGroups,DC=oriftech,DC=demo",
    description: "RADIUS / WireGuard remote access policy group",
  },
  {
    id: "grp-05",
    name: "DG-Finance-Treasury",
    scope: "Universal",
    groupType: "Distribution",
    memberCount: 19,
    managedBy: "m.rakhimova",
    ou: "OU=DistributionLists,DC=oriftech,DC=demo",
    description: "Treasury and banking correspondence distribution list",
  },
  {
    id: "grp-06",
    name: "SG-Workstation-LocalAdmins",
    scope: "Domain Local",
    groupType: "Security",
    memberCount: 16,
    managedBy: "s.alimov",
    ou: "OU=EndpointSecurity,DC=oriftech,DC=demo",
    description: "Tier-2 endpoint support elevation group (LAPS-backed)",
  },
];

const DEMO_ROLES: RoleDefinitionRecord[] = [
  {
    id: "role-01",
    name: "Global IAM Administrator",
    description: "Full governance across directory operations, RBAC, and policies.",
    assignedOperators: 3,
    scope: "All Organizational Units",
    privileges: {
      usersRead: true,
      usersWrite: true,
      groupsManage: true,
      passwordReset: true,
      policyEdit: true,
      auditExport: true,
    },
  },
  {
    id: "role-02",
    name: "Helpdesk Tier-2 Operator",
    description: "Day-to-day user unlocks, password resets, and non-privileged groups.",
    assignedOperators: 11,
    scope: "OU=Corporate (excluding Privileged)",
    privileges: {
      usersRead: true,
      usersWrite: true,
      groupsManage: true,
      passwordReset: true,
      policyEdit: false,
      auditExport: false,
    },
  },
  {
    id: "role-03",
    name: "Department Manager Approver",
    description: "Read-only directory view for direct reports and access review sign-off.",
    assignedOperators: 18,
    scope: "Assigned Department OU",
    privileges: {
      usersRead: true,
      usersWrite: false,
      groupsManage: false,
      passwordReset: false,
      policyEdit: false,
      auditExport: false,
    },
  },
  {
    id: "role-04",
    name: "Security & Compliance Auditor",
    description: "Read-only access to directory posture, policies, and immutable audit logs.",
    assignedOperators: 5,
    scope: "Global Read-Only + Audit",
    privileges: {
      usersRead: true,
      usersWrite: false,
      groupsManage: false,
      passwordReset: false,
      policyEdit: false,
      auditExport: true,
    },
  },
];

const DEMO_POLICIES: SecurityPolicyRecord[] = [
  {
    id: "pol-01",
    name: "Enterprise Password Complexity & Length",
    category: "Password",
    configuredValue: "Min 14 chars, complexity + history 24",
    baselineTarget: "Min 14 chars (CIS L1)",
    scope: "Default Domain Policy",
    status: "enforced",
    lastReviewed: "2026-11-28",
  },
  {
    id: "pol-02",
    name: "Account Lockout Threshold",
    category: "Lockout",
    configuredValue: "5 invalid attempts / 15 min lockout",
    baselineTarget: "5 attempts / 15 min",
    scope: "All Corporate OUs",
    status: "enforced",
    lastReviewed: "2026-11-28",
  },
  {
    id: "pol-03",
    name: "LDAPS Transport & Channel Binding",
    category: "Transport",
    configuredValue: "LDAPS Port 636 + TLS 1.2/1.3",
    baselineTarget: "TLS 1.2+ Mandatory",
    scope: "Domain Controllers",
    status: "enforced",
    lastReviewed: "2026-12-01",
  },
  {
    id: "pol-04",
    name: "Service Account Rotation Window",
    category: "Session",
    configuredValue: "120 days (2 accounts approaching due)",
    baselineTarget: "90 days max",
    scope: "OU=ServiceAccounts",
    status: "warning",
    lastReviewed: "2026-11-15",
  },
  {
    id: "pol-05",
    name: "Kerberos TGT Lifetime",
    category: "Kerberos",
    configuredValue: "10 hours max ticket lifetime",
    baselineTarget: "10 hours",
    scope: "Domain-wide",
    status: "enforced",
    lastReviewed: "2026-11-20",
  },
];

const DEMO_AUDIT_LOGS: AuditLogRecord[] = [
  {
    id: "aud-101",
    timestamp: "2026-12-05 09:34:12",
    actor: "s.alimov@oriftech.demo",
    action: "GROUP_MEMBER_REVIEW",
    targetObject: "CN=SG-Cloud-Infrastructure-Admins",
    category: "Group Membership",
    sourceIp: "10.24.4.19",
    result: "success",
  },
  {
    id: "aud-102",
    timestamp: "2026-12-05 09:11:45",
    actor: "t.isroilov@oriftech.demo",
    action: "AUTH_LOCKOUT_TRIGGERED",
    targetObject: "CN=Temur Isroilov,OU=Sales",
    category: "Authentication",
    sourceIp: "198.51.100.77",
    result: "failed",
  },
  {
    id: "aud-103",
    timestamp: "2026-12-05 08:49:03",
    actor: "iam-helpdesk@oriftech.demo",
    action: "USER_DISABLE_DRAFT",
    targetObject: "CN=Jasur Nazarov,OU=Operations",
    category: "User Lifecycle",
    sourceIp: "10.24.8.51",
    result: "success",
  },
  {
    id: "aud-104",
    timestamp: "2026-12-04 18:22:19",
    actor: "sec-ops@oriftech.demo",
    action: "POLICY_BASELINE_VERIFY",
    targetObject: "LDAPS-TLS-1.3-Requirement",
    category: "Policy",
    sourceIp: "10.24.4.12",
    result: "success",
  },
  {
    id: "aud-105",
    timestamp: "2026-12-04 16:05:37",
    actor: "svc-sync-probe",
    action: "SERVICE_ACCOUNT_EXPIRY_ALERT",
    targetObject: "CN=svc-legacy-bi,OU=ServiceAccounts",
    category: "Policy",
    sourceIp: "10.24.2.10",
    result: "warning",
  },
];

const DEMO_REPORTS: ReportCatalogItem[] = [
  {
    id: "rep-01",
    title: "Dormant & Inactive User Accounts (>90 Days)",
    category: "Identity Hygiene",
    cadence: "Weekly (Mon 06:00)",
    lastGenerated: "2026-12-02 06:00",
    format: "CSV",
    status: "ready",
  },
  {
    id: "rep-02",
    title: "Privileged Security Group Membership Attestation",
    category: "Governance & SOX",
    cadence: "Monthly (1st)",
    lastGenerated: "2026-12-01 07:00",
    format: "PDF",
    status: "ready",
  },
  {
    id: "rep-03",
    title: "Disabled Accounts & Offboarding Reconciliation",
    category: "Lifecycle Audit",
    cadence: "Daily",
    lastGenerated: "2026-12-05 05:00",
    format: "CSV",
    status: "ready",
  },
  {
    id: "rep-04",
    title: "Kerberos & LDAPS Authentication Anomalies",
    category: "Security Operations",
    cadence: "Every 6 hours",
    lastGenerated: "Pending next run",
    format: "JSON",
    status: "scheduled",
  },
];

const DEMO_TOPOLOGY: DemoDirectoryTopologyPreview = {
  forestName: "oriftech.demo (Preview Sample)",
  domainNetbios: "ORIFTECH-DEMO",
  functionalLevel: "Windows Server 2022 (Target Baseline)",
  controllers: [
    {
      hostname: "dc01.oriftech.demo (Sample)",
      site: "HQ-Tashkent-Primary",
      ipAddress: "10.24.1.10",
      roles: "PDC Emulator, RID, Infrastructure",
      ldapsPort: 636,
    },
    {
      hostname: "dc02.oriftech.demo (Sample)",
      site: "HQ-Tashkent-DR",
      ipAddress: "10.24.2.10",
      roles: "Global Catalog, Schema Master",
      ldapsPort: 636,
    },
  ],
};

export function getDemoDashboardMetrics(): DashboardMetrics | null {
  return isDemoMode() ? DEMO_METRICS : null;
}

export function getDemoDepartments(): DepartmentStat[] {
  return isDemoMode() ? DEMO_DEPARTMENTS : [];
}

export function getDemoAdminActivities(): AdminActivityItem[] {
  return isDemoMode() ? DEMO_ADMIN_ACTIVITIES : [];
}

export function getDemoLoginActivities(): LoginActivityItem[] {
  return isDemoMode() ? DEMO_LOGIN_ACTIVITIES : [];
}

export function getDemoUsers(): DirectoryUserRecord[] {
  return isDemoMode() ? DEMO_USERS : [];
}

export function getDemoGroups(): DirectoryGroupRecord[] {
  return isDemoMode() ? DEMO_GROUPS : [];
}

export function getDemoRoles(): RoleDefinitionRecord[] {
  return isDemoMode() ? DEMO_ROLES : [];
}

export function getDemoPolicies(): SecurityPolicyRecord[] {
  return isDemoMode() ? DEMO_POLICIES : [];
}

export function getDemoAuditLogs(): AuditLogRecord[] {
  return isDemoMode() ? DEMO_AUDIT_LOGS : [];
}

export function getDemoReports(): ReportCatalogItem[] {
  return isDemoMode() ? DEMO_REPORTS : [];
}

export function getDemoTopologyPreview(): DemoDirectoryTopologyPreview | null {
  return isDemoMode() ? DEMO_TOPOLOGY : null;
}
