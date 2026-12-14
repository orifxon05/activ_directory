"use client";

import * as React from "react";
import { Lock, Server, ShieldAlert } from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { PageHeader } from "@/components/common/page-header";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  ViewStateSwitcher,
  type ViewStateMode,
} from "@/components/common/state-views";
import { SystemStatusPanel } from "@/components/health/system-status-panel";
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
import { getDemoTopologyPreview, isDemoMode } from "@/data/demo-data";

export default function ActiveDirectoryPage() {
  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const demoActive = isDemoMode();
  const topology = getDemoTopologyPreview();

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Directory Integration"
          title="Active Directory"
          description="Authentic LDAPS Domain Controller probe via FastAPI ldap3 and directory topology overview."
          actions={
            <ViewStateSwitcher value={viewState} onChange={setViewState} />
          }
        />

        <DemoModeBanner />

        {viewState === "loading" && <LoadingState cards={3} rows={4} />}

        {viewState === "error" && (
          <ErrorState
            title="Active Directory Diagnostics Unavailable"
            message="Simulated error state: Unable to load Active Directory diagnostics panel."
            onRetry={() => setViewState("ready")}
          />
        )}

        {viewState === "empty" && (
          <EmptyState
            title="No Domain Controllers Configured"
            description="Set AD_SERVER_URL, AD_BASE_DN, AD_BIND_DN, and AD_BIND_PASSWORD in backend environment variables to enable real LDAPS probing."
            actionLabel="Restore Populated Preview"
            onAction={() => setViewState("ready")}
          />
        )}

        {viewState === "ready" && (
          <div className="space-y-6">
            {/* Real Backend Health Probe (Never Simulated) */}
            <SystemStatusPanel />

            <Card className="border-sky-500/25 bg-sky-950/15">
              <CardContent className="flex items-start gap-3 p-5 text-xs leading-relaxed text-muted-foreground">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                <div>
                  <p className="font-medium text-foreground">
                    Real AD DS Connection Policy
                  </p>
                  <p className="mt-1">
                    ORIFTECH AD Manager never simulates Active Directory binds.
                    Live connection status above comes directly from{" "}
                    <code className="font-mono text-sky-300">
                      /api/v1/health
                    </code>{" "}
                    on the FastAPI backend using{" "}
                    <code className="font-mono text-sky-300">ldap3</code> over
                    LDAPS (port 636).
                  </p>
                </div>
              </CardContent>
            </Card>

            {demoActive && topology ? (
              <Card>
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-sky-400" />
                      Illustrative Domain Topology (Demo Preview Only)
                    </CardTitle>
                    <CardDescription>
                      Sample layout showing how real Domain Controllers will
                      appear once connected—not live AD data.
                    </CardDescription>
                  </div>
                  <Badge variant="warning">Not Live AD Data</Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 rounded-lg border border-border/80 bg-background/50 p-4 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-muted-foreground">Sample Forest</p>
                      <p className="mt-1 font-mono font-medium text-foreground">
                        {topology.forestName}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Sample NetBIOS</p>
                      <p className="mt-1 font-mono font-medium text-foreground">
                        {topology.domainNetbios}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Target Level</p>
                      <p className="mt-1 font-medium text-foreground">
                        {topology.functionalLevel}
                      </p>
                    </div>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Sample Hostname</TableHead>
                        <TableHead>Site</TableHead>
                        <TableHead>IP Address</TableHead>
                        <TableHead>FSMO / Catalog Roles</TableHead>
                        <TableHead className="text-right">LDAPS Port</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {topology.controllers.map((dc) => (
                        <TableRow key={dc.hostname}>
                          <TableCell className="font-mono text-xs text-sky-300">
                            {dc.hostname}
                          </TableCell>
                          <TableCell className="text-xs text-foreground">
                            {dc.site}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {dc.ipAddress}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {dc.roles}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-foreground">
                            {dc.ldapsPort}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="flex items-start gap-3 p-6 text-sm text-muted-foreground">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-medium text-foreground">
                      Topology Discovery Not Yet Implemented
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      Configure{" "}
                      <code className="font-mono text-sky-300">
                        AD_SERVER_URL
                      </code>{" "}
                      in backend environment settings to verify live LDAPS
                      reachability. Full DC topology discovery will be added in
                      Phase 2.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
