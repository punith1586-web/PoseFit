import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { sessionsQuery } from "@/lib/queries";
import { AppShell } from "@/components/AppShell";
import { visualFor } from "@/lib/exercise-visuals";
import { Trophy, Flame, Dumbbell, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/history/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionsQuery()),
  component: HistoryPage,
});

function HistoryPage() {
  const { data: sessions } = useSuspenseQuery(sessionsQuery());

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-10 space-y-5">
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Timeline</p>
          <h1 className="text-3xl font-display font-bold">Your <span className="text-gradient-primary">history</span></h1>
        </header>

        {sessions.length === 0 ? (
          <div className="surface-card p-8 text-center space-y-3">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-primary text-primary-foreground glow-primary">
              <Dumbbell className="h-6 w-6" />
            </div>
            <div className="font-display font-semibold">No workouts yet</div>
            <p className="text-sm text-muted-foreground">Your first session appears here.</p>
            <Link to="/exercises" className="inline-block rounded-full bg-gradient-primary text-primary-foreground px-5 py-2 text-sm font-semibold glow-primary">
              Start training
            </Link>
          </div>
        ) : (
          <ul className="relative space-y-3 pl-5 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-border">
            {sessions.map((s) => {
              const v = visualFor(s.exercises?.slug ?? "", s.exercises?.category);
              const d = new Date(s.started_at);
              return (
                <li key={s.id} className="relative">
                  <span className={`absolute -left-[18px] top-4 h-3 w-3 rounded-full ${v.gradient} ring-2 ring-background`} />
                  <Link
                    to="/history/$sessionId"
                    params={{ sessionId: s.id }}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl surface-card p-3 hover:border-primary/40 transition"
                  >
                    <div className={`relative h-14 w-14 shrink-0 rounded-xl overflow-hidden ring-1 ring-white/10`}>
                      <img src={v.image} alt={s.exercises?.name ?? "Workout"} className="absolute inset-0 h-full w-full object-cover" />
                      <div className={`absolute inset-0 ${v.gradient} opacity-30 mix-blend-overlay`} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm truncate">{s.exercises?.name ?? "Workout"}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })} · {d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1"><Dumbbell className="h-3 w-3" />{s.total_reps} reps</span>
                        <span className="inline-flex items-center gap-1"><Flame className="h-3 w-3" />{Math.round(Number(s.total_calories))} cal</span>
                        <span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3" />{Math.round(Number(s.avg_form_score))}%</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
