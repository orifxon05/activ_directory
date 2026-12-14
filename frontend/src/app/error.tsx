"use client";

import { ErrorState } from "@/components/common/state-views";
import { AppShell } from "@/components/layout/app-shell";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <AppShell>
      <ErrorState
        title="Application View Error"
        message={
          error.message ||
          "An unexpected interface error occurred while rendering this route."
        }
        onRetry={reset}
      />
    </AppShell>
  );
}
