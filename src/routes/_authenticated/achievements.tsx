import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { achievementsQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { ACHIEVEMENTS } from "@/lib/achievements";
import { Trophy, Lock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/achievements")({
  loader: ({ context }) => context.queryClient.ensureQueryData(achievementsQuery()),
  component: AchievementsPage,
});

function AchievementsPage() {
  const { data } = useSuspenseQuery(achievementsQuery());
  const unlocked = new Set(data.map((a) => a.code));
  const total = ACHIEVEMENTS.length;
  const count = unlocked.size;
  const pct = Math.round((count / Math.max(1, total)) * 100);

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 space-y-5">
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Rewards</p>
          <h1 className="text-3xl font-display font-bold">Achievements</h1>
        </header>

        <div className="surface-card p-4 flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground glow-primary">
            <Trophy className="h-6 w-6" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between text-sm">
              <span className="font-display font-semibold">{count} / {total} unlocked</span>
              <span className="text-primary font-semibold">{pct}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-surface-2 overflow-hidden">
              <div className="h-full bg-gradient-primary" style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {ACHIEVEMENTS.map((a) => {
            const on = unlocked.has(a.code);
            return (
              <div key={a.code} className={`relative rounded-2xl p-4 text-center space-y-1.5 overflow-hidden ${on ? "surface-card border-primary/40 glow-primary" : "surface-card opacity-60"}`}>
                {on && <div className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-primary/30 blur-2xl" />}
                <div className={`relative text-4xl ${on ? "" : "grayscale"}`}>{a.icon}</div>
                <div className="relative font-display font-semibold text-sm">{a.name}</div>
                <div className="relative text-[11px] text-muted-foreground leading-snug">{a.description}</div>
                {!on && (
                  <div className="relative inline-flex items-center gap-1 mt-1 text-[10px] text-muted-foreground">
                    <Lock className="h-3 w-3" /> Locked
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}
