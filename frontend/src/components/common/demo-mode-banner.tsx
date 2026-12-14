import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { getPublicEnv } from "@/lib/env";

export function DemoModeBanner() {
  const { appEnv } = getPublicEnv();

  if (appEnv !== "demo") {
    return null;
  }

  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5 sm:items-center">
        <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-amber-300 sm:mt-0" />
        <p className="leading-relaxed text-amber-100/90">
          <span className="font-semibold text-amber-200">
            Demo Preview Mode:
          </span>{" "}
          Directory tables and analytics below use simulated local sample data
          for UI verification.{" "}
          <span className="font-medium text-amber-200">
            This preview data does not come from Microsoft Active Directory.
          </span>
        </p>
      </div>
      <Badge variant="warning" className="w-fit shrink-0 uppercase">
        Simulated Sample Data
      </Badge>
    </div>
  );
}
