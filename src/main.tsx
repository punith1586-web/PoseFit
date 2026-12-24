import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter, RouterProvider } from "@tanstack/react-router";

import "./styles.css";
import { routeTree } from "./routeTree.gen";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";

const queryClient = new QueryClient();

const router = createRouter({
  routeTree,
  context: { queryClient },
  scrollRestoration: true,
  defaultPreloadStaleTime: 0,
  defaultPreload: "intent",
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

function App() {
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      router.invalidate();
      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, []);


  // Android hardware back button:
  //   - go back in history when possible
  //   - if on a tab/root page, route to /dashboard as the "home"
  //   - if already on /dashboard, double-press within 2s to exit
  useEffect(() => {
    const cap = (window as any).Capacitor;
    if (!cap?.isNativePlatform?.()) return;
    let cancelled = false;
    let lastBackAt = 0;
    let removeListener: (() => void) | undefined;

    const ROOT_TABS = new Set([
      "/dashboard",
      "/exercises",
      "/program",
      "/progress",
      "/profile",
      "/history",
    ]);

    (async () => {
      const { App: CapApp } = await import("@capacitor/app");
      if (cancelled) return;
      const handle = await CapApp.addListener("backButton", async () => {
        // 1. If any modal / dialog / sheet is currently open, close it first
        const openDialogClose = document.querySelector<HTMLElement>(
          '[role="dialog"] button[aria-label="Close"], [role="dialog"] [data-radix-dialog-close], [data-state="open"] button[aria-label="Close"]'
        );
        if (openDialogClose) {
          openDialogClose.click();
          return;
        }

        const path = window.location.pathname.replace(/\/$/, "") || "/";
        const canGoBack = window.history.length > 1;

        // Special: if on a workout page, go back to the program day page (not browser history)
        if (path.startsWith("/workout/")) {
          const params = new URLSearchParams(window.location.search);
          const day = params.get("day");
          if (day) {
            router.navigate({ to: "/program/day/$day", params: { day } });
          } else {
            router.navigate({ to: "/exercises" });
          }
          return;
        }

        if (path !== "/dashboard" && ROOT_TABS.has(path)) {
          router.navigate({ to: "/dashboard" });
          return;
        }

        if (path !== "/dashboard" && canGoBack) {
          window.history.back();
          return;
        }

        const now = Date.now();
        if (now - lastBackAt < 2000) {
          await CapApp.exitApp();
        } else {
          lastBackAt = now;
          const { toast } = await import("sonner");
          toast("Press back again to exit", { duration: 2000 });
        }
      });
      removeListener = () => handle.remove();
    })();
    return () => {
      cancelled = true;
      removeListener?.();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="top-center" theme="dark" />
    </QueryClientProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
