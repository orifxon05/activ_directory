"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, PlusCircle, Shield } from "lucide-react";
import { DemoModeBanner } from "@/components/common/demo-mode-banner";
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
import { createFallbackDemoGroup } from "@/lib/demo-groups-fallback";
import type {
  GroupScope,
  GroupType,
  SecurityClassification,
} from "@/lib/group-types";
import { createGroup } from "@/lib/groups-api";

const GROUP_NAME_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,63}$/;

export function GroupForm() {
  const router = useRouter();
  const demoActive = isDemoMode();

  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [groupType, setGroupType] = React.useState<GroupType>("Security");
  const [scope, setScope] = React.useState<GroupScope>("Global");
  const [classification, setClassification] =
    React.useState<SecurityClassification>("Department Standard");
  const [managedBy, setManagedBy] = React.useState("s.alimov");

  const [nameError, setNameError] = React.useState<string | null>(null);
  const [descError, setDescError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const handleGroupTypeChange = (nextType: GroupType) => {
    setGroupType(nextType);
    if (nextType === "Distribution") {
      setClassification("Distribution");
    } else if (classification === "Distribution") {
      setClassification("Department Standard");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setNameError(null);
    setDescError(null);
    setSubmitError(null);

    const trimmedName = name.trim();
    if (!GROUP_NAME_REGEX.test(trimmedName)) {
      setNameError(
        "Group name must be 3-64 characters, start with a letter or digit, and use only letters, digits, '.', '_', or '-'."
      );
      setSubmitError("Please fix the validation errors below.");
      return;
    }

    if (!description.trim()) {
      setDescError("Group description is required.");
      setSubmitError("Please fix the validation errors below.");
      return;
    }

    setSubmitting(true);
    const payload = {
      name: trimmedName,
      description: description.trim(),
      group_type: groupType,
      scope,
      security_classification:
        groupType === "Distribution" ? "Distribution" : classification,
      managed_by: managedBy.trim() || "s.alimov",
    };

    const res = await createGroup(payload);
    if (res.ok && res.data) {
      setSubmitting(false);
      router.push(`/groups/${encodeURIComponent(res.data.group.id)}`);
      return;
    }

    if (res.statusCode === 409) {
      setSubmitting(false);
      setNameError(res.error || "Group name already exists.");
      setSubmitError(res.error || "Duplicate group name.");
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const fb = createFallbackDemoGroup(payload);
      setSubmitting(false);
      if (!fb.ok) {
        setNameError(fb.error);
        setSubmitError(fb.error);
        return;
      }
      router.push(`/groups/${encodeURIComponent(fb.data.group.id)}`);
      return;
    }

    setSubmitting(false);
    setSubmitError(res.error || "Failed to create group.");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/groups">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Groups
          </Link>
        </Button>
        <Badge variant="warning">
          Demo Store Only — Not Created in Active Directory
        </Badge>
      </div>

      <DemoModeBanner />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-sky-400" />
            Create Security or Distribution Group
          </CardTitle>
          <CardDescription>
            Groups govern access entitlements or mail distribution. Do not use
            groups as substitutes for Organizational Units (OUs).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
            {submitError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="group_name"
                  className="text-xs font-medium text-foreground"
                >
                  Group Name (CN) <span className="text-rose-400">*</span>
                </label>
                <Input
                  id="group_name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameError(null);
                  }}
                  placeholder="e.g. SG-Finance-Approvers"
                  className="font-mono"
                />
                {nameError && (
                  <p className="text-xs text-rose-400">{nameError}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="managed_by"
                  className="text-xs font-medium text-foreground"
                >
                  Managed By (Owner)
                </label>
                <Input
                  id="managed_by"
                  value={managedBy}
                  onChange={(e) => setManagedBy(e.target.value)}
                  placeholder="e.g. s.alimov"
                  className="font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="group_type"
                  className="text-xs font-medium text-foreground"
                >
                  Group Type
                </label>
                <Select
                  id="group_type"
                  value={groupType}
                  onChange={(e) =>
                    handleGroupTypeChange(e.target.value as GroupType)
                  }
                  className="w-full"
                >
                  <option value="Security">Security Group</option>
                  <option value="Distribution">Distribution Group</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="group_scope"
                  className="text-xs font-medium text-foreground"
                >
                  Active Directory Scope
                </label>
                <Select
                  id="group_scope"
                  value={scope}
                  onChange={(e) => setScope(e.target.value as GroupScope)}
                  className="w-full"
                >
                  <option value="Global">Global</option>
                  <option value="Universal">Universal</option>
                  <option value="Domain Local">Domain Local</option>
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="security_classification"
                  className="text-xs font-medium text-foreground"
                >
                  Security Group Classification
                </label>
                <Select
                  id="security_classification"
                  value={classification}
                  disabled={groupType === "Distribution"}
                  onChange={(e) =>
                    setClassification(e.target.value as SecurityClassification)
                  }
                  className="w-full"
                >
                  <option value="Privileged">
                    Privileged (Tier-0 / Admin Elevation)
                  </option>
                  <option value="RBAC Access">
                    RBAC Access (Application / VPN Entitlement)
                  </option>
                  <option value="Department Standard">
                    Department Standard (Baseline Role Access)
                  </option>
                  <option value="Distribution">
                    Distribution (Non-Security Mail List)
                  </option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="group_description"
                className="text-xs font-medium text-foreground"
              >
                Description <span className="text-rose-400">*</span>
              </label>
              <textarea
                id="group_description"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setDescError(null);
                }}
                placeholder="Purpose, resource scope, and approval requirements..."
                className="flex w-full rounded-md border border-input bg-background/70 px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {descError && (
                <p className="text-xs text-rose-400">{descError}</p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-border/70 pt-4">
              <Button asChild variant="outline">
                <Link href="/groups">Cancel</Link>
              </Button>
              <Button type="submit" disabled={submitting}>
                <PlusCircle className="h-4 w-4" />
                {submitting ? "Creating..." : "Create Group (Demo Store)"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
