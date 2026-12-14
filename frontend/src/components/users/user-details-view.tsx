"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Power,
  PowerOff,
  Shield,
  User as UserIcon,
} from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { PageHeader } from "@/components/common/page-header";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/common/state-views";
import { StatusBadge } from "@/components/common/status-badge";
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
  getFallbackDemoUser,
  setFallbackDemoUserStatus,
} from "@/lib/demo-users-fallback";
import type { UserDetailResponse } from "@/lib/user-types";
import { fetchUserDetail, setUserAccountStatus } from "@/lib/users-api";

export function UserDetailsView({ userId }: { userId: string }) {
  const [user, setUser] = React.useState<UserDetailResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [usingOfflineFallback, setUsingOfflineFallback] = React.useState(false);
  const [mutating, setMutating] = React.useState(false);
  const [actionBanner, setActionBanner] = React.useState<string | null>(null);

  const demoActive = isDemoMode();

  const loadDetail = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchUserDetail(userId);
    if (res.ok && res.data) {
      setUser(res.data);
      setUsingOfflineFallback(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const fallback = getFallbackDemoUser(userId);
      if (fallback) {
        setUser(fallback);
        setUsingOfflineFallback(true);
        setLoading(false);
        return;
      }
    }

    setUser(null);
    setError(res.error || "Unable to load user details.");
    setLoading(false);
  }, [demoActive, userId]);

  React.useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleToggleAccountStatus = async () => {
    if (!user) return;
    setMutating(true);
    setActionBanner(null);
    const action = user.status === "active" ? "disable" : "enable";

    if (usingOfflineFallback) {
      const updated = setFallbackDemoUserStatus(
        user.id,
        action === "enable" ? "active" : "disabled"
      );
      if (updated) {
        const refreshed = getFallbackDemoUser(user.id);
        if (refreshed) setUser({ ...refreshed });
        setActionBanner(updated.message);
      }
      setMutating(false);
      return;
    }

    const res = await setUserAccountStatus(user.id, action);
    if (res.ok && res.data) {
      setActionBanner(res.data.message);
      await loadDetail();
    } else {
      setError(res.error || "Failed to update account status.");
    }
    setMutating(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/users">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Users
          </Link>
        </Button>

        {user && (
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="secondary" size="sm">
              <Link href={`/users/${encodeURIComponent(user.id)}/edit`}>
                <Pencil className="h-3.5 w-3.5" />
                Edit User
              </Link>
            </Button>
            <Button
              variant={user.status === "active" ? "outline" : "default"}
              size="sm"
              disabled={mutating}
              onClick={() => void handleToggleAccountStatus()}
            >
              {user.status === "active" ? (
                <>
                  <PowerOff className="h-3.5 w-3.5 text-amber-300" />
                  {mutating ? "Updating..." : "Disable Account"}
                </>
              ) : (
                <>
                  <Power className="h-3.5 w-3.5" />
                  {mutating ? "Updating..." : "Enable Account"}
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      <DemoModeBanner />

      {actionBanner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{actionBanner}</span>
        </div>
      )}

      {loading && <LoadingState cards={3} rows={5} />}

      {!loading && error && (
        <ErrorState
          title="Unable to Load User Profile"
          message={error}
          onRetry={() => void loadDetail()}
        />
      )}

      {!loading && !error && !user && (
        <EmptyState
          title="User Record Not Found"
          description="The requested user identifier could not be located."
        />
      )}

      {!loading && !error && user && (
        <div className="space-y-6">
          <PageHeader
            section="User Identity Details"
            title={user.full_name}
            description={`${user.job_title} • ${user.department}`}
            actions={
              <div className="flex items-center gap-2">
                <StatusBadge status={user.status} />
                <Badge variant="outline">{user.account_source}</Badge>
              </div>
            }
          />

          {/* Identity Attributes Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserIcon className="h-4 w-4 text-sky-400" />
                Account Attributes &amp; Synchronization State
              </CardTitle>
              <CardDescription>{user.notice}</CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">Username</dt>
                  <dd className="mt-1 font-mono text-sm font-medium text-sky-300">
                    {user.username}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">Corporate Email</dt>
                  <dd className="mt-1 font-mono text-foreground">
                    {user.email}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">Department</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {user.department}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">Job Title</dt>
                  <dd className="mt-1 text-foreground">{user.job_title}</dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">Account Source</dt>
                  <dd className="mt-1 text-foreground">
                    {user.account_source}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">
                    Last Synchronization
                  </dt>
                  <dd className="mt-1 font-mono text-foreground">
                    {user.last_synced_at ?? user.sync_status_label}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5 sm:col-span-2">
                  <dt className="text-muted-foreground">
                    Target Distinguished Name (Preview)
                  </dt>
                  <dd className="mt-1 break-all font-mono text-foreground">
                    {user.distinguished_name || "Unassigned"}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3.5">
                  <dt className="text-muted-foreground">MFA &amp; Last Logon</dt>
                  <dd className="mt-1 text-foreground">
                    {user.mfa_enrolled ? "MFA Enrolled" : "MFA Unenrolled"} •{" "}
                    <span className="font-mono text-muted-foreground">
                      {user.last_logon || "Never"}
                    </span>
                  </dd>
                </div>
                {user.description && (
                  <div className="rounded-lg border border-border/70 bg-background/50 p-3.5 sm:col-span-2 lg:col-span-3">
                    <dt className="text-muted-foreground">Description</dt>
                    <dd className="mt-1 text-foreground">{user.description}</dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {/* Group Memberships & Activity History */}
          <div className="grid gap-6 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-sky-400" />
                  Group Memberships
                </CardTitle>
                <CardDescription>
                  Security and distribution groups associated with this demo
                  profile
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                {user.groups.length === 0 ? (
                  <p className="px-6 py-8 text-center text-xs text-muted-foreground">
                    No group memberships assigned to this user record.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Group Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Scope</TableHead>
                        <TableHead className="text-right">Assigned</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {user.groups.map((grp) => (
                        <TableRow key={grp.id}>
                          <TableCell className="font-mono text-xs font-medium text-sky-300">
                            {grp.name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">{grp.group_type}</Badge>
                          </TableCell>
                          <TableCell className="text-xs text-foreground">
                            {grp.scope}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {grp.assigned_at}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-sky-400" />
                  User Activity History
                </CardTitle>
                <CardDescription>
                  Chronological lifecycle and authentication events
                </CardDescription>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                {user.activity_history.length === 0 ? (
                  <p className="px-6 py-8 text-center text-xs text-muted-foreground">
                    No recorded activity events for this user yet.
                  </p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Event</TableHead>
                        <TableHead>Actor &amp; IP</TableHead>
                        <TableHead>Result</TableHead>
                        <TableHead className="text-right">Timestamp</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {user.activity_history.map((ev) => (
                        <TableRow key={ev.id}>
                          <TableCell>
                            <p className="font-mono text-xs font-semibold text-foreground">
                              {ev.action}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {ev.detail}
                            </p>
                          </TableCell>
                          <TableCell>
                            <p className="font-mono text-xs text-foreground">
                              {ev.actor}
                            </p>
                            <p className="font-mono text-[11px] text-muted-foreground">
                              {ev.source_ip}
                            </p>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={ev.result} />
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs text-muted-foreground">
                            {ev.timestamp}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
