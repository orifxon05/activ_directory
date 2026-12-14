import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const backendInternalUrl =
    process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000";

  let backendReachable = false;
  let backendStatus: string = "unreachable";

  try {
    const res = await fetch(`${backendInternalUrl}/api/v1/health/live`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (res.ok) {
      backendReachable = true;
      backendStatus = "alive";
    } else {
      backendStatus = `http_${res.status}`;
    }
  } catch {
    backendReachable = false;
    backendStatus = "unreachable";
  }

  return NextResponse.json(
    {
      status: "alive",
      service: "oriftech-ad-manager-frontend",
      environment: process.env.NEXT_PUBLIC_APP_ENV || "demo",
      backend_reachable: backendReachable,
      backend_status: backendStatus,
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
