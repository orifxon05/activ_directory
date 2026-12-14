"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Globe,
  Layers,
  PlusCircle,
  RefreshCw,
  Search,
  Shield,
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
import { isDemoMode } from "@/data/demo-data";
import { listFallbackDemoGroups } from "@/lib/demo-groups-fallback";
import type { GroupListResponse, GroupSortField } from "@/lib/group-types";
import { fetchGroups } from "@/lib/groups-api";

export default function GroupsPage() {
  const demoActive = isDemoMode();

  const [viewState, setViewState] = React.useState<ViewStateMode>("ready");
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [classificationFilter, setClassificationFilter] = React.useState("all");
  const [scopeFilter, setScopeFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<GroupSortField>("name");
  const [sortOrder, setSortOrder] = React.useState<"asc" | "desc">("asc");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);

  const [data, setData] = React.useState<GroupListResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [offlineFallback, setOfflineFallback] = React.useState(false);

  const loadGroups = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = {
      search,
      group_type: typeFilter,
      classification: classificationFilter,
      scope: scopeFilter,
      sort_by: sortBy,
      sort_order: sortOrder,
      page,
      page_size: pageSize,
    };

    const res = await fetchGroups(params);
    if (res.ok && res.data) {
      setData(res.data);
      setOfflineFallback(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      setData(listFallbackDemoGroups(params));
      setOfflineFallback(true);
      setLoading(false);
      return;
    }

    setData(null);
    setError(res.error || "Unable to fetch directory groups.");
    setLoading(false);
  }, [
    classificationFilter,
    demoActive,
    page,
    pageSize,
    scopeFilter,
    search,
    sortBy,
    sortOrder,
    typeFilter,
  ]);

  React.useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const handleSort = (field: GroupSortField) => {
    setPage(1);
    if (sortBy === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder("asc");
    }
  };

  const renderSortIcon = (field: GroupSortField) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />;
    }
    return sortOrder === "asc" ? (
      <ArrowUp className="h-3.5 w-3.5 text-sky-400" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-sky-400" />
    );
  };

  const showLoading =
    viewState === "loading" || (viewState === "ready" && loading);
  const showError =
    viewState === "error" || (viewState === "ready" && !loading && Boolean(error));

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Access Entitlements"
          title="Groups"
          description="Security and distribution groups, classification tiers, scopes, and membership management."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <ViewStateSwitcher value={viewState} onChange={setViewState} />
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadGroups()}
                disabled={loading}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              {demoActive && (
                <Button asChild size="sm">
                  <Link href="/groups/new">
                    <PlusCircle className="h-3.5 w-3.5" />
                    Create Group
                  </Link>
                </Button>
              )}
            </div>
          }
        />

        <DemoModeBanner />

        {showLoading && <LoadingState cards={4} rows={5} />}

        {!showLoading && showError && (
          <ErrorState
            title="Failed to Load Groups"
            message={
              viewState === "error"
                ? "Simulated error state: Unable to inspect directory group objects."
                : error || "Unable to reach Groups API."
            }
            onRetry={() => {
              setViewState("ready");
              void loadGroups();
            }}
          />
        )}

        {!showLoading && !showError && viewState === "empty" && (
          <EmptyState
            title="No Security Groups Found"
            description="No directory group entries are loaded yet."
            actionLabel="Restore Populated View"
            onAction={() => setViewState("ready")}
          />
        )}

        {!showLoading && !showError && viewState === "ready" && data && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Groups"
                value={data.summary.total_groups}
                subtitle={
                  offlineFallback
                    ? "Offline demo browser store"
                    : "FastAPI demo directory"
                }
                icon={Shield}
              />
              <StatCard
                title="Security Groups"
                value={data.summary.security_groups}
                subtitle="Access control & ACLs"
                icon={Layers}
                tone="success"
              />
              <StatCard
                title="Distribution Groups"
                value={data.summary.distribution_groups}
                subtitle="Non-security mail routing"
                icon={Globe}
              />
              <StatCard
                title="Privileged Groups"
                value={data.summary.privileged_groups}
                subtitle="Tier-0 / elevated admin"
                icon={ShieldAlert}
                tone="warning"
              />
            </div>

            <Card>
              <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Directory Groups</CardTitle>
                  <CardDescription>{data.notice}</CardDescription>
                </div>
                <Badge variant={offlineFallback ? "warning" : "outline"}>
                  {offlineFallback
                    ? "Offline Browser Demo"
                    : "FastAPI Demo API"}
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="flex flex-col gap-3 lg:flex-row">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Search group name or description..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    aria-label="Filter by group type"
                    value={typeFilter}
                    onChange={(e) => {
                      setTypeFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Types</option>
                    <option value="Security">Security</option>
                    <option value="Distribution">Distribution</option>
                  </Select>
                  <Select
                    aria-label="Filter by security classification"
                    value={classificationFilter}
                    onChange={(e) => {
                      setClassificationFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Classifications</option>
                    <option value="Privileged">Privileged</option>
                    <option value="RBAC Access">RBAC Access</option>
                    <option value="Department Standard">
                      Department Standard
                    </option>
                    <option value="Distribution">Distribution</option>
                  </Select>
                  <Select
                    aria-label="Filter by scope"
                    value={scopeFilter}
                    onChange={(e) => {
                      setScopeFilter(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All Scopes</option>
                    <option value="Global">Global</option>
                    <option value="Universal">Universal</option>
                    <option value="Domain Local">Domain Local</option>
                  </Select>
                </div>

                {data.items.length === 0 ? (
                  <EmptyState
                    title="No groups match your filters"
                    description="Try clearing your search term or resetting the type, classification, and scope filters."
                    actionLabel="Clear Filters"
                    onAction={() => {
                      setSearch("");
                      setTypeFilter("all");
                      setClassificationFilter("all");
                      setScopeFilter("all");
                      setPage(1);
                    }}
                  />
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>
                            <button
                              type="button"
                              onClick={() => handleSort("name")}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                            >
                              Group Name
                              {renderSortIcon("name")}
                            </button>
                          </TableHead>
                          <TableHead>
                            <button
                              type="button"
                              onClick={() => handleSort("group_type")}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                            >
                              Group Type
                              {renderSortIcon("group_type")}
                            </button>
                          </TableHead>
                          <TableHead>
                            <button
                              type="button"
                              onClick={() =>
                                handleSort("security_classification")
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                            >
                              Classification
                              {renderSortIcon("security_classification")}
                            </button>
                          </TableHead>
                          <TableHead>
                            <button
                              type="button"
                              onClick={() => handleSort("scope")}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                            >
                              Scope
                              {renderSortIcon("scope")}
                            </button>
                          </TableHead>
                          <TableHead>Managed By</TableHead>
                          <TableHead className="text-right">
                            <button
                              type="button"
                              onClick={() => handleSort("member_count")}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                            >
                              Members
                              {renderSortIcon("member_count")}
                            </button>
                          </TableHead>
                          <TableHead className="text-right">Details</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.items.map((group) => (
                          <TableRow key={group.id}>
                            <TableCell>
                              <Link
                                href={`/groups/${encodeURIComponent(group.id)}`}
                                className="font-mono text-xs font-semibold text-sky-300 hover:underline"
                              >
                                {group.name}
                              </Link>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {group.description}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  group.group_type === "Security"
                                    ? "default"
                                    : "secondary"
                                }
                              >
                                {group.group_type}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  group.security_classification === "Privileged"
                                    ? "warning"
                                    : "outline"
                                }
                              >
                                {group.security_classification}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-foreground">
                              {group.scope}
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {group.managed_by}
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs font-semibold text-foreground">
                              {group.member_count}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button asChild variant="ghost" size="sm">
                                <Link
                                  href={`/groups/${encodeURIComponent(group.id)}`}
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                  Manage
                                </Link>
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    <div className="flex flex-col gap-3 border-t border-border/70 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                      <span>
                        Showing {data.items.length} of {data.total} groups
                      </span>
                      <div className="flex items-center gap-2">
                        <Select
                          aria-label="Groups per page"
                          value={String(pageSize)}
                          onChange={(e) => {
                            setPageSize(Number(e.target.value));
                            setPage(1);
                          }}
                          className="h-8 text-xs"
                        >
                          <option value="5">5 / page</option>
                          <option value="10">10 / page</option>
                          <option value="25">25 / page</option>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={data.page <= 1}
                          onClick={() => setPage(data.page - 1)}
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Prev
                        </Button>
                        <span className="font-mono text-foreground">
                          {data.page} / {data.total_pages}
                        </span>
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
