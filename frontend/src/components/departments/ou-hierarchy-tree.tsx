"use client";

import { Building2, FolderTree, Info, Network } from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { OrganizationalUnitNode } from "@/lib/departments-api";
import { cn } from "@/lib/utils";

interface OuHierarchyTreeProps {
  root: OrganizationalUnitNode;
  selectedOuName: string | null;
  architectureNote: string;
  discoveryStatus: string;
  demoMode: boolean;
  onSelectOu: (ouName: string | null) => void;
}

export function OuHierarchyTree({
  root,
  selectedOuName,
  architectureNote,
  discoveryStatus,
  demoMode,
  onSelectOu,
}: OuHierarchyTreeProps) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-sky-400" />
            Organizational Unit (OU) Hierarchy
          </CardTitle>
          <CardDescription>
            Click an Organizational Unit node to highlight its mapped corporate
            department below
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={demoMode ? "warning" : "default"}>
            {demoMode ? "Demo OU Structure" : "Real AD OU Mapping"}
          </Badge>
          <StatusBadge
            status={
              discoveryStatus === "verified"
                ? "connected"
                : discoveryStatus === "demo_preview"
                  ? "pending"
                  : discoveryStatus
            }
            label={discoveryStatus.replace(/_/g, " ")}
          />
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Visual Hierarchy Diagram */}
        <div className="rounded-xl border border-border/80 bg-[#060b18]/80 p-5">
          {/* Root OU Node: ORIFTECH */}
          <button
            type="button"
            onClick={() => onSelectOu(null)}
            className={cn(
              "flex w-full flex-col justify-between gap-2 rounded-lg border px-4 py-3 text-left transition-colors sm:flex-row sm:items-center",
              selectedOuName === null
                ? "border-sky-500/50 bg-sky-500/15"
                : "border-border/80 bg-card/60 hover:border-sky-500/35"
            )}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/30">
                <Network className="h-4 w-4" />
              </div>
              <div>
                <p className="font-mono text-sm font-semibold text-foreground">
                  OU={root.ou_name}
                </p>
                <p className="font-mono text-xs text-muted-foreground">
                  {root.distinguished_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">Root Enterprise Container</Badge>
              <Badge variant="default">{root.user_count} users</Badge>
            </div>
          </button>

          {/* Child OU Branches */}
          <div className="relative ml-4 mt-3 border-l-2 border-sky-500/30 pl-5 sm:ml-6 sm:pl-7">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {root.children.map((child) => {
                const isSelected = selectedOuName === child.ou_name;
                return (
                  <button
                    key={child.ou_name}
                    type="button"
                    onClick={() =>
                      onSelectOu(isSelected ? null : child.ou_name)
                    }
                    className={cn(
                      "group relative flex flex-col justify-between rounded-lg border p-3.5 text-left transition-all",
                      isSelected
                        ? "border-sky-400 bg-sky-500/15 shadow-md shadow-sky-950/50"
                        : "border-border/80 bg-card/70 hover:border-sky-500/40 hover:bg-card"
                    )}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-sky-300">
                          <Building2 className="h-3.5 w-3.5" />
                          {child.ou_name}
                        </span>
                        <Badge
                          variant={child.ad_verified ? "success" : "secondary"}
                          className="text-[10px]"
                        >
                          {child.ad_verified ? "AD Verified" : "OU"}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-foreground">
                        {child.department_name}
                      </p>
                      <p className="break-all font-mono text-[10px] leading-relaxed text-muted-foreground">
                        {child.distinguished_name}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                      <span className="text-muted-foreground">Users</span>
                      <span className="font-mono font-semibold text-foreground">
                        {child.user_count}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Architectural Distinction Callout */}
        <div className="flex items-start gap-3 rounded-lg border border-sky-500/25 bg-sky-950/20 p-3.5 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <span className="font-semibold text-foreground">
              Organizational Unit vs. Security Group:
            </span>{" "}
            {architectureNote}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
