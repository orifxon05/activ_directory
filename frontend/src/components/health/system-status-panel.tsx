"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

type BadgeTone = "success" | "warning" | "destructive" | "secondary";

function statusTone(status: string): BadgeTone {
  if (status === "healthy" || status === "alive") return "success";
  if (status === "degraded" || status === "not_configured") return "warning";
  if (status === "unhealthy" || status === "unreachable" || status === "misconfigured") {
    return "destructive";
  }
  return "secondary";
}

function StatusIcon({ status }: { status: string }) {
  if (status === "healthy" || status === "alive") {
    return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
  }
  if (status === "degraded" || status === "not_configured") {
    return <AlertTriangle className="h-4 w-4 text-amber-400" />;
  }
  return <XCircle className="h-4 w-4 text-rose-400" />;
}

export function SystemStatusPanel() {
  const [health, setHealth] = React.useState<HealthSummaryResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState<boolean>(true);
  const [lastChecked, setLastChecked] = React.useState<string | null>(null);

  const loadHealth = React.useCallback(async () => {
    setLoading(true);
    const result = await fetchBackendHealth();
    if (result.ok && result.data) {
      setHealth(result.data);
      setError(null);
    } else {
      setHealth(null);
      setError(result.error || "Backend API unreachable");
    }
    setLastChecked(new Date().toLocaleTimeString());
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="h-5 w-5 text-sky-400" />
            Live Infrastructure &amp; Integration Health
          </CardTitle>
          <CardDescription>
            Real-time telemetry from FastAPI backend, PostgreSQL, and ldap3 AD DS probe.
          </CardDescription>
        </div>

        <div className="flex items-center gap-3">
          {lastChecked && (
            <span className="font-mono text-xs text-muted-foreground">
              Checked {lastChecked}
            </span>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadHealth()}
            disabled={loading}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Refresh
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {error ? (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-rose-300">
              <XCircle className="h-4 w-4 shrink-0" />
              <span>Backend API Connection Unavailable</span>
            </div>
            <p className="mt-1.5 font-mono text-xs text-rose-200/80">
              {error}
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Ensure the FastAPI service is running and reachable via{" "}
              <code className="font-mono text-sky-300">/api/backend/health</code>.
            </p>
          </div>
        ) : health ? (
          <div className="grid gap-4 md:grid-cols-3">
            {/* FastAPI API Card */}
            <div className="rounded-lg border border-border/80 bg-background/60 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Server className="h-4 w-4 text-sky-400" />
                  FastAPI Backend
                </span>
                <Badge variant={statusTone(health.status)}>
                  <StatusIcon status={health.status} />
                  {health.status}
                </Badge>
              </div>
              <dl className="mt-3 space-y-1 text-xs text-muted-foreground">
                <div className="flex justify-between">
                  <dt>Service</dt>
                  <dd className="font-mono text-foreground">{health.version}</dd>
                </div>
                <div className="flex justify-between">
                  <dt>Environment</dt>
                  <dd className="font-mono uppercase text-foreground">
                    {health.environment}
                  </dd>
                </div>
              </dl>
            </div>

            {/* PostgreSQL Card */}
            <div className="rounded-lg border border-border/80 bg-background/60 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <Database className="h-4 w-4 text-sky-400" />
                  PostgreSQL
                </span>
                <Badge variant={statusTone(health.database.status)}>
                  <StatusIcon status={health.database.status} />
                  {health.database.status}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {health.database.detail || "No database telemetry reported."}
              </p>
              {health.database.latency_ms !== null && (
                <p className="mt-1.5 font-mono text-xs text-sky-300">
                  SELECT 1 latency: {health.database.latency_ms} ms
                </p>
              )}
            </div>

            {/* Active Directory Card */}
            <div className="rounded-lg border border-border/80 bg-background/60 p-4">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <ShieldCheck className="h-4 w-4 text-sky-400" />
                  Active Directory (LDAPS)
                </span>
                <Badge variant={statusTone(health.active_directory.status)}>
                  <StatusIcon status={health.active_directory.status} />
                  {health.active_directory.status}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                {health.active_directory.detail ||
                  "Real ldap3 probe without simulated data."}
              </p>
              <p className="mt-1.5 font-mono text-xs text-muted-foreground">
                TLS enforced:{" "}
                <span className="text-foreground">
                  {health.active_directory.tls_enabled ? "enabled" : "disabled"}
                </span>
              </p>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-sm text-muted-foreground">
            Probing backend health endpoints...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
