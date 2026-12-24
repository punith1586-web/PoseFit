import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { POSEFIT_LOGO_DATA_URI } from "@/lib/logoData";
import posefitLogo from "@/assets/posefit-mark.png";

export const Route = createFileRoute("/")({
  ssr: false,
  component: Index,
});

function Index() {
  const [state, setState] = useState<"loading" | "in" | "out">("loading");
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (active) setState(data?.user ? "in" : "out");
      })
      .catch(() => {
        if (active) setState("out");
      });
    return () => {
      active = false;
    };
  }, []);

  if (state === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-background">
        <div className="flex flex-col items-center gap-4 text-center">
          {!imgError ? (
            <img
              src={POSEFIT_LOGO_DATA_URI || posefitLogo}
              alt="PoseFit"
              onError={() => setImgError(true)}
              className="w-44 h-auto animate-pulse drop-shadow-[0_10px_30px_rgba(163,230,53,0.35)] rounded-[26px]"
            />
          ) : (
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-lg shadow-primary/20 animate-pulse">
              <span className="text-2xl font-bold font-display tracking-tight text-primary">PF</span>
            </div>
          )}
          <div className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
            Loading
          </div>
        </div>
      </div>
    );
  }

  return <Navigate to={state === "in" ? "/dashboard" : "/auth"} replace />;
}
