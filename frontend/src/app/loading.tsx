import { LoadingState } from "@/components/common/state-views";
import { AppShell } from "@/components/layout/app-shell";

export default function GlobalLoading() {
  return (
    <AppShell>
      <LoadingState cards={4} rows={6} label="Loading ORIFTECH AD Manager..." />
    </AppShell>
  );
}
