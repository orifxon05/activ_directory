import { authHeaders } from "@/lib/auth-api";
import { getPublicEnv } from "@/lib/env";
import type { ApiActionResult } from "@/lib/user-types";

export interface DashboardDepartment {
  name: string;
  user_count: number;
  active_count: number;
  group_count: number;
  manager: string;
  cost_center: string;
}

export interface DashboardActivity {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  category: string;
  status: string;
}

export interface DashboardLogin {
  id: string;
  user_principal: string;
  display_name: string;
  source_ip: string;
  method: string;
  workstation: string;
  timestamp: string;
  outcome: string;
}

export interface DashboardResponse {
  directory_source: "active_directory" | "demo_store" | "unavailable";
  authoritative_store: string;
  postgres_role: string;
  demo_mode: boolean;
  notice: string;
  total_users: number;
  active_users: number;
  disabled_users: number;
  locked_users: number;
  total_groups: number;
  active_ratio_label: string;
  departments: DashboardDepartment[];
  recent_admin_activity: DashboardActivity[];
  recent_logins: DashboardLogin[];
  application_admin_count: number;
  directory_connection_count: number;
}

export interface AuditLogRead {
  id: string;
  timestamp: string;
  actor: string;
  actor_id?: string | null;
  action: string;
  target_object: string;
  category: string;
  source_ip: string;
  request_id?: string | null;
  result: "success" | "warning" | "failed";
  detail: string;
  metadata?: Record<string, unknown> | null;
}

export interface AuditStatsResponse {
  window_days: number;
  total_events: number;
  success_count: number;
  warning_count: number;
  failed_count: number;
  failed_logins: number;
  account_lockouts: number;
  permission_denied: number;
  audit_exports: number;
  policy_changes: number;
}

export interface AuditLogListResponse {
  items: AuditLogRead[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  success_count: number;
  alert_count: number;
}

export interface ListAuditParams {
  search?: string;
  category?: string;
  result?: string;
  page?: number;
  page_size?: number;
}

function getEndpoint(path: string): string {
  if (typeof window !== "undefined") {
    return `/api/backend/${path}`;
  }
  return `${getPublicEnv().apiBaseUrl}/api/${path}`;
}

export async function fetchDashboard(): Promise<
  ApiActionResult<DashboardResponse>
> {
  try {
    const res = await fetch(getEndpoint("dashboard"), {
      method: "GET",
      headers: authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: `Dashboard request failed with HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as DashboardResponse,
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

export async function fetchAuditLogs(
  params: ListAuditParams
): Promise<ApiActionResult<AuditLogListResponse>> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.category && params.category !== "all") {
    qs.set("category", params.category);
  }
  if (params.result && params.result !== "all") {
    qs.set("result", params.result);
  }
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));

  const query = qs.toString();
  const url = query
    ? `${getEndpoint("audit-logs")}?${query}`
    : getEndpoint("audit-logs");

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: `Audit log request failed with HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as AuditLogListResponse,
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

export async function fetchAuditStats(
  days = 30
): Promise<ApiActionResult<AuditStatsResponse>> {
  try {
    const res = await fetch(
      `${getEndpoint("audit-logs")}/stats?days=${encodeURIComponent(String(days))}`,
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: `Audit stats request failed with HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as AuditStatsResponse,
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

export async function downloadAuditExport(
  format: "csv" | "json",
  params: ListAuditParams
): Promise<ApiActionResult<null>> {
  const qs = new URLSearchParams();
  qs.set("format", format);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.category && params.category !== "all") {
    qs.set("category", params.category);
  }
  if (params.result && params.result !== "all") {
    qs.set("result", params.result);
  }

  try {
    const res = await fetch(
      `${getEndpoint("audit-logs")}/export?${qs.toString()}`,
      {
        method: "GET",
        headers: authHeaders(),
        cache: "no-store",
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: `Audit export failed with HTTP ${res.status}`,
      };
    }
    const blob = await res.blob();
    const disposition = res.headers.get("Content-Disposition") ?? "";
    const match = disposition.match(/filename="?([^"]+)"?/);
    const filename = match?.[1] ?? `audit-logs.${format}`;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return {
      ok: true,
      statusCode: res.status,
      data: null,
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
