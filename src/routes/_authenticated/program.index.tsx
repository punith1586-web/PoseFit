import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { activeProgramQuery, healthConditionsQuery } from "@/lib/queries";
import { cancelProgram } from "@/lib/programs.functions";
import { AppShell } from "@/components/AppShell";
import { ProgramSetupDialog } from "@/components/ProgramSetupDialog";
import { Button } from "@/components/ui/button";
import { Flame, Calendar, CheckCircle2, Play, RefreshCw, Sparkles, ChevronLeft } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/program/")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(activeProgramQuery());
    context.queryClient.ensureQueryData(healthConditionsQuery());
  },
  component: ProgramPage,
  errorComponent: ({ error }) => <div className="p-6 text-sm text-red-500">{error.message}</div>,
  notFoundComponent: () => <div className="p-6 text-sm">Program not found.</div>,
});

function ProgramPage() {
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(activeProgramQuery());
  const [setupOpen, setSetupOpen] = useState(!data);

  const cancel = cancelProgram;
  const cancelMut = useMutation({
    mutationFn: () => cancel(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["active-program"] });
      toast.success("Program cancelled");
      setSetupOpen(true);
    },
  });

  const label = useMemo(() => {
    if (!data) return "";
    if (data.program.kind === "condition") return `Rehab · ${data.program.condition_slug ?? ""}`.trim();
    return (data.program.goal ?? "general-fitness").replace(/-/g, " ");
  }, [data]);

  if (!data) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 pt-6 pb-24 space-y-6">
          <header className="space-y-1">
            <h1 className="text-2xl font-display font-bold">30-Day Program</h1>
            <p className="text-sm text-muted-foreground">Structured daily workouts made for you.</p>
          </header>
          <div className="rounded-3xl border border-border p-6 text-center space-y-3">
            <Sparkles className="mx-auto h-10 w-10 text-primary" />
            <h2 className="font-display text-lg font-bold">Start your journey</h2>
            <p className="text-sm text-muted-foreground">Pick your goal and daily time — we'll build a plan that fits.</p>
            <Button onClick={() => setSetupOpen(true)} className="w-full">Get started</Button>
          </div>
          <ProgramSetupDialog open={setupOpen} onOpenChange={setSetupOpen} />
        </div>
      </AppShell>
    );
  }

  const { program, days } = data;
  const startDate = new Date(program.start_date);
  const daysSinceStart = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const currentDayNum = Math.min(30, Math.max(1, daysSinceStart + 1));
  const today = days.find((d) => d.day_num === currentDayNum);
  const completedCount = days.filter((d) => d.completed_at).length;
  const totalKcal = days.reduce((s, d) => s + Number(d.actual_kcal || 0), 0);
  const todayKcal = today ? Number(today.actual_kcal || 0) : 0;
  const pct = Math.round((completedCount / 30) * 100);



  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-4 pb-24 space-y-5">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1 text-xs text-white/70 hover:text-white transition-colors py-1.5 px-3 rounded-full bg-white/5 border border-white/10"
        >
          <ChevronLeft className="h-4 w-4" /> Back
        </Link>

        <header className="flex items-baseline justify-between">
          <div>
            <h1 className="text-2xl font-display font-bold">30-Day Program</h1>
            <p className="text-xs uppercase tracking-wider text-primary font-bold capitalize">{label}</p>
          </div>
          <button onClick={() => cancelMut.mutate()} className="text-xs text-muted-foreground inline-flex items-center gap-1">
            <RefreshCw className="h-3 w-3" /> Restart
          </button>
        </header>

        {/* Ring + stats */}
        <section className="rounded-3xl border border-border p-5 bg-gradient-to-br from-primary/10 to-transparent">
          <div className="flex items-center gap-4">
            <div className="relative h-24 w-24">
              <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                <circle cx="50" cy="50" r="42" stroke="hsl(var(--border))" strokeWidth="8" fill="none" />
                <circle cx="50" cy="50" r="42" stroke="hsl(var(--primary))" strokeWidth="8" fill="none"
                  strokeDasharray={`${(pct / 100) * 264} 264`} strokeLinecap="round" />
              </svg>
              <div className="absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="font-display text-2xl font-bold">{completedCount}</div>
                  <div className="text-[10px] text-muted-foreground">/ 30</div>
                </div>
              </div>
            </div>
            <div className="flex-1 space-y-1">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Day</div>
              <div className="font-display text-3xl font-bold">{currentDayNum}</div>
              <div className="inline-flex items-center gap-1 text-xs">
                <Flame className="h-3 w-3 text-primary" />
                <span className="font-semibold">{todayKcal.toFixed(0)}</span>
                <span className="text-muted-foreground">kcal today · {totalKcal.toFixed(0)} total</span>
              </div>
            </div>
          </div>
        </section>

        {/* Today's day */}
        {today && (
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold">Today's session</h2>
            <Link
              to="/program/day/$day"
              params={{ day: String(currentDayNum) }}
              className="block rounded-2xl border border-border p-4 hover:border-primary transition-colors"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs uppercase tracking-wider text-primary font-bold">Day {today.day_num}</div>
                  <div className="font-display text-xl font-bold">
                    {today.is_rest ? "Rest Day" : `${(today.exercises as unknown as unknown[])?.length ?? 0} exercises · ${today.est_minutes} min`}
                  </div>
                  {!today.is_rest && (
                    <div className="text-xs text-muted-foreground mt-1">Est. {Number(today.est_kcal).toFixed(0)} kcal</div>
                  )}
                </div>
                {today.completed_at ? (
                  <CheckCircle2 className="h-8 w-8 text-primary" />
                ) : today.is_rest ? (
                  <Calendar className="h-8 w-8 text-muted-foreground" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Play className="h-5 w-5 fill-current" />
                  </span>
                )}
              </div>
            </Link>
          </section>
        )}

        {/* Calendar */}
        <section className="space-y-2">
          <h2 className="font-display text-lg font-bold">All 30 days</h2>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const done = !!d.completed_at;
              const isCurrent = d.day_num === currentDayNum;
              return (
                <Link
                  key={d.id}
                  to="/program/day/$day"
                  params={{ day: String(d.day_num) }}
                  className={`aspect-square rounded-lg grid place-items-center text-xs font-semibold border ${
                    done ? "bg-primary text-primary-foreground border-primary"
                      : isCurrent ? "border-primary bg-primary/10"
                      : d.is_rest ? "border-dashed border-border text-muted-foreground"
                      : "border-border"
                  }`}
                >
                  {d.day_num}
                </Link>
              );
            })}
          </div>
        </section>

        <ProgramSetupDialog open={setupOpen} onOpenChange={setSetupOpen} />
      </div>
    </AppShell>
  );
}
