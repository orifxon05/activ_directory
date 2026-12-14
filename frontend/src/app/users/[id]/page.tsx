"use client";

import { useParams } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { UserDetailsView } from "@/components/users/user-details-view";

export default function UserDetailPage() {
  const params = useParams<{ id: string }>();
  const userId = decodeURIComponent(params.id || "");

  return (
    <AppShell>
      <UserDetailsView userId={userId} />
    </AppShell>
  );
}
