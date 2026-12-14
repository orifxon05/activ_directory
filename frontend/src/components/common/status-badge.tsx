import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Lock,
  MinusCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export type StatusKind =
  | "active"
  | "enabled"
  | "healthy"
  | "success"
  | "connected"
  | "disabled"
  | "inactive"
  | "not_configured"
  | "warning"
  | "pending"
  | "mfa_required"
  | "locked"
  | "blocked"
  | "failed"
  | "unhealthy"
  | "unreachable";

interface StatusBadgeProps {
  status: StatusKind | string;
  label?: string;
}

const STATUS_STYLE_MAP: Record<
  string,
  {
    variant: "success" | "warning" | "destructive" | "secondary" | "default";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  active: { variant: "success", icon: CheckCircle2 },
  enabled: { variant: "success", icon: CheckCircle2 },
  healthy: { variant: "success", icon: CheckCircle2 },
  success: { variant: "success", icon: CheckCircle2 },
  connected: { variant: "success", icon: CheckCircle2 },
  enforced: { variant: "success", icon: CheckCircle2 },
  ready: { variant: "success", icon: CheckCircle2 },
  disabled: { variant: "secondary", icon: MinusCircle },
  inactive: { variant: "secondary", icon: MinusCircle },
  not_configured: { variant: "warning", icon: AlertTriangle },
  warning: { variant: "warning", icon: AlertTriangle },
  pending: { variant: "warning", icon: Clock },
  mfa_required: { variant: "warning", icon: AlertTriangle },
  scheduled: { variant: "default", icon: Clock },
  locked: { variant: "destructive", icon: Lock },
  blocked: { variant: "destructive", icon: XCircle },
  failed: { variant: "destructive", icon: XCircle },
  unhealthy: { variant: "destructive", icon: XCircle },
  unreachable: { variant: "destructive", icon: XCircle },
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const normalized = status.toLowerCase().replace(/\s+/g, "_");
  const config = STATUS_STYLE_MAP[normalized] ?? {
    variant: "secondary" as const,
    icon: MinusCircle,
  };
  const Icon = config.icon;
  const displayLabel = label || status.replace(/_/g, " ");

  return (
    <Badge variant={config.variant} className="capitalize">
      <Icon className="h-3 w-3" />
      <span>{displayLabel}</span>
    </Badge>
  );
}
