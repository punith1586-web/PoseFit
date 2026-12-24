import { createFileRoute, Outlet, redirect, isRedirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    try {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data?.user) {
        throw redirect({ to: "/auth", replace: true });
      }

      // Force onboarding for new users until they complete it
      if (location.pathname !== "/onboarding") {
        try {
          const { data: profile, error: pErr } = await supabase
            .from("profiles")
            .select("onboarded")
            .eq("id", data.user.id)
            .maybeSingle();
          if (!pErr && profile && !profile.onboarded) {
            throw redirect({ to: "/onboarding", replace: true });
          }
        } catch (e) {
          if (isRedirect(e)) throw e;
          // Ignore database schema errors during initial setup
        }
      }

      return { user: data.user };
    } catch (err: unknown) {
      if (isRedirect(err)) throw err;
      throw redirect({ to: "/auth", replace: true });
    }
  },
  component: () => <Outlet />,
});
