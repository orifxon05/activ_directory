"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Lock,
  RefreshCw,
  Search,
  UserCheck,
  UserMinus,
  UserPlus,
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
import { AppShell } from "@/components/layout/app-shell";
import { UserTable } from "@/components/users/user-table";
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
import { isDemoMode } from "@/data/demo-data";
import {
  listFallbackDemoUsers,
  setFallbackDemoUserStatus,
} from "@/lib/demo-users-fallback";
import type {
  SortOrder,
  UserListResponse,
  UserSortField,
  UserSummary,
} from "@/lib/user-types";
import { fetchUsers, setUserAccountStatus } from "@/lib/users-api";

export default function UsersPage() {
  const demoActive = isDemoMode();

  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [search, setSearch] = React.useState("");
  const [departmentFilter, setDepartmentFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<UserSortField>("full_name");
  const [sortOrder, setSortOrder] = React.useState<SortOrder>("asc");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(5);

  const [data, setData] = React.useState<UserListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [usingOfflineFallback, setUsingOfflineFallback] = React.useState(false);
  const [mutatingUserId, setMutatingUserId] = React.useState<string | null>(
    null
  );
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  const loadDirectory = React.useCallback(async () => {
    setLoading(true);
    setError(null);

    const params = {
      search,
      department: departmentFilter,
      status: statusFilter,
      sort_by: sortBy,
      sort_order: sortOrder,
      page,
      page_size: pageSize,
    };

    const res = await fetchUsers(params);
    if (res.ok && res.data) {
      setData(res.data);
      setUsingOfflineFallback(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      setData(listFallbackDemoUsers(params));
      setUsingOfflineFallback(true);
      setLoading(false);
      return;
    }

    setData(null);
    setError(res.error || "Unable to fetch users from backend API.");
    setLoading(false);
  }, [
    demoActive,
    departmentFilter,
    page,
    pageSize,
    search,
    sortBy,
    sortOrder,
    statusFilter,
  ]);

  React.useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const handleSortChange = (field: UserSortField) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const handleToggleAccountStatus = async (user: UserSummary) => {
    setMutatingUserId(user.id);
    setActionMessage(null);
    const action = user.status === "active" ? "disable" : "enable";

    if (usingOfflineFallback) {
      const result = setFallbackDemoUserStatus(
        user.id,
        action === "enable" ? "active" : "disabled"
      );
      if (result) {
        setActionMessage(result.message);
        await loadDirectory();
      }
      setMutatingUserId(null);
      return;
    }

    const res = await setUserAccountStatus(user.id, action);
    if (res.ok && res.data) {
      setActionMessage(res.data.message);
      await loadDirectory();
    } else {
      setError(res.error || "Failed to update user account status.");
    }
    setMutatingUserId(null);
  };

  const clearFilters = () => {
    setSearch("");
    setDepartmentFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  const showLoading = viewState === "loading" || (viewState === "ready" && loading);
  const showError = viewState === "error" || (viewState === "ready" && !loading && Boolean(error));

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="User Management"
          title="Users"
          description="Search, filter, sort, create, update, and manage corporate user accounts."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ViewStateSwitcher value={viewState} onChange={setViewState} />
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadDirectory()}
                disabled={loading}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              {demoActive && (
                <Button asChild size="sm">
                  <Link href="/users/new">
                    <UserPlus className="h-3.5 w-3.5" />
                    Create User
                  </Link>
                </Button>
              )}
            </div>
          }
        />

        <DemoModeBanner />

        {actionMessage && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{actionMessage}</span>
          </div>
        )}

        {showLoading && <LoadingState cards={4} rows={5} />}

        {!showLoading && showError && (
          <ErrorState
            title="Unable to Load User Directory"
            message={
              viewState === "error"
                ? "Simulated error state: User Management API is unavailable."
                : error || "Unable to reach the User Management API."
            }
            onRetry={() => {
              setViewState("ready");
              void loadDirectory();
            }}
          />
        )}

        {!showLoading && !showError && viewState === "empty" && (
          <EmptyState
            title="No Users Loaded"
            description="No user records are displayed in this view. Restore populated mode or connect Active Directory."
            actionLabel="Restore Populated View"
            onAction={() => setViewState("ready")}
          />
        )}

        {!showLoading && !showError && viewState === "ready" && data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Users"
                value={data.summary.total_users}
                subtitle={
                  usingOfflineFallback
                    ? "Offline demo browser store"
                    : "FastAPI demo directory"
                }
                icon={Users}
              />
              <StatCard
                title="Active Users"
                value={data.summary.active_users}
                subtitle="Enabled accounts"
                icon={UserCheck}
                tone="success"
              />
              <StatCard
                title="Disabled Users"
                value={data.summary.disabled_users}
                subtitle="Suspended or offboarded"
                icon={UserMinus}
                tone="warning"
              />
              <StatCard
                title="Locked Accounts"
                value={data.summary.locked_users}
                subtitle="Policy threshold lockouts"
                icon={Lock}
                tone="danger"
              />
            </div>

            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Corporate User Directory</CardTitle>
                  <CardDescription>{data.notice}</CardDescription>
                </div>
                <Badge variant={usingOfflineFallback ? "warning" : "outline"}>
                  {usingOfflineFallback
                    ? "Offline Browser Demo"
                    : "FastAPI Demo API"}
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
                      placeholder="Search by username or full name..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    aria-label="Filter by department"
                    value={departmentFilter}
                    onChange={(e) => {
                      setDepartmentFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Departments</option>
                    {data.departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </Select>
                  <Select
                    aria-label="Filter by account status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="disabled">Disabled</option>
                    <option value="locked">Locked</option>
                  </Select>
                </div>

                {data.items.length === 0 ? (
                  <EmptyState
                    title="No users match your filters"
                    description="Try clearing the search query or resetting department and status filters."
                    actionLabel="Clear Filters"
                    onAction={clearFilters}
                  />
                ) : (
                  <UserTable
                    users={data.items}
                    total={data.total}
                    page={data.page}
                    pageSize={data.page_size}
                    totalPages={data.total_pages}
                    sortBy={sortBy}
                    sortOrder={sortOrder}
                    mutatingUserId={mutatingUserId}
                    onSortChange={handleSortChange}
                    onPageChange={setPage}
                    onPageSizeChange={(nextSize) => {
                      setPageSize(nextSize);
                      setPage(1);
                    }}
                    onToggleStatus={(user) =>
                      void handleToggleAccountStatus(user)
                    }
                  />
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
