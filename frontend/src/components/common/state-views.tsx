"use client";

import * as React from "react";
import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

export type ViewStateMode = "ready" | "loading" | "empty" | "error";

interface LoadingStateProps {
  cards?: number;
  rows?: number;
  label?: string;
}

export function LoadingState({
  cards = 4,
  rows = 5,
  label = "Loading directory view...",
}: LoadingStateProps) {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={label}>
      {cards > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: cards }).map((_, idx) => (
            <Card key={idx}>
              <CardContent className="space-y-3 p-5">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-36" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-8 w-28" />
          </div>
          <div className="space-y-2.5">
            {Array.from({ length: rows }).map((_, idx) => (
              <Skeleton key={idx} className="h-11 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title = "No matching records",
  description = "No items match your active filters or this module has not yet been connected to a live data source.",
  icon: Icon = Inbox,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/60">
          <Icon className="h-6 w-6 text-muted-foreground" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
        {actionLabel && onAction && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-5"
            onClick={onAction}
          >
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Unable to load view",
  message = "An unexpected error occurred while preparing this section. Verify backend connectivity or try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <Card className="border-rose-500/30 bg-rose-950/15">
      <CardContent className="flex flex-col items-center justify-center px-6 py-14 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-rose-500/30 bg-rose-500/15">
          <AlertCircle className="h-6 w-6 text-rose-400" />
        </div>
        <h3 className="mt-4 text-base font-semibold text-foreground">{title}</h3>
        <p className="mt-1.5 max-w-md text-sm text-rose-200/80">{message}</p>
        {onRetry && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-5"
            onClick={onRetry}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

interface ViewStateSwitcherProps {
  value: ViewStateMode;
  onChange: (mode: ViewStateMode) => void;
}

export function ViewStateSwitcher({
  value,
  onChange,
}: ViewStateSwitcherProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="hidden text-xs text-muted-foreground sm:inline">
        UI State:
      </span>
      <Select
        aria-label="Preview UI state"
        value={value}
        onChange={(e) => onChange(e.target.value as ViewStateMode)}
        className="h-8 text-xs"
      >
        <option value="ready">Populated</option>
        <option value="loading">Loading</option>
        <option value="empty">Empty</option>
        <option value="error">Error</option>
      </Select>
    </div>
  );
}
