"use client";

import * as React from "react";
import {
  AlertTriangle,
  FileWarning,
  KeyRound,
  Lock,
  RefreshCw,
  Save,
  ShieldCheck,
  Timer,
  Users,
} from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuth } from "@/lib/auth-context";
import {
  fetchInactiveAccounts,
  fetchPrivilegedAccounts,
  fetchSecurityPolicy,
  updateSecurityPolicy,
  type InactiveAccountsResponse,
  type PrivilegedAccountsResponse,
  type SecurityPolicy,
} from "@/lib/policies-api";

const NUMERIC_FIELDS = [
  { key: "min_password_length", label: "Minimum password length", min: 8, max: 64 },
  { key: "lockout_threshold", label: "Lockout threshold (attempts)", min: 1, max: 50 },
  { key: "lockout_duration_minutes", label: "Lockout duration (minutes)", min: 1, max: 10080 },
  { key: "max_password_age_days", label: "Max password age (days)", min: 1, max: 730 },
  { key: "min_password_age_days", label: "Min password age (days)", min: 0, max: 90 },
  { key: "inactive_account_days", label: "Inactive account threshold (days)", min: 1, max: 730 },
  { key: "privileged_review_interval_days", label: "Privileged review interval (days)", min: 1, max: 365 },
] as const;

const BOOLEAN_FIELDS = [
  { key: "complexity_enabled", label: "Password complexity enabled" },
  { key: "require_uppercase", label: "Require uppercase letters" },
  { key: "require_lowercase", label: "Require lowercase letters" },
  { key: "require_digit", label: "Require digits" },
  { key: "require_symbol", label: "Require symbols" },
  { key: "privileged_monitoring_enabled", label: "Privileged account monitoring" },
] as const;

type NumericKey = (typeof NUMERIC_FIELDS)[number]["key"];
type BooleanKey = (typeof BOOLEAN_FIELDS)[number]["key"];

function formatValue(value: number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "Not reported";
  if (typeof value === "boolean") return value ? "Enabled" : "Disabled";
  return String(value);
}

export default function SecurityPoliciesPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission("policies:write");

  const [policy, setPolicy] = React.useState<SecurityPolicy | null>(null);
  const [inactive, setInactive] =
    React.useState<InactiveAccountsResponse | null>(null);
  const [privileged, setPrivileged] =
    React.useState<PrivilegedAccountsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [numbers, setNumbers] = React.useState<Record<NumericKey, number>>(
    {} as Record<NumericKey, number>
  );
  const [flags, setFlags] = React.useState<Record<BooleanKey, boolean>>(
    {} as Record<BooleanKey, boolean>
  );
  const [reason, setReason] = React.useState("");
  const [confirmed, setConfirmed] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = React.useState<string | null>(null);

  const applyPolicyToForm = React.useCallback((data: SecurityPolicy) => {
    const nextNumbers = {} as Record<NumericKey, number>;
    for (const field of NUMERIC_FIELDS) {
      nextNumbers[field.key] = data[field.key];
    }
    const nextFlags = {} as Record<BooleanKey, boolean>;
    for (const field of BOOLEAN_FIELDS) {
      nextFlags[field.key] = data[field.key];
    }
    setNumbers(nextNumbers);
    setFlags(nextFlags);
  }, []);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const [policyRes, inactiveRes, privilegedRes] = await Promise.all([
      fetchSecurityPolicy(),
      fetchInactiveAccounts(),
      fetchPrivilegedAccounts(),
    ]);
    if (!policyRes.ok || !policyRes.data) {
      setError(policyRes.error || "Unable to load security policy.");
      setLoading(false);
      return;
    }
    setPolicy(policyRes.data);
    applyPolicyToForm(policyRes.data);
    setInactive(inactiveRes.ok ? inactiveRes.data : null);
    setPrivileged(privilegedRes.ok ? privilegedRes.data : null);
    setLoading(false);
  }, [applyPolicyToForm]);

  React.useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const isDomainSource = policy?.source === "domain";
  const editable = Boolean(policy?.modifiable && canWrite && !isDomainSource);

  async function handleSave() {
    if (!policy) return;
    setSaveError(null);
    setSaveSuccess(null);
    if (!confirmed) {
      setSaveError("Please tick the confirmation box before saving.");
      return;
    }
    if (reason.trim().length < 3) {
      setSaveError("A change reason (at least 3 characters) is required and is written to the audit log.");
      return;
    }
    const payload = {
      confirm: true as const,
      reason: reason.trim(),
      ...numbers,
      ...flags,
    };
    setSaving(true);
    const res = await updateSecurityPolicy(payload);
    setSaving(false);
    if (!res.ok || !res.data) {
      setSaveError(res.error || "Failed to update security policy.");
      return;
    }
    setPolicy(res.data);
    applyPolicyToForm(res.data);
    setReason("");
    setConfirmed(false);
    setSaveSuccess("Security policy baseline updated and recorded in the audit log.");
  }

  const domainPolicyRows: Array<[string, string]> = policy
    ? [
        ["Minimum password length", formatValue(policy.domain_policy.min_password_length)],
        ["Complexity required", formatValue(policy.domain_policy.complexity_required)],
        ["Lockout threshold", formatValue(policy.domain_policy.lockout_threshold)],
        ["Lockout duration (minutes)", formatValue(policy.domain_policy.lockout_duration_minutes)],
        ["Lockout observation (minutes)", formatValue(policy.domain_policy.lockout_observation_minutes)],
        ["Max password age (days)", formatValue(policy.domain_policy.max_password_age_days)],
        ["Min password age (days)", formatValue(policy.domain_policy.min_password_age_days)],
        ["Password history length", formatValue(policy.domain_policy.password_history_length)],
      ]
    : [];

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Compliance & Baselines"
          title="Security Policies"
          description="Domain password/lockout policy and the local application baseline, with privileged and inactive account reporting."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw
                className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          }
        />

        {loading && <LoadingState cards={3} rows={5} />}

        {!loading && error && (
          <ErrorState
            title="Failed to Load Security Policies"
            message={error}
            onRetry={() => void loadAll()}
          />
        )}

        {!loading && !error && policy && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                title="Policy Source"
                value={isDomainSource ? "Active Directory" : "Application Baseline"}
                subtitle={
                  isDomainSource
                    ? "Read live from the domain (read-only here)"
                    : "Stored locally; authoritative while AD is disabled"
                }
                icon={ShieldCheck}
              />
              <StatCard
                title="Inactive Accounts"
                value={inactive ? inactive.total : "—"}
                subtitle={
                  inactive
                    ? `No logon for ${inactive.threshold_days}+ days`
                    : "Report unavailable"
                }
                icon={Timer}
                tone="warning"
              />
              <StatCard
                title="Privileged Accounts"
                value={privileged ? privileged.total : "—"}
                subtitle={
                  privileged
                    ? `Review every ${privileged.review_interval_days} days`
                    : "Report unavailable"
                }
                icon={Users}
                tone="success"
              />
            </div>

            {isDomainSource && (
              <Card className="border-amber-500/40">
                <CardContent className="flex items-start gap-3 pt-6">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div className="space-y-1">
                    <p className="font-medium text-foreground">
                      Domain policy is read-only in this application
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {policy.notice} Domain status:{" "}
                      <span className="font-mono">{policy.domain_policy.status}</span>
                      {policy.domain_policy.detail
                        ? ` — ${policy.domain_policy.detail}`
                        : ""}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {isDomainSource && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-sky-400" />
                    Windows Domain Password Policy
                  </CardTitle>
                  <CardDescription>
                    Read live from Active Directory. Change it via Group Policy
                    Management or ADSI — local edits here never modify the domain.
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-2">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Setting</TableHead>
                        <TableHead>Domain Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {domainPolicyRows.map(([label, value]) => (
                        <TableRow key={label}>
                          <TableCell className="text-foreground">{label}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {value}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-sky-400" />
                    {isDomainSource
                      ? "Local Application Baseline (reference only)"
                      : "Application Security Baseline"}
                  </CardTitle>
                  <CardDescription>{policy.notice}</CardDescription>
                </div>
                <Badge variant="outline">
                  {policy.updated_by
                    ? `Updated by ${policy.updated_by}`
                    : "Never updated"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-5">
                {editable ? (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {NUMERIC_FIELDS.map((field) => (
                        <label key={field.key} className="space-y-1.5 text-sm">
                          <span className="text-muted-foreground">{field.label}</span>
                          <Input
                            type="number"
                            min={field.min}
                            max={field.max}
                            value={numbers[field.key] ?? ""}
                            onChange={(e) =>
                              setNumbers((prev) => ({
                                ...prev,
                                [field.key]: Number(e.target.value),
                              }))
                            }
                          />
                        </label>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {BOOLEAN_FIELDS.map((field) => (
                        <label
                          key={field.key}
                          className="flex items-center gap-2 text-sm text-foreground"
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-sky-500"
                            checked={Boolean(flags[field.key])}
                            onChange={(e) =>
                              setFlags((prev) => ({
                                ...prev,
                                [field.key]: e.target.checked,
                              }))
                            }
                          />
                          {field.label}
                        </label>
                      ))}
                    </div>
                    <div className="space-y-3 border-t border-border/70 pt-4">
                      <label className="space-y-1.5 text-sm">
                        <span className="text-muted-foreground">
                          Reason for change (stored in audit log)
                        </span>
                        <Input
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                          placeholder="e.g. Align with corporate baseline v2"
                          maxLength={500}
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm text-foreground">
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-sky-500"
                          checked={confirmed}
                          onChange={(e) => setConfirmed(e.target.checked)}
                        />
                        I confirm this policy change and understand it is audited.
                      </label>
                      {saveError && (
                        <p className="text-sm text-destructive">{saveError}</p>
                      )}
                      {saveSuccess && (
                        <p className="text-sm text-emerald-400">{saveSuccess}</p>
                      )}
                      <Button onClick={() => void handleSave()} disabled={saving}>
                        <Save className="mr-1.5 h-3.5 w-3.5" />
                        {saving ? "Saving..." : "Save Policy"}
                      </Button>
                    </div>
                  </>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Setting</TableHead>
                        <TableHead>Value</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {NUMERIC_FIELDS.map((field) => (
                        <TableRow key={field.key}>
                          <TableCell className="text-foreground">{field.label}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {formatValue(policy[field.key])}
                          </TableCell>
                        </TableRow>
                      ))}
                      {BOOLEAN_FIELDS.map((field) => (
                        <TableRow key={field.key}>
                          <TableCell className="text-foreground">{field.label}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {formatValue(policy[field.key])}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {!editable && !isDomainSource && !canWrite && (
                  <p className="text-xs text-muted-foreground">
                    You need the <span className="font-mono">policies:write</span>{" "}
                    permission to modify the local baseline.
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="grid gap-6 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Timer className="h-4 w-4 text-amber-400" />
                    Inactive Accounts
                  </CardTitle>
                  <CardDescription>
                    {inactive?.notice ?? "Inactive account report unavailable."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-2">
                  {!inactive || inactive.items.length === 0 ? (
                    <EmptyState
                      title="No Inactive Accounts"
                      description="No accounts exceed the inactivity threshold."
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Account</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Days Inactive</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {inactive.items.map((item) => (
                          <TableRow key={item.username}>
                            <TableCell>
                              <p className="font-medium text-foreground">
                                {item.display_name}
                              </p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {item.username}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">{item.status}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono text-xs text-muted-foreground">
                              {item.days_inactive ?? "—"}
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
                    <FileWarning className="h-4 w-4 text-sky-400" />
                    Privileged Accounts
                  </CardTitle>
                  <CardDescription>
                    {privileged?.notice ?? "Privileged account report unavailable."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="px-0 pb-2">
                  {!privileged || privileged.items.length === 0 ? (
                    <EmptyState
                      title="No Privileged Memberships"
                      description="No accounts were found in monitored privileged groups."
                    />
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Account</TableHead>
                          <TableHead>Privileged Group</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {privileged.items.map((item) => (
                          <TableRow key={`${item.account}-${item.privileged_group}`}>
                            <TableCell>
                              <p className="font-medium text-foreground">
                                {item.display_name ?? item.account}
                              </p>
                              <p className="font-mono text-xs text-muted-foreground">
                                {item.account}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary">
                                {item.privileged_group}
                              </Badge>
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
    </AppShell>
  );
}
