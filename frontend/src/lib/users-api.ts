import { authHeaders } from "@/lib/auth-api";
import { getPublicEnv } from "@/lib/env";
import type {
  ApiActionResult,
  ListUsersParams,
  UserCreatePayload,
  UserDetailResponse,
  UserListResponse,
  UserMutationResponse,
  UserUpdatePayload,
} from "@/lib/user-types";

function getUsersBasePath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/users";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/users`;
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

export async function fetchUsers(
  params: ListUsersParams
): Promise<ApiActionResult<UserListResponse>> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.department && params.department !== "all") {
    qs.set("department", params.department);
  }
  if (params.status && params.status !== "all") {
    qs.set("status", params.status);
  }
  if (params.sort_by) qs.set("sort_by", params.sort_by);
  if (params.sort_order) qs.set("sort_order", params.sort_order);
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));

  const queryString = qs.toString();
  const url = queryString
    ? `${getUsersBasePath()}?${queryString}`
    : getUsersBasePath();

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
        error: await extractErrorDetail(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as UserListResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error:
        err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}

export async function fetchUserDetail(
  id: string
): Promise<ApiActionResult<UserDetailResponse>> {
  try {
    const res = await fetch(`${getUsersBasePath()}/${encodeURIComponent(id)}`, {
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
      data: (await res.json()) as UserDetailResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error:
        err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}

export async function createUser(
  payload: UserCreatePayload
): Promise<ApiActionResult<UserMutationResponse>> {
  try {
    const res = await fetch(getUsersBasePath(), {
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
      data: (await res.json()) as UserMutationResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error:
        err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}

export async function updateUser(
  id: string,
  payload: UserUpdatePayload
): Promise<ApiActionResult<UserMutationResponse>> {
  try {
    const res = await fetch(`${getUsersBasePath()}/${encodeURIComponent(id)}`, {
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
      data: (await res.json()) as UserMutationResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error:
        err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}

export async function setUserAccountStatus(
  id: string,
  action: "enable" | "disable"
): Promise<ApiActionResult<UserMutationResponse>> {
  try {
    const res = await fetch(
      `${getUsersBasePath()}/${encodeURIComponent(id)}/${action}`,
      {
        method: "POST",
        headers: authHeaders(),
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
      data: (await res.json()) as UserMutationResponse,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      statusCode: 0,
      data: null,
      error:
        err instanceof Error ? err.message : "Unable to reach backend API.",
      networkUnavailable: true,
    };
  }
}
