"use client";

import * as React from "react";
import {
  Building2,
  FolderTree,
  RefreshCw,
  UserCheck,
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
import { OuHierarchyTree } from "@/components/departments/ou-hierarchy-tree";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { isDemoMode } from "@/data/demo-data";
import {
  fetchDepartments,
  getFallbackDemoDepartments,
  type DepartmentListResponse,
} from "@/lib/departments-api";
import { cn } from "@/lib/utils";

export default function DepartmentsPage() {
  const demoActive = isDemoMode();

  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [selectedOu, setSelectedOu] = React.useState<string | null>(null);
  const [data, setData] = React.useState<DepartmentListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = React.useState(false);

  const loadDepartments = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    const res = await fetchDepartments();
    if (res.ok && res.data) {
      setData(res.data);
      setOfflineFallback(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      setData(getFallbackDemoDepartments());
      setOfflineFallback(true);
      setLoading(false);
      return;
    }

    setData(null);
    setError(res.error || "Unable to fetch departments and OU hierarchy.");
    setLoading(false);
  }, [demoActive]);

  React.useEffect(() => {
    void loadDepartments();
  }, [loadDepartments]);

  const showLoading =
    viewState === "loading" || (viewState === "ready" && loading);
  const showError =
    viewState === "error" || (viewState === "ready" && !loading && Boolean(error));

  const visibleDepartments =
    data?.items.filter((d) => !selectedOu || d.ou_name === selectedOu) ?? [];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Organizational Structure"
          title="Departments & Organizational Units"
          description="ORIFTECH corporate departments mapped to Active Directory Organizational Units (OUs)."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ViewStateSwitcher value={viewState} onChange={setViewState} />
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadDepartments()}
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
            title="Failed to Load Departments"
            message={
              viewState === "error"
                ? "Simulated error state: Organizational Unit mapping could not be loaded."
                : error || "Unable to load departments."
            }
            onRetry={() => {
              setViewState("ready");
              void loadDepartments();
            }}
          />
        )}

        {!showLoading && !showError && viewState === "empty" && (
          <EmptyState
            title="No Departments Configured"
            description="No department records or Organizational Unit mappings are displayed."
            actionLabel="Restore Populated View"
            onAction={() => setViewState("ready")}
          />
        )}

        {!showLoading && !showError && viewState === "ready" && data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Departments"
                value={data.total_departments}
                subtitle="ORIFTECH canonical units"
                icon={Building2}
              />
              <StatCard
                title="Root OU Container"
                value={data.ou_hierarchy.ou_name}
                subtitle="5 mapped child OUs"
                icon={FolderTree}
              />
              <StatCard
                title="Mapped Users"
                value={data.total_users}
                subtitle={
                  data.demo_mode
                    ? "Local demo user count"
                    : "Pending live AD count sync"
                }
                icon={Users}
                tone="success"
              />
              <StatCard
                title="OU Discovery"
                value={data.ad_ou_discovery_status.replace(/_/g, " ")}
                subtitle={
                  offlineFallback
                    ? "Offline browser fallback"
                    : data.demo_mode
                      ? "FastAPI demo mode"
                      : "Real ldap3 AD probe"
                }
                icon={UserCheck}
              />
            </div>

            <OuHierarchyTree
              root={data.ou_hierarchy}
              selectedOuName={selectedOu}
              architectureNote={data.architecture_note}
              discoveryStatus={data.ad_ou_discovery_status}
              demoMode={data.demo_mode}
              onSelectOu={setSelectedOu}
            />

            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Corporate Departments Registry</CardTitle>
                  <CardDescription>{data.notice}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {selectedOu && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedOu(null)}
                    >
                      Show All ({data.items.length})
                    </Button>
                  )}
                  <Badge variant={offlineFallback ? "warning" : "outline"}>
                    {offlineFallback
                      ? "Offline Browser Demo"
                      : data.demo_mode
                        ? "FastAPI Demo API"
                        : "Production OU Map"}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="px-0 pb-2">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Department Name</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Department Manager</TableHead>
                      <TableHead className="text-right">Users</TableHead>
                      <TableHead>Organizational Unit Mapping</TableHead>
                      <TableHead className="text-right">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleDepartments.map((dept) => {
                      const highlighted = selectedOu === dept.ou_name;
                      return (
                        <TableRow
                          key={dept.id}
                          className={cn(highlighted && "bg-sky-500/10")}
                        >
                          <TableCell className="font-medium text-foreground">
                            {dept.name}
                          </TableCell>
                          <TableCell className="max-w-xs text-xs text-muted-foreground">
                            {dept.description}
                          </TableCell>
                          <TableCell className="text-xs text-foreground">
                            {dept.manager}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold text-foreground">
                            {dept.user_count}
                          </TableCell>
                          <TableCell>
                            <p className="font-mono text-xs text-sky-300">
                              {dept.ou_distinguished_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {dept.data_source}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            <StatusBadge status={dept.status} />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
