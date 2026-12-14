import { Building2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DepartmentStat } from "@/data/demo-data";

interface DepartmentDistributionChartProps {
  departments: DepartmentStat[];
}

export function DepartmentDistributionChart({
  departments,
}: DepartmentDistributionChartProps) {
  const totalUsers = departments.reduce((sum, dept) => sum + dept.userCount, 0);

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-start justify-between gap-2 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-sky-400" />
            Department Distribution
          </CardTitle>
          <CardDescription>
            User account allocation across corporate organizational units
          </CardDescription>
        </div>
        <Badge variant="outline" className="shrink-0">
          Demo Sample
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {departments.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No department distribution data available.
          </p>
        ) : (
          <div className="space-y-3.5">
            {departments.map((dept) => {
              const pct =
                totalUsers > 0
                  ? Math.round((dept.userCount / totalUsers) * 100)
                  : 0;
              return (
                <div key={dept.name} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">
                      {dept.name}
                    </span>
                    <span className="shrink-0 font-mono text-muted-foreground">
                      <span className="text-foreground">{dept.userCount}</span>{" "}
                      users ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary/80">
                    <div
                      className={`h-full rounded-full ${dept.colorClass} transition-all duration-500`}
                      style={{ width: `${Math.max(pct, 4)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
