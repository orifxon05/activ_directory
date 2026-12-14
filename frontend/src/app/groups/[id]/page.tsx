"use client";

import { useParams } from "next/navigation";
import { GroupDetailsView } from "@/components/groups/group-details-view";
import { AppShell } from "@/components/layout/app-shell";

export default function GroupDetailPage() {
  const params = useParams<{ id: string }>();
  const groupId = decodeURIComponent(params.id || "");

  return (
    <AppShell>
      <GroupDetailsView groupId={groupId} />
    </AppShell>
  );
}
