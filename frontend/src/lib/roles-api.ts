import { authHeaders } from "@/lib/auth-api";
import { getPublicEnv } from "@/lib/env";
import type { ApiActionResult } from "@/lib/user-types";

export interface AdminRole {
  id: string;
  name: string;
  description: string;
  is_system: boolean;
  permission_codes: string[];
  created_at: string;
}

export interface Permission {
  id: string;
  code: string;
  description: string;
}

export interface CreateRolePayload {
  name: string;
  description: string;
  is_system?: boolean;
  permission_codes?: string[];
}

export interface UpdateRolePayload {
  name?: string;
  description?: string;
  is_system?: boolean;
}

function getRolesBasePath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/roles";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/roles`;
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

export async function fetchRoles(): Promise<ApiActionResult<AdminRole[]>> {
  try {
    const res = await fetch(getRolesBasePath(), {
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
      data: (await res.json()) as AdminRole[],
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

export async function fetchPermissions(): Promise<ApiActionResult<Permission[]>> {
  try {
    const res = await fetch(`${getRolesBasePath()}/permissions`, {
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
      data: (await res.json()) as Permission[],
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

export async function createRole(
  payload: CreateRolePayload
): Promise<ApiActionResult<AdminRole>> {
  try {
    const res = await fetch(getRolesBasePath(), {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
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
      data: (await res.json()) as AdminRole,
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

export async function updateRole(
  roleId: string,
  payload: UpdateRolePayload
): Promise<ApiActionResult<AdminRole>> {
  try {
    const res = await fetch(`${getRolesBasePath()}/${encodeURIComponent(roleId)}`, {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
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
      data: (await res.json()) as AdminRole,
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

export async function assignRolePermissions(
  roleId: string,
  permissionCodes: string[]
): Promise<ApiActionResult<AdminRole>> {
  try {
    const res = await fetch(
      `${getRolesBasePath()}/${encodeURIComponent(roleId)}/permissions`,
      {
        method: "PUT",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ permission_codes: permissionCodes }),
      }
    );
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
      data: (await res.json()) as AdminRole,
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

export async function createPermission(
  code: string,
  description: string
): Promise<ApiActionResult<Permission>> {
  try {
    const res = await fetch(`${getRolesBasePath()}/permissions`, {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ code, description }),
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
      data: (await res.json()) as Permission,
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
