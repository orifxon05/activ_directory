"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  fetchBackendHealth,
  type HealthSummaryResponse,
} from "@/lib/api-client";

export function AdConnectionCard() {
  const [health, setHealth] = React.useState<HealthSummaryResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const probe = React.useCallback(async () => {
    setLoading(true);
    const result = await fetchBackendHealth();
    if (result.ok && result.data) {
      setHealth(result.data);
      setError(null);
    } else {
      setHealth(null);
      setError(result.error || "Backend API unreachable");
    }
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void probe();
  }, [probe]);

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-4 w-4 text-sky-400" />
            AD Connection Status
          </CardTitle>
          <CardDescription>
            Live backend telemetry — never simulated or faked
          </CardDescription>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Refresh connection status"
          onClick={() => void probe()}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </CardHeader>

      <CardContent className="space-y-3.5">
        {error ? (
          <div className="space-y-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-rose-200">
                FastAPI Control Plane
              </span>
              <StatusBadge status="unreachable" label="Offline" />
            </div>
            <p className="font-mono text-[11px] text-rose-200/80">{error}</p>
            <p className="text-muted-foreground">
              Active Directory status cannot be verified while the backend API
              is stopped.
            </p>
          </div>
        ) : health ? (
          <>
            <div className="rounded-lg border border-border/80 bg-background/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  Active Directory (LDAPS)
                </span>
                <StatusBadge status={health.active_directory.status} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {health.active_directory.detail ||
                  "Awaiting Domain Controller configuration."}
              </p>
            </div>

            <div className="rounded-lg border border-border/80 bg-background/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-medium text-foreground">
                  <Database className="h-4 w-4 text-sky-400" />
                  PostgreSQL Store
                </span>
                <StatusBadge status={health.database.status} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                {health.database.detail}
              </p>
            </div>
          </>
        ) : (
          <div className="py-6 text-center text-xs text-muted-foreground">
            Probing FastAPI health endpoint...
          </div>
        )}

        <div className="pt-1">
          <Link
            href="/active-directory"
            className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 transition-colors hover:text-sky-200"
          >
            Inspect AD DS topology &amp; TLS posture
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
