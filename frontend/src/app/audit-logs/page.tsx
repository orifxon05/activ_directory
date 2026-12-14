"use client";

import * as React from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileKey2,
  KeyRound,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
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
import { AppShell } from "@/components/layout/app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDemoAuditLogs, isDemoMode } from "@/data/demo-data";
import { useAuth } from "@/lib/auth-context";
import {
  downloadAuditExport,
  fetchAuditLogs,
  fetchAuditStats,
  type AuditLogListResponse,
  type AuditStatsResponse,
} from "@/lib/platform-api";

export default function AuditLogsPage() {
  const demoActive = isDemoMode();
  const { hasPermission } = useAuth();
  const canExport = hasPermission("audit:export");

  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [resultFilter, setResultFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const [data, setData] = React.useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = React.useState(false);
  const [stats, setStats] = React.useState<AuditStatsResponse | null>(null);
  const [exporting, setExporting] = React.useState(false);
  const [exportError, setExportError] = React.useState<string | null>(null);

  const loadLogs = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchAuditLogs({
      search,
      category: categoryFilter,
      result: resultFilter,
      page,
      page_size: 10,
    });

    if (res.ok && res.data) {
      setData(res.data);
      setOfflineFallback(false);
      setLoading(false);
      const statsRes = await fetchAuditStats(30);
      setStats(statsRes.ok ? statsRes.data : null);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const localLogs = getDemoAuditLogs().filter((entry) => {
        const q = search.trim().toLowerCase();
        const matchesQ =
          !q ||
          entry.actor.toLowerCase().includes(q) ||
          entry.action.toLowerCase().includes(q) ||
          entry.targetObject.toLowerCase().includes(q);
        const matchesCat =
          categoryFilter === "all" || entry.category === categoryFilter;
        const matchesRes =
          resultFilter === "all" || entry.result === resultFilter;
        return matchesQ && matchesCat && matchesRes;
      });
      setData({
        items: localLogs.map((l) => ({
          id: l.id,
          timestamp: l.timestamp,
          actor: l.actor,
          action: l.action,
          target_object: l.targetObject,
          category: l.category,
          source_ip: l.sourceIp,
          result: l.result,
          detail: "",
        })),
        total: localLogs.length,
        page: 1,
        page_size: 10,
        total_pages: 1,
        success_count: localLogs.filter((l) => l.result === "success").length,
        alert_count: localLogs.filter((l) => l.result !== "success").length,
      });
      setOfflineFallback(true);
      setLoading(false);
      return;
    }

    setData(null);
    setError(res.error || "Unable to retrieve audit logs.");
    setLoading(false);
  }, [categoryFilter, demoActive, page, resultFilter, search]);

  React.useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const handleExport = React.useCallback(
    async (format: "csv" | "json") => {
      setExportError(null);
      setExporting(true);
      const res = await downloadAuditExport(format, {
        search,
        category: categoryFilter,
        result: resultFilter,
      });
      setExporting(false);
      if (!res.ok) {
        setExportError(res.error || "Audit export failed.");
      } else {
        void loadLogs();
      }
    },
    [categoryFilter, loadLogs, resultFilter, search]
  );

  const showLoading =
    viewState === "loading" || (viewState === "ready" && loading);
  const showError =
    viewState === "error" || (viewState === "ready" && !loading && Boolean(error));

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Forensics & Traceability"
          title="Audit Logs"
          description="Chronological record of administrative actions, authentication events, and policy verifications."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ViewStateSwitcher value={viewState} onChange={setViewState} />
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadLogs()}
                disabled={loading}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              {canExport && !offlineFallback && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExport("csv")}
                    disabled={exporting}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleExport("json")}
                    disabled={exporting}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </Button>
                </>
              )}
            </div>
          }
        />

        <DemoModeBanner />

        {showLoading && <LoadingState cards={3} rows={6} />}

        {!showLoading && showError && (
          <ErrorState
            title="Audit Stream Unavailable"
            message={
              viewState === "error"
                ? "Simulated error state: Unable to query the immutable audit log store."
                : error || "Unable to load audit logs."
            }
            onRetry={() => {
              setViewState("ready");
              void loadLogs();
            }}
          />
        )}

        {!showLoading && !showError && viewState === "empty" && (
          <EmptyState
            title="No Audit Events Recorded"
            description="Audit events will appear once PostgreSQL audit models and IAM operations are active."
            actionLabel="Restore Populated Preview"
            onAction={() => setViewState("ready")}
          />
        )}

        {!showLoading && !showError && viewState === "ready" && data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                title="Total Events"
                value={data.total}
                subtitle={
                  offlineFallback
                    ? "Offline browser preview"
                    : "FastAPI /api/audit-logs"
                }
                icon={ScrollText}
              />
              <StatCard
                title="Succeeded"
                value={data.success_count}
                subtitle="Verified actions"
                icon={CheckCircle2}
                tone="success"
              />
              <StatCard
                title="Alerts / Failures"
                value={data.alert_count}
                subtitle="Warnings & failures"
                icon={AlertTriangle}
                tone="warning"
              />
            </div>

            {exportError && (
              <p className="text-sm text-destructive">{exportError}</p>
            )}

            {stats && !offlineFallback && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard
                  title="Failed Logins"
                  value={stats.failed_logins}
                  subtitle={`Last ${stats.window_days} days`}
                  icon={KeyRound}
                  tone="warning"
                />
                <StatCard
                  title="Account Lockouts"
                  value={stats.account_lockouts}
                  subtitle={`Last ${stats.window_days} days`}
                  icon={Ban}
                  tone="warning"
                />
                <StatCard
                  title="Permission Denied"
                  value={stats.permission_denied}
                  subtitle={`Last ${stats.window_days} days`}
                  icon={ShieldAlert}
                />
                <StatCard
                  title="Audit Exports"
                  value={stats.audit_exports}
                  subtitle={`Last ${stats.window_days} days`}
                  icon={Download}
                />
                <StatCard
                  title="Policy Changes"
                  value={stats.policy_changes}
                  subtitle={`Last ${stats.window_days} days`}
                  icon={FileKey2}
                />
              </div>
            )}

            <Card>
              <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Audit Event Stream</CardTitle>
                  <CardDescription>
                    Redacted immutable audit events stored in PostgreSQL /
                    application buffer
                  </CardDescription>
                </div>
                <Badge variant={offlineFallback ? "warning" : "outline"}>
                  {offlineFallback
                    ? "Offline Browser Demo"
                    : `${data.items.length} of ${data.total} events`}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 md:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search actor, action, or target DN..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    aria-label="Filter by audit category"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Categories</option>
                    <option value="User Lifecycle">User Lifecycle</option>
                    <option value="Group Membership">Group Membership</option>
                    <option value="Policy">Policy</option>
                    <option value="Authentication">Authentication</option>
                  </Select>
                  <Select
                    aria-label="Filter by event result"
                    value={resultFilter}
                    onChange={(e) => {
                      setResultFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Results</option>
                    <option value="success">Success</option>
                    <option value="warning">Warning</option>
                    <option value="failed">Failed</option>
                  </Select>
                </div>

                {data.items.length === 0 ? (
                  <EmptyState
                    title="No matching audit events"
                    description="Clear your search or filter selections to inspect all audit entries."
                    actionLabel="Clear Filters"
                    onAction={() => {
                      setSearch("");
                      setCategoryFilter("all");
                      setResultFilter("all");
                      setPage(1);
                    }}
                  />
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Timestamp</TableHead>
                          <TableHead>Actor</TableHead>
                          <TableHead>Action &amp; Target</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Source IP</TableHead>
                          <TableHead className="text-right">Result</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.items.map((entry) => (
                          <TableRow key={entry.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {entry.timestamp}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-foreground">
                              {entry.actor}
                            </TableCell>
                            <TableCell>
                              <p className="font-mono text-xs font-semibold text-sky-300">
                                {entry.action}
                              </p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {entry.target_object}
                              </p>
                              {entry.detail && (
                                <p className="text-[11px] text-muted-foreground/80">
                                  {entry.detail}
                                </p>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">
                                {entry.category}
                              </Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {entry.source_ip}
                            </TableCell>
                            <TableCell className="text-right">
                              <StatusBadge status={entry.result} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    <div className="flex items-center justify-between border-t border-border/70 pt-4 text-xs text-muted-foreground">
                      <span>
                        Page {data.page} of {data.total_pages} ({data.total}{" "}
                        total)
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={data.page <= 1}
                          onClick={() => setPage(data.page - 1)}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Prev
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={data.page >= data.total_pages}
                          onClick={() => setPage(data.page + 1)}
                        >
                          Next
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
