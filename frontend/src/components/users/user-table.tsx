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
  Pencil,
  Power,
  PowerOff,
} from "lucide-react";
import { StatusBadge } from "@/components/common/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type {
  SortOrder,
  UserSortField,
  UserSummary,
} from "@/lib/user-types";

interface UserTableProps {
  users: UserSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  sortBy: UserSortField;
  sortOrder: SortOrder;
  mutatingUserId: string | null;
  onSortChange: (field: UserSortField) => void;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: number) => void;
  onToggleStatus: (user: UserSummary) => void;
}

const SORTABLE_COLUMNS: { key: UserSortField; label: string }[] = [
  { key: "full_name", label: "Full Name" },
  { key: "username", label: "Username" },
  { key: "email", label: "Email" },
  { key: "department", label: "Department" },
  { key: "job_title", label: "Job Title" },
  { key: "status", label: "Account Status" },
  { key: "account_source", label: "Account Source" },
  { key: "last_synced_at", label: "Last Sync" },
];

export function UserTable({
  users,
  total,
  page,
  pageSize,
  totalPages,
  sortBy,
  sortOrder,
  mutatingUserId,
  onSortChange,
  onPageChange,
  onPageSizeChange,
  onToggleStatus,
}: UserTableProps) {
  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div className="space-y-4">
      <Table>
        <TableHeader>
          <TableRow>
            {SORTABLE_COLUMNS.map((col) => {
              const isSorted = sortBy === col.key;
              return (
                <TableHead key={col.key}>
                  <button
                    type="button"
                    onClick={() => onSortChange(col.key)}
                    className="inline-flex items-center gap-1.5 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <span>{col.label}</span>
                    {isSorted ? (
                      sortOrder === "asc" ? (
                        <ArrowUp className="h-3.5 w-3.5 text-sky-400" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5 text-sky-400" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-50" />
                    )}
                  </button>
                </TableHead>
              );
            })}
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => {
            const isBusy = mutatingUserId === user.id;
            const isActive = user.status === "active";

            return (
              <TableRow key={user.id}>
                <TableCell>
                  <Link
                    href={`/users/${encodeURIComponent(user.id)}`}
                    className="font-medium text-foreground transition-colors hover:text-sky-300"
                  >
                    {user.full_name}
                  </Link>
                </TableCell>
                <TableCell className="font-mono text-xs text-sky-300">
                  {user.username}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {user.email}
                </TableCell>
                <TableCell className="text-xs text-foreground">
                  {user.department}
                </TableCell>
                <TableCell className="text-xs text-muted-foreground">
                  {user.job_title}
                </TableCell>
                <TableCell>
                  <StatusBadge status={user.status} />
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="whitespace-nowrap">
                    {user.account_source}
                  </Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                  {user.last_synced_at ?? user.sync_status_label}
                </TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex items-center justify-end gap-1">
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      title="View user details"
                    >
                      <Link href={`/users/${encodeURIComponent(user.id)}`}>
                        <Eye className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only">View</span>
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      title="Edit user"
                    >
                      <Link href={`/users/${encodeURIComponent(user.id)}/edit`}>
                        <Pencil className="h-3.5 w-3.5" />
                        <span className="sr-only sm:not-sr-only">Edit</span>
                      </Link>
                    </Button>
                    <Button
                      variant={isActive ? "outline" : "secondary"}
                      size="sm"
                      disabled={isBusy}
                      onClick={() => onToggleStatus(user)}
                      title={isActive ? "Disable account" : "Enable account"}
                    >
                      {isActive ? (
                        <>
                          <PowerOff className="h-3.5 w-3.5 text-amber-300" />
                          <span className="hidden xl:inline">Disable</span>
                        </>
                      ) : (
                        <>
                          <Power className="h-3.5 w-3.5 text-emerald-300" />
                          <span className="hidden xl:inline">Enable</span>
                        </>
                      )}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {/* Pagination Bar */}
      <div className="flex flex-col gap-3 border-t border-border/70 pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div>
          Showing{" "}
          <span className="font-mono font-medium text-foreground">
            {startIndex}
          </span>
          –
          <span className="font-mono font-medium text-foreground">
            {endIndex}
          </span>{" "}
          of{" "}
          <span className="font-mono font-medium text-foreground">{total}</span>{" "}
          users
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span>Rows</span>
            <Select
              aria-label="Rows per page"
              value={String(pageSize)}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="h-8 text-xs"
            >
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="25">25</option>
            </Select>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </Button>
            <span className="px-2 font-mono text-foreground">
              {page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
