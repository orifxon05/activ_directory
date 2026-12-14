import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type StatTone = "default" | "success" | "warning" | "danger";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: StatTone;
}

const TONE_CLASSES: Record<StatTone, string> = {
  default: "bg-sky-500/15 text-sky-300 ring-sky-400/25",
  success: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/25",
  warning: "bg-amber-500/15 text-amber-300 ring-amber-400/25",
  danger: "bg-rose-500/15 text-rose-300 ring-rose-400/25",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "default",
}: StatCardProps) {
  return (
    <Card className="transition-colors hover:border-sky-500/35">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {title}
            </p>
            <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {value}
            </p>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ring-1",
              TONE_CLASSES[tone]
            )}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
