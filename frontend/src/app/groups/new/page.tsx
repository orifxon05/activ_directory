import { PageHeader } from "@/components/common/page-header";
import { GroupForm } from "@/components/groups/group-form";
import { AppShell } from "@/components/layout/app-shell";

export default function NewGroupPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="Group Administration"
          title="New Directory Group"
          description="Create a security or distribution group in the local demo store."
        />
        <GroupForm />
      </div>
    </AppShell>
  );
}
