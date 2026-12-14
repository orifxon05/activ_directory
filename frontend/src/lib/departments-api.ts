import { authHeaders } from "@/lib/auth-api";
import { listFallbackDemoUsers } from "@/lib/demo-users-fallback";
import { getPublicEnv } from "@/lib/env";
import type { ApiActionResult } from "@/lib/user-types";

export type DepartmentStatus = "active" | "inactive" | "pending_sync";

export interface OrganizationalUnitNode {
  ou_name: string;
  distinguished_name: string;
  parent_ou: string | null;
  department_name: string | null;
  user_count: number;
  ad_verified: boolean;
  children: OrganizationalUnitNode[];
}

export interface DepartmentItem {
  id: string;
  name: string;
  description: string;
  manager: string;
  user_count: number;
  ou_name: string;
  ou_distinguished_name: string;
  status: DepartmentStatus;
  data_source: string;
  ad_verified: boolean;
}

export interface DepartmentListResponse {
  items: DepartmentItem[];
  ou_hierarchy: OrganizationalUnitNode;
  total_departments: number;
  total_users: number;
  demo_mode: boolean;
  ad_ou_discovery_status:
    | "demo_preview"
    | "verified"
    | "not_configured"
    | "unreachable";
  architecture_note: string;
  notice: string;
}

function getDepartmentsPath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/departments";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/departments`;
}

export async function fetchDepartments(): Promise<
  ApiActionResult<DepartmentListResponse>
> {
  try {
    const res = await fetch(getDepartmentsPath(), {
      method: "GET",
      headers: authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: `Request failed with HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as DepartmentListResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error: err instanceof Error ? err.message : "Backend API unreachable",
      networkUnavailable: true,
    };
  }
}

export function getFallbackDemoDepartments(): DepartmentListResponse {
  const users = listFallbackDemoUsers({ page: 1, page_size: 100 }).items;
  const counts: Record<string, number> = {};
  for (const u of users) {
    counts[u.department] = (counts[u.department] ?? 0) + 1;
  }

  const blueprint = [
    {
      id: "dept-administration",
      name: "Administration",
      ou_name: "Administration",
      description:
        "Executive leadership, corporate governance, facilities, and office operations.",
      manager: "Azizbek Karimov",
    },
    {
      id: "dept-it",
      name: "IT Department",
      ou_name: "IT",
      description:
        "Enterprise infrastructure, IAM engineering, SOC operations, and internal platforms.",
      manager: "Sardorbek Alimov",
    },
    {
      id: "dept-finance",
      name: "Finance",
      ou_name: "Finance",
      description:
        "Corporate treasury, accounting controls, ERP approvals, and internal audit.",
      manager: "Malika Rakhimova",
    },
    {
      id: "dept-hr",
      name: "HR Department",
      ou_name: "HR",
      description:
        "People operations, talent onboarding, offboarding lifecycle, and compliance.",
      manager: "Nilufar Umarova",
    },
    {
      id: "dept-marketing",
      name: "Marketing",
      ou_name: "Marketing",
      description:
        "Brand strategy, digital campaigns, partner communications, and events.",
      manager: "Kamola Yusupova",
    },
  ];

  const items: DepartmentItem[] = blueprint.map((bp) => ({
    id: bp.id,
    name: bp.name,
    description: bp.description,
    manager: bp.manager,
    user_count: counts[bp.name] ?? 0,
    ou_name: bp.ou_name,
    ou_distinguished_name: `OU=${bp.ou_name},OU=ORIFTECH,DC=oriftech,DC=demo`,
    status: "active",
    data_source: "Demo Browser Store (Not AD)",
    ad_verified: false,
  }));

  const children: OrganizationalUnitNode[] = items.map((dept) => ({
    ou_name: dept.ou_name,
    distinguished_name: dept.ou_distinguished_name,
    parent_ou: "ORIFTECH",
    department_name: dept.name,
    user_count: dept.user_count,
    ad_verified: false,
    children: [],
  }));

  const totalUsers = items.reduce((sum, d) => sum + d.user_count, 0);

  return {
    items,
    ou_hierarchy: {
      ou_name: "ORIFTECH",
      distinguished_name: "OU=ORIFTECH,DC=oriftech,DC=demo",
      parent_ou: null,
      department_name: "ORIFTECH Enterprise Root",
      user_count: totalUsers,
      ad_verified: false,
      children,
    },
    total_departments: items.length,
    total_users: totalUsers,
    demo_mode: true,
    ad_ou_discovery_status: "demo_preview",
    architecture_note:
      "Organizational Units (OUs) are hierarchical Active Directory containers used for administrative delegation and Group Policy (GPO) application. They are distinct from Security Groups, which govern access permissions.",
    notice:
      "Offline browser demo fallback active (FastAPI backend not reachable). Counts reflect local browser demo records only and are NOT live Active Directory data.",
  };
}
