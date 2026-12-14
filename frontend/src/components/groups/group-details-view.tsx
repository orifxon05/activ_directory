"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Save,
  Shield,
  UserMinus,
  UserPlus,
  Users,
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
import {
  addFallbackDemoGroupMember,
  getFallbackDemoGroup,
  removeFallbackDemoGroupMember,
  updateFallbackDemoGroupDescription,
} from "@/lib/demo-groups-fallback";
import type { GroupDetailResponse } from "@/lib/group-types";
import {
  addGroupMember,
  fetchGroupDetail,
  removeGroupMember,
  updateGroupDescription,
} from "@/lib/groups-api";

export function GroupDetailsView({ groupId }: { groupId: string }) {
  const demoActive = isDemoMode();

  const [group, setGroup] = React.useState<GroupDetailResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [offlineMode, setOfflineMode] = React.useState(false);

  const [editingDesc, setEditingDesc] = React.useState(false);
  const [draftDesc, setDraftDesc] = React.useState("");
  const [selectedUserId, setSelectedUserId] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [banner, setBanner] = React.useState<string | null>(null);

  const loadGroup = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchGroupDetail(groupId);
    if (res.ok && res.data) {
      setGroup(res.data);
      setDraftDesc(res.data.description);
      setSelectedUserId(res.data.available_users[0]?.id ?? "");
      setOfflineMode(false);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const fb = getFallbackDemoGroup(groupId);
      if (fb) {
        setGroup(fb);
        setDraftDesc(fb.description);
        setSelectedUserId(fb.available_users[0]?.id ?? "");
        setOfflineMode(true);
        setLoading(false);
        return;
      }
    }

    setGroup(null);
    setError(res.error || "Unable to load group details.");
    setLoading(false);
  }, [demoActive, groupId]);

  React.useEffect(() => {
    void loadGroup();
  }, [loadGroup]);

  const handleSaveDescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || !draftDesc.trim()) return;
    setBusy(true);
    setBanner(null);

    if (offlineMode) {
      const res = updateFallbackDemoGroupDescription(group.id, draftDesc);
      if (res) {
        setBanner(res.message);
        setEditingDesc(false);
        await loadGroup();
      }
      setBusy(false);
      return;
    }

    const res = await updateGroupDescription(group.id, {
      description: draftDesc.trim(),
    });
    if (res.ok && res.data) {
      setBanner(res.data.message);
      setEditingDesc(false);
      await loadGroup();
    } else {
      setError(res.error || "Failed to update group description.");
    }
    setBusy(false);
  };

  const handleAddMember = async () => {
    if (!group || !selectedUserId) return;
    setBusy(true);
    setBanner(null);

    if (offlineMode) {
      const res = addFallbackDemoGroupMember(group.id, selectedUserId);
      if (res) {
        setBanner(res.message);
        await loadGroup();
      }
      setBusy(false);
      return;
    }

    const res = await addGroupMember(group.id, selectedUserId);
    if (res.ok && res.data) {
      setBanner(res.data.message);
      await loadGroup();
    } else {
      setError(res.error || "Failed to add user to group.");
    }
    setBusy(false);
  };

  const handleRemoveMember = async (userId: string) => {
    if (!group) return;
    setBusy(true);
    setBanner(null);

    if (offlineMode) {
      const res = removeFallbackDemoGroupMember(group.id, userId);
      if (res) {
        setBanner(res.message);
        await loadGroup();
      }
      setBusy(false);
      return;
    }

    const res = await removeGroupMember(group.id, userId);
    if (res.ok && res.data) {
      setBanner(res.data.message);
      await loadGroup();
    } else {
      setError(res.error || "Failed to remove user from group.");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/groups">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Groups
          </Link>
        </Button>
        {group && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                group.group_type === "Security" ? "default" : "secondary"
              }
            >
              {group.group_type} Group
            </Badge>
            <Badge
              variant={
                group.security_classification === "Privileged"
                  ? "warning"
                  : "outline"
              }
            >
              {group.security_classification}
            </Badge>
            <Badge variant="outline">{group.scope}</Badge>
          </div>
        )}
      </div>

      <DemoModeBanner />

      {banner && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{banner}</span>
        </div>
      )}

      {loading && <LoadingState cards={2} rows={5} />}

      {!loading && error && (
        <ErrorState
          title="Unable to Load Group"
          message={error}
          onRetry={() => void loadGroup()}
        />
      )}

      {!loading && !error && !group && (
        <EmptyState
          title="Group Not Found"
          description="The requested group identifier could not be located."
        />
      )}

      {!loading && !error && group && (
        <div className="space-y-6">
          <PageHeader
            section="Group Details & Classification"
            title={group.name}
            description={group.notice}
          />

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-sky-400" />
                  Group Metadata &amp; Description
                </CardTitle>
                <CardDescription>
                  Managed by <span className="font-mono">{group.managed_by}</span>{" "}
                  • {group.account_source}
                </CardDescription>
              </div>
              {!editingDesc && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setEditingDesc(true)}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Description
                </Button>
              )}
            </CardHeader>

            <CardContent className="space-y-4">
              {editingDesc ? (
                <form
                  onSubmit={(e) => void handleSaveDescription(e)}
                  className="space-y-3"
                >
                  <textarea
                    rows={3}
                    value={draftDesc}
                    onChange={(e) => setDraftDesc(e.target.value)}
                    className="flex w-full rounded-md border border-input bg-background/70 px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingDesc(false);
                        setDraftDesc(group.description);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={busy || !draftDesc.trim()}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {busy ? "Saving..." : "Save Description"}
                    </Button>
                  </div>
                </form>
              ) : (
                <p className="rounded-lg border border-border/70 bg-background/50 p-3.5 text-sm text-foreground">
                  {group.description || "No description provided."}
                </p>
              )}

              <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                  <dt className="text-muted-foreground">Group Type</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {group.group_type}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                  <dt className="text-muted-foreground">
                    Security Classification
                  </dt>
                  <dd className="mt-1 font-medium text-sky-300">
                    {group.security_classification}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                  <dt className="text-muted-foreground">AD Scope</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {group.scope}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3">
                  <dt className="text-muted-foreground">Members</dt>
                  <dd className="mt-1 font-mono text-sm font-semibold text-foreground">
                    {group.member_count}
                  </dd>
                </div>
                <div className="rounded-lg border border-border/70 bg-background/50 p-3 sm:col-span-2 lg:col-span-4">
                  <dt className="text-muted-foreground">
                    Target Distinguished Name (Preview)
                  </dt>
                  <dd className="mt-1 break-all font-mono text-foreground">
                    {group.distinguished_name}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {/* Group Membership Panel */}
          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-sky-400" />
                  Group Membership ({group.members.length})
                </CardTitle>
                <CardDescription>
                  Add or remove users in the local demo store
                </CardDescription>
              </div>

              {group.available_users.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    aria-label="Select user to add to group"
                    value={selectedUserId}
                    onChange={(e) => setSelectedUserId(e.target.value)}
                    className="h-9 text-xs"
                  >
                    {group.available_users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.username})
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    disabled={busy || !selectedUserId}
                    onClick={() => void handleAddMember()}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add User
                  </Button>
                </div>
              )}
            </CardHeader>

            <CardContent className="px-0 pb-2">
              {group.members.length === 0 ? (
                <p className="px-6 py-10 text-center text-xs text-muted-foreground">
                  This group currently has no members. Use the selector above to
                  add a user.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Full Name</TableHead>
                      <TableHead>Username</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {group.members.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell>
                          <Link
                            href={`/users/${encodeURIComponent(member.id)}`}
                            className="font-medium text-foreground hover:text-sky-300"
                          >
                            {member.full_name}
                          </Link>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-sky-300">
                          {member.username}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {member.department}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={member.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busy}
                            onClick={() => void handleRemoveMember(member.id)}
                          >
                            <UserMinus className="h-3.5 w-3.5 text-rose-300" />
                            Remove
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
