import { authHeaders } from "@/lib/auth-api";
import { getPublicEnv } from "@/lib/env";
import type { ApiActionResult } from "@/lib/user-types";

export interface DomainPolicyRead {
  status: "ok" | "unreachable" | "misconfigured" | "not_configured";
  min_password_length: number | null;
  complexity_required: boolean | null;
  lockout_threshold: number | null;
  lockout_duration_minutes: number | null;
  lockout_observation_minutes: number | null;
  max_password_age_days: number | null;
  min_password_age_days: number | null;
  password_history_length: number | null;
  retrieved_at: string | null;
  detail: string | null;
}

export interface SecurityPolicy {
  source: "domain" | "application";
  ad_enabled: boolean;
  modifiable: boolean;
  notice: string;
  min_password_length: number;
  complexity_enabled: boolean;
  require_uppercase: boolean;
  require_lowercase: boolean;
  require_digit: boolean;
  require_symbol: boolean;
  lockout_threshold: number;
  lockout_duration_minutes: number;
  max_password_age_days: number;
  min_password_age_days: number;
  inactive_account_days: number;
  privileged_monitoring_enabled: boolean;
  privileged_review_interval_days: number;
  updated_by: string | null;
  updated_at: string | null;
  domain_policy: DomainPolicyRead;
}

export interface SecurityPolicyUpdatePayload {
  confirm: true;
  reason: string;
  min_password_length?: number;
  complexity_enabled?: boolean;
  require_uppercase?: boolean;
  require_lowercase?: boolean;
  require_digit?: boolean;
  require_symbol?: boolean;
  lockout_threshold?: number;
  lockout_duration_minutes?: number;
  max_password_age_days?: number;
  min_password_age_days?: number;
  inactive_account_days?: number;
  privileged_monitoring_enabled?: boolean;
  privileged_review_interval_days?: number;
}

export interface InactiveAccount {
  username: string;
  display_name: string;
  status: string;
  last_logon: string | null;
  days_inactive: number | null;
  source: string;
}

export interface InactiveAccountsResponse {
  threshold_days: number;
  total: number;
  items: InactiveAccount[];
  notice: string;
}

export interface PrivilegedAccount {
  account: string;
  display_name: string | null;
  privileged_group: string;
  source: string;
}

export interface PrivilegedAccountsResponse {
  monitoring_enabled: boolean;
  review_interval_days: number;
  total: number;
  items: PrivilegedAccount[];
  notice: string;
}

function getPoliciesBasePath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/security-policies";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/security-policies`;
}

async function extractErrorDetail(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      detail?: string | Array<{ msg?: string; loc?: Array<string | number> }>;
    };
    if (typeof payload.detail === "string") {
      return payload.detail;
    }
    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      return payload.detail
        .map((item) => {
          const loc = item.loc ? item.loc.slice(1).join(".") : "";
          return loc
            ? `${loc}: ${item.msg ?? "Invalid value"}`
            : (item.msg ?? "Validation error");
        })
        .join("; ");
    }
  } catch {
    // Fallback to HTTP status message below.
  }
  return `Request failed with HTTP ${response.status}`;
}

async function policyRequest<T>(
  path: string,
  init?: RequestInit
): Promise<ApiActionResult<T>> {
  try {
    const res = await fetch(`${getPoliciesBasePath()}${path}`, {
      ...init,
      headers: authHeaders(init?.headers as Record<string, string> | undefined),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractErrorDetail(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as T,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error: err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}

export function fetchSecurityPolicy(): Promise<ApiActionResult<SecurityPolicy>> {
  return policyRequest<SecurityPolicy>("");
}

export function updateSecurityPolicy(
  payload: SecurityPolicyUpdatePayload
): Promise<ApiActionResult<SecurityPolicy>> {
  return policyRequest<SecurityPolicy>("", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export function fetchInactiveAccounts(): Promise<
  ApiActionResult<InactiveAccountsResponse>
> {
  return policyRequest<InactiveAccountsResponse>("/reports/inactive-accounts");
}

export function fetchPrivilegedAccounts(): Promise<
  ApiActionResult<PrivilegedAccountsResponse>
> {
  return policyRequest<PrivilegedAccountsResponse>(
    "/reports/privileged-accounts"
  );
}
