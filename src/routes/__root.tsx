import type { QueryClient } from "@tanstack/react-query";
import { Outlet, Link, createRootRouteWithContext, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center space-y-4">
        <div className="text-7xl font-display font-bold text-gradient-primary">404</div>
        <h2 className="text-xl font-semibold text-foreground">This route drifted out of frame</h2>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-full bg-gradient-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground glow-primary"
        >
          Back to base
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error("[TanStack Router Error]:", error);
  const router = useRouter();

  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  const handleReset = () => {
    try {
      router.invalidate();
      reset();
    } catch {
      window.location.href = "/";
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 bg-background">
      <div className="max-w-md text-center space-y-4 surface-card p-6 rounded-3xl border border-white/10">
        <h1 className="text-xl font-display font-semibold text-foreground">
          This page didn't load
        </h1>
        <p className="text-xs text-muted-foreground">
          {error?.message || "An unexpected route navigation issue occurred."}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <button
            onClick={handleReset}
            className="rounded-full bg-gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground glow-primary"
          >
            Try again
          </button>
          <a
            href="/"
            className="rounded-full border border-border bg-surface px-5 py-2 text-sm font-medium text-foreground hover:bg-surface-2"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

// Global scroll-to-top on every route change
function RootComponent() {
  const router = useRouter();
  const path = router.state.location.pathname;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [path]);

  return <Outlet />;
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
