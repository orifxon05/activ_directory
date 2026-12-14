import { authHeaders } from "@/lib/auth-api";
import { getPublicEnv } from "@/lib/env";
import type {
  GroupCreatePayload,
  GroupDetailResponse,
  GroupListResponse,
  GroupMutationResponse,
  GroupUpdatePayload,
  ListGroupsParams,
} from "@/lib/group-types";
import type { ApiActionResult } from "@/lib/user-types";

function getGroupsBasePath(): string {
  if (typeof window !== "undefined") {
    return "/api/backend/groups";
  }
  return `${getPublicEnv().apiBaseUrl}/api/v1/groups`;
}

async function extractError(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>;
    };
    if (typeof payload.detail === "string") return payload.detail;
    if (Array.isArray(payload.detail) && payload.detail.length > 0) {
      return payload.detail.map((d) => d.msg ?? "Validation error").join("; ");
    }
  } catch {
    // ignore parse failure
  }
  return `Request failed with HTTP ${response.status}`;
}

export async function fetchGroups(
  params: ListGroupsParams
): Promise<ApiActionResult<GroupListResponse>> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  if (params.group_type && params.group_type !== "all") {
    qs.set("group_type", params.group_type);
  }
  if (params.classification && params.classification !== "all") {
    qs.set("classification", params.classification);
  }
  if (params.scope && params.scope !== "all") qs.set("scope", params.scope);
  if (params.sort_by) qs.set("sort_by", params.sort_by);
  if (params.sort_order) qs.set("sort_order", params.sort_order);
  if (params.page) qs.set("page", String(params.page));
  if (params.page_size) qs.set("page_size", String(params.page_size));

  const query = qs.toString();
  const url = query ? `${getGroupsBasePath()}?${query}` : getGroupsBasePath();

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
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupListResponse,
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

export async function fetchGroupDetail(
  id: string
): Promise<ApiActionResult<GroupDetailResponse>> {
  try {
    const res = await fetch(`${getGroupsBasePath()}/${encodeURIComponent(id)}`, {
      method: "GET",
      headers: authHeaders(),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupDetailResponse,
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

export async function createGroup(
  payload: GroupCreatePayload
): Promise<ApiActionResult<GroupMutationResponse>> {
  try {
    const res = await fetch(getGroupsBasePath(), {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupMutationResponse,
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

export async function updateGroupDescription(
  id: string,
  payload: GroupUpdatePayload
): Promise<ApiActionResult<GroupMutationResponse>> {
  try {
    const res = await fetch(`${getGroupsBasePath()}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupMutationResponse,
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

export async function addGroupMember(
  groupId: string,
  userId: string
): Promise<ApiActionResult<GroupMutationResponse>> {
  try {
    const res = await fetch(
      `${getGroupsBasePath()}/${encodeURIComponent(groupId)}/members`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ user_id: userId }),
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupMutationResponse,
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

export async function removeGroupMember(
  groupId: string,
  userId: string
): Promise<ApiActionResult<GroupMutationResponse>> {
  try {
    const res = await fetch(
      `${getGroupsBasePath()}/${encodeURIComponent(groupId)}/members/${encodeURIComponent(userId)}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        statusCode: res.status,
        data: null,
        error: await extractError(res),
      };
    }
    return {
      ok: true,
      statusCode: res.status,
      data: (await res.json()) as GroupMutationResponse,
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
