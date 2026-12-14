import { getPublicEnv } from "@/lib/env";
import type { ApiActionResult } from "@/lib/user-types";

export interface AdminUserProfile {
  id: string;
  username: string;
  email: string;
  display_name: string;
  is_active: boolean;
  role_name: string | null;
  last_login_at: string | null;
}

export interface AdminUserWithPermissions extends AdminUserProfile {
  permissions: string[];
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: AdminUserWithPermissions;
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

const ACCESS_TOKEN_KEY = "oriftech_access_token";
const REFRESH_TOKEN_KEY = "oriftech_refresh_token";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
  window.sessionStorage.removeItem(REFRESH_TOKEN_KEY);
}

export function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...extra,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function getAuthBasePath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/auth";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/auth`;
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
          return loc ? `${loc}: ${item.msg ?? "Invalid value"}` : (item.msg ?? "Validation error");
        })
        .join("; ");
    }
  } catch {
    // Fallback to HTTP status message
  }
  return `Request failed with HTTP ${response.status}`;
}

export async function loginAdmin(
  username: string,
  password: string
): Promise<ApiActionResult<LoginResponse>> {
  try {
    const res = await fetch(`${getAuthBasePath()}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractErrorDetail(res),
      };
    }
    const data = (await res.json()) as LoginResponse;
    setTokens(data.access_token, data.refresh_token);
    return { ok: true, statusCode: res.status, data, error: null };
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

export async function logoutAdmin(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearTokens();
    return true;
  }
  try {
    const res = await fetch(`${getAuthBasePath()}/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    clearTokens();
    return res.ok;
  } catch {
    clearTokens();
    return false;
  }
}

export async function refreshSession(): Promise<ApiActionResult<RefreshResponse>> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    return { ok: false, statusCode: 401, data: null, error: "No refresh token available." };
  }
  try {
    const res = await fetch(`${getAuthBasePath()}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractErrorDetail(res),
      };
    }
    const data = (await res.json()) as RefreshResponse;
    setTokens(data.access_token, data.refresh_token);
    return { ok: true, statusCode: res.status, data, error: null };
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

export async function fetchCurrentAdmin(): Promise<ApiActionResult<AdminUserProfile>> {
  try {
    const res = await fetch(`${getAuthBasePath()}/me`, {
      method: "GET",
      headers: authHeaders(),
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
      data: (await res.json()) as AdminUserProfile,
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
