import { PageHeader } from "@/components/common/page-header";
import { AppShell } from "@/components/layout/app-shell";
import { UserForm } from "@/components/users/user-form";

export default function NewUserPage() {
  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="User Provisioning"
          title="New Corporate User"
          description="Create a validated user record in demo mode prior to Active Directory Domain Services provisioning."
        />
        <UserForm mode="create" />
      </div>
    </AppShell>
  );
}
