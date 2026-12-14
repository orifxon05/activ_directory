"use client";

import * as React from "react";
import { Globe, Lock, Settings as SettingsIcon, Sliders } from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { PageHeader } from "@/components/common/page-header";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ViewStateSwitcher,
  type ViewStateMode,
} from "@/components/common/state-views";
import { StatusBadge } from "@/components/common/status-badge";
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { getPublicEnv } from "@/lib/env";

export default function SettingsPage() {
  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [density, setDensity] = React.useState<"comfortable" | "compact">(
    "comfortable"
  );
  const [autoRefresh, setAutoRefresh] = React.useState<"manual" | "30s">(
    "manual"
  );
  const env = getPublicEnv();

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Control Plane Preferences"
          title="Settings"
          description="Frontend runtime profile inspection, API proxy endpoints, and console interface preferences."
          actions={
            <ViewStateSwitcher value={viewState} onChange={setViewState} />
          }
        />

        <DemoModeBanner />

        {viewState === "loading" && <LoadingState cards={2} rows={4} />}

        {viewState === "error" && (
          <ErrorState
            title="Failed to Load Console Settings"
            message="Simulated error state: Unable to inspect client configuration."
            onRetry={() => setViewState("ready")}
          />
        )}

        {viewState === "empty" && (
          <EmptyState
            title="No Editable Preferences Loaded"
            description="Restore the populated settings view to inspect runtime configuration."
            actionLabel="Restore Populated Preview"
            onAction={() => setViewState("ready")}
          />
        )}

        {viewState === "ready" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-sky-400" />
                  Public Runtime Profile
                </CardTitle>
                <CardDescription>
                  Read-only values from public environment variables (zero
                  secrets exposed)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Application Name</span>
                  <span className="font-medium text-foreground">
                    {env.appName}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Deployment Profile
                  </span>
                  <StatusBadge
                    status={env.appEnv === "production" ? "enforced" : "warning"}
                    label={env.appEnv}
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">
                    Public API Base URL
                  </span>
                  <span className="truncate font-mono text-sky-300">
                    {env.apiBaseUrl}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between gap-4">
                  <span className="text-muted-foreground">
                    Browser Rewrite Proxy
                  </span>
                  <span className="font-mono text-foreground">
                    /api/backend/*
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-sky-400" />
                  Console Interface Preferences
                </CardTitle>
                <CardDescription>
                  Local browser UI preferences (backend user preferences will
                  persist in PostgreSQL in Phase 1)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-foreground">Theme Palette</p>
                    <p className="text-muted-foreground">
                      Enterprise Midnight Navy Blue
                    </p>
                  </div>
                  <Badge variant="default">Midnight Navy (Locked)</Badge>
                </div>

                <Separator />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-foreground">Table Density</p>
                    <p className="text-muted-foreground">
                      Preferred row spacing for directory tables
                    </p>
                  </div>
                  <Select
                    aria-label="Select table density"
                    value={density}
                    onChange={(e) =>
                      setDensity(
                        e.target.value as "comfortable" | "compact"
                      )
                    }
                    className="h-8 text-xs"
                  >
                    <option value="comfortable">Comfortable</option>
                    <option value="compact">Compact</option>
                  </Select>
                </div>

                <Separator />

                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-medium text-foreground">
                      Health Telemetry Polling
                    </p>
                    <p className="text-muted-foreground">
                      Interval for probing backend connectivity
                    </p>
                  </div>
                  <Select
                    aria-label="Select health polling interval"
                    value={autoRefresh}
                    onChange={(e) =>
                      setAutoRefresh(e.target.value as "manual" | "30s")
                    }
                    className="h-8 text-xs"
                  >
                    <option value="manual">Manual Refresh</option>
                    <option value="30s">Every 30 seconds</option>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-4 w-4 text-sky-400" />
                  Directory &amp; Database Credentials Management
                </CardTitle>
                <CardDescription>
                  Credential editing is intentionally excluded from the browser
                  control plane.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-start gap-3 text-xs leading-relaxed text-muted-foreground">
                <SettingsIcon className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <p>
                  Active Directory bind credentials (
                  <code className="font-mono text-sky-300">AD_BIND_DN</code>,{" "}
                  <code className="font-mono text-sky-300">
                    AD_BIND_PASSWORD
                  </code>
                  ) and PostgreSQL connection strings are managed solely via
                  backend environment variables and secret managers. They are
                  never transmitted to or stored in the Next.js frontend.
                </p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
