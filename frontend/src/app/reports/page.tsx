"use client";

import * as React from "react";
import { BarChart3, Clock, FileSpreadsheet } from "lucide-react";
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
import { getDemoReports, isDemoMode } from "@/data/demo-data";

export default function ReportsPage() {
  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const demoActive = isDemoMode();
  const reports = getDemoReports();

  const readyCount = reports.filter((r) => r.status === "ready").length;
  const scheduledCount = reports.filter((r) => r.status === "scheduled").length;

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Compliance & Analytics"
          title="Reports"
          description="Identity hygiene, dormant account tracking, and privileged group attestation reports."
          actions={
            <ViewStateSwitcher value={viewState} onChange={setViewState} />
          }
        />

        <DemoModeBanner />

        {viewState === "loading" && <LoadingState cards={3} rows={4} />}

        {viewState === "error" && (
          <ErrorState
            title="Report Catalog Unavailable"
            message="Simulated error state: Unable to retrieve compliance report schedules."
            onRetry={() => setViewState("ready")}
          />
        )}

        {viewState === "empty" && (
          <EmptyState
            title="No Reports Configured"
            description="No scheduled compliance or hygiene reports exist yet."
            actionLabel="Restore Populated Preview"
            onAction={() => setViewState("ready")}
          />
        )}

        {viewState === "ready" && (
          <>
            {!demoActive ? (
              <EmptyState
                title="Reporting Engine Pending"
                description="Demo report templates are disabled in production mode. Implement backend reporting workers to generate live CSV/PDF compliance exports."
              />
            ) : (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <StatCard
                    title="Report Templates"
                    value={reports.length}
                    subtitle="Demo compliance catalog"
                    icon={BarChart3}
                  />
                  <StatCard
                    title="Ready Snapshots"
                    value={readyCount}
                    subtitle="Sample generated runs"
                    icon={FileSpreadsheet}
                    tone="success"
                  />
                  <StatCard
                    title="Scheduled Jobs"
                    value={scheduledCount}
                    subtitle="Upcoming executions"
                    icon={Clock}
                  />
                </div>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle>Compliance &amp; Directory Reports</CardTitle>
                      <CardDescription>
                        Report generation and file export endpoints will be
                        wired in Phase 4
                      </CardDescription>
                    </div>
                    <Badge variant="outline">Demo Sample</Badge>
                  </CardHeader>
                  <CardContent className="px-0 pb-2">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Report Title</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Cadence</TableHead>
                          <TableHead>Format</TableHead>
                          <TableHead>Last Run</TableHead>
                          <TableHead className="text-right">Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reports.map((report) => (
                          <TableRow key={report.id}>
                            <TableCell className="font-medium text-foreground">
                              {report.title}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {report.category}
                            </TableCell>
                            <TableCell className="text-xs text-foreground">
                              {report.cadence}
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">{report.format}</Badge>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {report.lastGenerated}
                            </TableCell>
                            <TableCell className="text-right">
                              <StatusBadge status={report.status} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
