import { getPublicEnv } from "@/lib/env";

export interface DatabaseComponentHealth {
  status: "healthy" | "unhealthy" | "not_configured";
  configured: boolean;
  latency_ms: number | null;
  detail: string | null;
}

export interface ActiveDirectoryComponentHealth {
  status: "healthy" | "unreachable" | "not_configured" | "misconfigured";
  configured: boolean;
  tls_enabled: boolean;
  latency_ms: number | null;
  detail: string | null;
}

export interface HealthSummaryResponse {
  status: "healthy" | "degraded" | "unhealthy";
  service: string;
  version: string;
  environment: string;
  timestamp: string;
  database: DatabaseComponentHealth;
  active_directory: ActiveDirectoryComponentHealth;
}

export interface SystemStatusResponse {
  service: string;
  version: string;
  environment: string;
  database_configured: boolean;
  active_directory_configured: boolean;
  ldaps_enforced: boolean;
  implemented_modules: string[];
  foundation_ready: boolean;
}

export interface ApiClientResult<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
  sourceUrl: string;
}

/**
 * Queries the FastAPI backend health endpoint through the Next.js rewrite proxy
 * (`/api/backend/health`) when running in browser, or directly via configured base URL.
 */
export async function fetchBackendHealth(): Promise<
  ApiClientResult<HealthSummaryResponse>
> {
  const { apiBaseUrl } = getPublicEnv();
  const targetUrl =
    typeof window !== "undefined"
      ? "/api/backend/health"
      : `${apiBaseUrl}/api/v1/health`;

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        data: null,
        error: `Backend responded with HTTP ${response.status}`,
        sourceUrl: targetUrl,
      };
    }

    const payload = (await response.json()) as HealthSummaryResponse;
    return {
      ok: true,
      data: payload,
      error: null,
      sourceUrl: targetUrl,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to reach backend API.";
    return {
      ok: false,
      data: null,
      error: message,
      sourceUrl: targetUrl,
    };
  }
}

export async function fetchSystemStatus(): Promise<
  ApiClientResult<SystemStatusResponse>
> {
  const { apiBaseUrl } = getPublicEnv();
  const targetUrl =
    typeof window !== "undefined"
      ? "/api/backend/system/status"
      : `${apiBaseUrl}/api/v1/system/status`;

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        ok: false,
        data: null,
        error: `Backend responded with HTTP ${response.status}`,
        sourceUrl: targetUrl,
      };
    }

    const payload = (await response.json()) as SystemStatusResponse;
    return {
      ok: true,
      data: payload,
      error: null,
      sourceUrl: targetUrl,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to reach backend API.";
    return {
      ok: false,
      data: null,
      error: message,
      sourceUrl: targetUrl,
    };
  }
}
