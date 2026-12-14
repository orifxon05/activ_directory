"use client";

import * as React from "react";
import { KeyRound, Loader2, Plus, Shield, Users } from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import {
  EmptyState,
  ErrorState,
  LoadingState,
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
import { useAuth } from "@/lib/auth-context";
import {
  assignRolePermissions,
  createRole,
  fetchPermissions,
  fetchRoles,
  type AdminRole,
  type Permission,
} from "@/lib/roles-api";

const PERMISSION_GROUPS: Array<{ label: string; codes: string[] }> = [
  { label: "Users Read", codes: ["users:read"] },
  { label: "Users Write", codes: ["users:write"] },
  { label: "Groups Read", codes: ["groups:read"] },
  { label: "Groups Write", codes: ["groups:write"] },
  { label: "Departments", codes: ["departments:read"] },
  { label: "Dashboard", codes: ["dashboard:read"] },
  { label: "Audit Logs", codes: ["audit:read"] },
  { label: "Roles Mgmt", codes: ["roles:read", "roles:write"] },
];

export default function RolesPermissionsPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("roles:write");
  const canRead = hasPermission("roles:read");

  const [roles, setRoles] = React.useState<AdminRole[]>([]);
  const [permissions, setPermissions] = React.useState<Permission[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [newRoleName, setNewRoleName] = React.useState("");
  const [newRoleDesc, setNewRoleDesc] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);
  const [createError, setCreateError] = React.useState<string | null>(null);

  const [savingRoleId, setSavingRoleId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const [rolesResult, permsResult] = await Promise.all([
      fetchRoles(),
      fetchPermissions(),
    ]);
    if (rolesResult.ok && rolesResult.data) {
      setRoles(rolesResult.data);
    } else {
      setLoadError(rolesResult.error ?? "Failed to load roles.");
    }
    if (permsResult.ok && permsResult.data) {
      setPermissions(permsResult.data);
    }
    setIsLoading(false);
  }, []);

  React.useEffect(() => {
    if (canRead) {
      void loadData();
    } else {
      setIsLoading(false);
    }
  }, [canRead, loadData]);

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    setCreateError(null);
    setIsCreating(true);
    const result = await createRole({
      name: newRoleName.trim(),
      description: newRoleDesc.trim(),
    });
    setIsCreating(false);
    if (result.ok && result.data) {
      setRoles((prev) => [...prev, result.data!]);
      setNewRoleName("");
      setNewRoleDesc("");
    } else {
      setCreateError(result.error ?? "Failed to create role.");
    }
  }

  async function handleTogglePermission(
    role: AdminRole,
    permissionCode: string,
    granted: boolean
  ) {
    const next = granted
      ? role.permission_codes.filter((c) => c !== permissionCode)
      : [...role.permission_codes, permissionCode];
    setSavingRoleId(role.id);
    const result = await assignRolePermissions(role.id, next);
    setSavingRoleId(null);
    if (result.ok && result.data) {
      setRoles((prev) =>
        prev.map((r) => (r.id === role.id ? result.data! : r))
      );
    } else {
      setLoadError(result.error ?? "Failed to update permissions.");
    }
  }

  if (!canRead) {
    return (
      <AppShell>
        <div className="space-y-6">
          <PageHeader
            section="Governance & RBAC"
            title="Roles & Permissions"
            description="Role-based access control matrix governing ORIFTECH AD Manager operator privileges."
          />
          <EmptyState
            title="Access Denied"
            description="Your account does not have the 'roles:read' permission required to view this page."
          />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Governance & RBAC"
          title="Roles & Permissions"
          description="Role-based access control matrix governing ORIFTECH AD Manager operator privileges. Permissions are enforced server-side from the database on every request."
        />

        <DemoModeBanner />

        {isLoading && <LoadingState cards={3} rows={4} />}

        {loadError && !isLoading && (
          <ErrorState
            title="Failed to Load RBAC Matrix"
            message={loadError}
            onRetry={() => void loadData()}
          />
        )}

        {!isLoading && !loadError && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                title="Platform Roles"
                value={roles.length}
                subtitle="Least-privilege tiers"
                icon={KeyRound}
              />
              <StatCard
                title="Permissions Defined"
                value={permissions.length}
                subtitle="Granular capability codes"
                icon={Users}
                tone="success"
              />
              <StatCard
                title="Delegation Model"
                value="DB-Enforced"
                subtitle="Zero implicit Domain Admin"
                icon={Shield}
              />
            </div>

            {canWrite && (
              <Card>
                <CardHeader>
                  <CardTitle>Create Role</CardTitle>
                  <CardDescription>
                    Add a new least-privilege operator role. Permissions can be
                    assigned below after creation.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={handleCreateRole}
                    className="flex flex-col gap-3 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1 space-y-1.5">
                      <label htmlFor="role-name" className="text-sm font-medium">
                        Role Name
                      </label>
                      <Input
                        id="role-name"
                        placeholder="e.g. Helpdesk Operator"
                        value={newRoleName}
                        onChange={(e) => setNewRoleName(e.target.value)}
                        required
                        disabled={isCreating}
                      />
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <label htmlFor="role-desc" className="text-sm font-medium">
                        Description
                      </label>
                      <Input
                        id="role-desc"
                        placeholder="Purpose of this role"
                        value={newRoleDesc}
                        onChange={(e) => setNewRoleDesc(e.target.value)}
                        disabled={isCreating}
                      />
                    </div>
                    <Button type="submit" disabled={isCreating || !newRoleName.trim()}>
                      {isCreating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Creating…
                        </>
                      ) : (
                        <>
                          <Plus className="mr-2 h-4 w-4" />
                          Create Role
                        </>
                      )}
                    </Button>
                  </form>
                  {createError && (
                    <p className="mt-3 text-sm text-destructive">{createError}</p>
                  )}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>IAM Operator Permission Matrix</CardTitle>
                  <CardDescription>
                    {canWrite
                      ? "Toggle permissions to update role capabilities. Changes take effect immediately for all operators with this role."
                      : "Read-only view. Your account lacks 'roles:write' permission to modify assignments."}
                  </CardDescription>
                </div>
                <Badge variant="outline">Live RBAC</Badge>
              </CardHeader>
              <CardContent className="px-0 pb-2">
                {roles.length === 0 ? (
                  <EmptyState
                    title="No Roles Defined"
                    description="No administrative roles are configured yet. Create the first role above."
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full caption-bottom text-sm">
                      <thead>
                        <tr className="border-b transition-colors hover:bg-muted/50">
                          <th className="h-10 px-4 text-left align-middle font-medium text-muted-foreground">
                            Role
                          </th>
                          {PERMISSION_GROUPS.map((group) => (
                            <th
                              key={group.label}
                              className="h-10 px-4 text-center align-middle font-medium text-muted-foreground"
                            >
                              {group.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {roles.map((role) => (
                          <tr
                            key={role.id}
                            className="border-b transition-colors hover:bg-muted/50"
                          >
                            <td className="px-4 py-3">
                              <p className="font-medium text-foreground">
                                {role.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {role.description || "—"}
                                {role.is_system ? " • System role" : ""}
                              </p>
                              {savingRoleId === role.id && (
                                <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground">
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                  Saving…
                                </p>
                              )}
                            </td>
                            {PERMISSION_GROUPS.map((group) => {
                              const granted = group.codes.every((c) =>
                                role.permission_codes.includes(c)
                              );
                              return (
                                <td
                                  key={group.label}
                                  className="px-4 py-3 text-center"
                                >
                                  {canWrite ? (
                                    <label className="inline-flex cursor-pointer items-center justify-center">
                                      <input
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-input accent-primary"
                                        checked={granted}
                                        disabled={savingRoleId === role.id}
                                        onChange={(e) => {
                                          const isChecked = e.target.checked;
                                          for (const code of group.codes) {
                                            const has = role.permission_codes.includes(code);
                                            if (isChecked !== has) {
                                              void handleTogglePermission(
                                                role,
                                                code,
                                                has
                                              );
                                            }
                                          }
                                        }}
                                        aria-label={`${group.label} for ${role.name}`}
                                      />
                                    </label>
                                  ) : (
                                    <span
                                      className={
                                        granted
                                          ? "inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-300"
                                          : "inline-flex h-6 w-6 items-center justify-center rounded-full bg-secondary/60 text-xs text-muted-foreground/60"
                                      }
                                    >
                                      {granted ? "✓" : "—"}
                                    </span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {permissions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Available Permission Codes</CardTitle>
                  <CardDescription>
                    Granular capabilities enforced by the backend on every
                    protected endpoint.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {permissions.map((perm) => (
                      <Badge key={perm.id} variant="secondary" className="font-mono">
                        {perm.code}
                      </Badge>
                    ))}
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
