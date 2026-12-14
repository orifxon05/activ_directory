"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, LoadingState } from "@/components/common/state-views";
import { AppShell } from "@/components/layout/app-shell";
import { UserForm } from "@/components/users/user-form";
import { isDemoMode } from "@/data/demo-data";
import { getFallbackDemoUser } from "@/lib/demo-users-fallback";
import type { UserSummary } from "@/lib/user-types";
import { fetchUserDetail } from "@/lib/users-api";

export default function EditUserPage() {
  const params = useParams<{ id: string }>();
  const userId = decodeURIComponent(params.id || "");
  const demoActive = isDemoMode();

  const [user, setUser] = React.useState<UserSummary | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadUser = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchUserDetail(userId);
    if (res.ok && res.data) {
      setUser(res.data);
      setLoading(false);
      return;
    }

    if (res.networkUnavailable && demoActive) {
      const fallback = getFallbackDemoUser(userId);
      if (fallback) {
        setUser(fallback);
        setLoading(false);
        return;
      }
    }

    setError(res.error || "Unable to load user profile for editing.");
    setLoading(false);
  }, [demoActive, userId]);

  React.useEffect(() => {
    void loadUser();
  }, [loadUser]);

  return (
    <AppShell>
      <div className="space-y-6">
        <PageHeader
          section="User Administration"
          title="Edit User"
          description="Modify corporate identity attributes in the local demo store."
        />

        {loading && <LoadingState cards={0} rows={6} />}

        {!loading && error && (
          <ErrorState
            title="Unable to Load User"
            message={error}
            onRetry={() => void loadUser()}
          />
        )}

        {!loading && !error && user && <UserForm mode="edit" initialUser={user} />}
      </div>
    </AppShell>
  );
}
