"use client";

import * as React from "react";
import {
  Activity,
  LogIn,
  RefreshCw,
  Shield,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ViewStateSwitcher,
  type ViewStateMode,
} from "@/components/common/state-views";
import { StatusBadge } from "@/components/common/status-badge";
import { AdConnectionCard } from "@/components/dashboard/ad-connection-card";
import { DepartmentDistributionChart } from "@/components/dashboard/department-chart";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getDemoAdminActivities,
  getDemoDashboardMetrics,
  getDemoDepartments,
  getDemoLoginActivities,
  isDemoMode,
  type DepartmentStat,
} from "@/data/demo-data";
import { fetchDashboard, type DashboardResponse } from "@/lib/platform-api";

const DEPT_COLORS = [
  "bg-sky-400",
  "bg-indigo-400",
  "bg-emerald-400",
  "bg-cyan-400",
  "bg-violet-400",
];

export function OverviewDashboard() {
  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [apiDashboard, setApiDashboard] =
    React.useState<DashboardResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = React.useState(false);

  const demoActive = isDemoMode();

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDashboard();
    if (res.ok && res.data) {
      setApiDashboard(res.data);
      setOfflineFallback(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      setApiDashboard(null);
      setOfflineFallback(true);
      setLoading(false);
      return;
    }

    setApiDashboard(null);
    setError(res.error || "Unable to fetch dashboard metrics.");
    setLoading(false);
  }, [demoActive]);

  React.useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const fallbackMetrics = getDemoDashboardMetrics();
  const fallbackDepartments = getDemoDepartments();
  const fallbackAdminActivities = getDemoAdminActivities();
  const fallbackLogins = getDemoLoginActivities();

  const departments: DepartmentStat[] = apiDashboard
    ? apiDashboard.departments.map((d, index) => ({
        name: d.name,
        userCount: d.user_count,
        activeCount: d.active_count,
        groupCount: d.group_count,
        manager: d.manager,
        costCenter: d.cost_center,
        colorClass: DEPT_COLORS[index % DEPT_COLORS.length],
      }))
    : offlineFallback
      ? fallbackDepartments
      : [];

  const totalUsers = apiDashboard
    ? apiDashboard.total_users
    : (fallbackMetrics?.totalUsers ?? 0);
  const activeUsers = apiDashboard
    ? apiDashboard.active_users
    : (fallbackMetrics?.activeUsers ?? 0);
  const disabledUsers = apiDashboard
    ? apiDashboard.disabled_users
    : (fallbackMetrics?.disabledUsers ?? 0);
  const totalGroups = apiDashboard
    ? apiDashboard.total_groups
    : (fallbackMetrics?.totalGroups ?? 0);
  const activeRatioLabel = apiDashboard
    ? apiDashboard.active_ratio_label
    : (fallbackMetrics?.activeRatioLabel ?? "0% active accounts");

  const adminActivities = apiDashboard
    ? apiDashboard.recent_admin_activity
    : offlineFallback
      ? fallbackAdminActivities
      : [];

  const loginActivities = apiDashboard
    ? apiDashboard.recent_logins.map((e) => ({
        id: e.id,
        displayName: e.display_name,
        userPrincipal: e.user_principal,
        sourceIp: e.source_ip,
        method: e.method,
        timestamp: e.timestamp,
        outcome: e.outcome,
      }))
    : offlineFallback
      ? fallbackLogins
      : [];

  const showLoading =
    viewState === "loading" || (viewState === "ready" && loading);
  const showError =
    viewState === "error" || (viewState === "ready" && !loading && Boolean(error));

  const hasData = Boolean(apiDashboard) || (offlineFallback && demoActive);

  return (
    <div className="space-y-6">
      <PageHeader
        section="Overview"
        title="Enterprise IAM Operations Overview"
        description="Unified directory metrics, department distribution, Active Directory connectivity, and authentication telemetry."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ViewStateSwitcher value={viewState} onChange={setViewState} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadDashboard()}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <DemoModeBanner />

      {showLoading && <LoadingState cards={4} rows={5} />}

      {!showLoading && showError && (
        <ErrorState
          title="Dashboard Telemetry Unavailable"
          message={
            viewState === "error"
              ? "Simulated error state: Unable to retrieve dashboard widgets. Check FastAPI health or retry."
              : error || "Unable to retrieve dashboard telemetry."
          }
          onRetry={() => {
            setViewState("ready");
            void loadDashboard();
          }}
        />
      )}

      {!showLoading && !showError && viewState === "empty" && (
        <EmptyState
          title="No Directory Metrics Available"
          description="No directory records are currently loaded. Connect an Active Directory Domain Controller or switch back to populated preview."
          actionLabel="Restore Populated Preview"
          onAction={() => setViewState("ready")}
        />
      )}

      {!showLoading && !showError && viewState === "ready" && (
        <>
          {!hasData ||
          (apiDashboard && apiDashboard.directory_source === "unavailable") ? (
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <EmptyState
                  title="Active Directory Connection Required"
                  description={
                    apiDashboard?.notice ||
                    "Demo sample data is disabled in production mode. Connect Active Directory Domain Services to display live directory metrics."
                  }
                />
              </div>
              <AdConnectionCard />
            </div>
          ) : (
            <div className="space-y-6">
              <section
                aria-label="Directory Summary Metrics"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
              >
                <StatCard
                  title="Total Users"
                  value={totalUsers.toLocaleString()}
                  subtitle={
                    apiDashboard?.authoritative_store ||
                    "Offline browser demo store"
                  }
                  icon={Users}
                  tone="default"
                />
                <StatCard
                  title="Active Users"
                  value={activeUsers.toLocaleString()}
                  subtitle={activeRatioLabel}
                  icon={UserCheck}
                  tone="success"
                />
                <StatCard
                  title="Disabled Users"
                  value={disabledUsers.toLocaleString()}
                  subtitle="Offboarded & archived"
                  icon={UserMinus}
                  tone="warning"
                />
                <StatCard
                  title="Total Groups"
                  value={totalGroups.toLocaleString()}
                  subtitle="Security & distribution"
                  icon={Shield}
                  tone="default"
                />
              </section>

              <section className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <DepartmentDistributionChart departments={departments} />
                </div>
                <div>
                  <AdConnectionCard />
                </div>
              </section>

              <section className="grid gap-6 xl:grid-cols-2">
                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-sky-400" />
                        Recent Administrative Activities
                      </CardTitle>
                      <CardDescription>
                        {apiDashboard
                          ? "From FastAPI /api/dashboard audit stream"
                          : "Offline browser demo preview"}
                      </CardDescription>
                    </div>
                    <Badge variant={offlineFallback ? "warning" : "outline"}>
                      {offlineFallback ? "Offline Demo" : "Backend API"}
                    </Badge>
                  </CardHeader>
                  <CardContent className="px-0 pb-2">
                    {adminActivities.length === 0 ? (
                      <p className="px-6 py-8 text-center text-xs text-muted-foreground">
                        No administrative audit events recorded yet.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Action &amp; Target</TableHead>
                            <TableHead>Operator</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">When</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {adminActivities.map((item) => (
                            <TableRow key={item.id}>
                              <TableCell>
                                <p className="font-medium text-foreground">
                                  {item.action}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  {item.target}
                                </p>
                              </TableCell>
                              <TableCell className="font-mono text-xs text-muted-foreground">
                                {item.actor}
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={item.status} />
                              </TableCell>
                              <TableCell className="text-right text-xs text-muted-foreground">
                                {item.timestamp}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <LogIn className="h-4 w-4 text-sky-400" />
                        Recent Login Activity
                      </CardTitle>
                      <CardDescription>
                        {apiDashboard
                          ? "Authentication audit events from /api/dashboard"
                          : "Simulated authentication & MFA events"}
                      </CardDescription>
                    </div>
                    <Badge variant={offlineFallback ? "warning" : "outline"}>
                      {offlineFallback ? "Offline Demo" : "Backend API"}
                    </Badge>
                  </CardHeader>
                  <CardContent className="px-0 pb-2">
                    {loginActivities.length === 0 ? (
                      <p className="px-6 py-8 text-center text-xs text-muted-foreground">
                        No authentication events recorded yet.
                      </p>
                    ) : (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Principal</TableHead>
                            <TableHead>Method &amp; IP</TableHead>
                            <TableHead>Outcome</TableHead>
                            <TableHead className="text-right">Time</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {loginActivities.map((event) => (
                            <TableRow key={event.id}>
                              <TableCell>
                                <p className="font-medium text-foreground">
                                  {event.displayName}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  {event.userPrincipal}
                                </p>
                              </TableCell>
                              <TableCell>
                                <p className="text-xs text-foreground">
                                  {event.method}
                                </p>
                                <p className="font-mono text-xs text-muted-foreground">
                                  {event.sourceIp}
                                </p>
                              </TableCell>
                              <TableCell>
                                <StatusBadge status={event.outcome} />
                              </TableCell>
                              <TableCell className="text-right text-xs text-muted-foreground">
                                {event.timestamp}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
