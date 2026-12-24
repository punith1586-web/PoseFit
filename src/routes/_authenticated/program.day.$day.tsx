import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { activeProgramQuery, healthConditionsQuery } from "@/lib/queries";
import { markDayComplete } from "@/lib/programs.functions";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Flame, Timer, Play, CheckCircle2, Lock, ShieldAlert, AlertTriangle } from "lucide-react";
import { visualFor } from "@/lib/exercise-visuals";
import { toast } from "sonner";
import { useMemo, useState } from "react";
import { evaluateExerciseSafety, type ExerciseData } from "@/lib/healthSafety";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/program/day/$day")({
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(activeProgramQuery());
    context.queryClient.ensureQueryData(healthConditionsQuery());
  },
  component: DayPage,
  errorComponent: ({ error }) => <div className="p-6 text-sm text-red-500">{error.message}</div>,
  notFoundComponent: () => <div className="p-6 text-sm">Day not found.</div>,
});

interface PlannedExercise {
  slug: string;
  name: string;
  category: string;
  sets: number;
  reps: number;
  is_static: boolean;
  est_seconds: number;
  est_kcal: number;
}

function DayPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { day } = Route.useParams();
  const dayNum = Number(day);
  const { data } = useSuspenseQuery(activeProgramQuery());
  const { data: healthConds } = useSuspenseQuery(healthConditionsQuery());

  const [restrictedEx, setRestrictedEx] = useState<{ ex: ExerciseData; reason: string } | null>(null);

  const presetConditions = useMemo(() => healthConds.map((c) => c.condition), [healthConds]);
  const customNotes = useMemo(() => healthConds.find((c) => c.notes)?.notes || "", [healthConds]);

  const mark = markDayComplete;
  const markMut = useMutation({
    mutationFn: (kcal: number) =>
      mark({ data: { programId: data!.program.id, dayNum, actualKcal: kcal } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["active-program"] });
      toast.success("Day complete! 🎉");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!data) {
    return (
      <AppShell>
        <div className="p-6 text-sm">No active program. <Link to="/program" className="underline">Start one</Link>.</div>
      </AppShell>
    );
  }
  const dayRow = data.days.find((d) => d.day_num === dayNum);
  if (!dayRow) {
    return <AppShell><div className="p-6 text-sm">Day not found.</div></AppShell>;
  }

  const startDate = new Date(data.program.start_date);
  const daysSinceStart = Math.floor((Date.now() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  const currentDayNum = Math.min(30, Math.max(1, daysSinceStart + 1));
  const isLocked = dayNum > currentDayNum;
  const unlockInDays = dayNum - currentDayNum;

  const exercises = (dayRow.exercises as unknown as PlannedExercise[]) ?? [];
  const completedIndices = new Set<number>((dayRow.completed_indices ?? []) as number[]);
  const isDone = !!dayRow.completed_at;
  const allExercisesDone = exercises.length > 0 && exercises.every((_, i) => completedIndices.has(i));
  const firstIncompleteIdx = exercises.findIndex((_, i) => !completedIndices.has(i));

  if (isLocked) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 pt-4 pb-24 space-y-5">
          <button onClick={() => navigate({ to: "/dashboard" })} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
            <ChevronLeft className="h-4 w-4" /> Back
          </button>
          <div className="rounded-3xl border border-dashed border-border p-10 text-center">
            <Lock className="mx-auto h-10 w-10 text-muted-foreground mb-3" />
            <h1 className="font-display text-xl font-bold">Day {dayNum} locked</h1>
            <p className="text-sm text-muted-foreground mt-2">
              Unlocks in {unlockInDays} day{unlockInDays === 1 ? "" : "s"}. One day at a time — finish Day {currentDayNum} first.
            </p>
            <Button className="mt-4" variant="outline" onClick={() => navigate({ to: "/program/day/$day", params: { day: String(currentDayNum) } })}>
              Go to today
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 pt-4 pb-24 space-y-5">
        <button onClick={() => navigate({ to: "/dashboard" })} className="inline-flex items-center gap-1 text-sm text-muted-foreground">
          <ChevronLeft className="h-4 w-4" /> Back
        </button>
        <header className="space-y-1">
          <div className="text-xs uppercase tracking-wider text-primary font-bold">Day {dayNum}</div>
          <h1 className="text-2xl font-display font-bold">
            {dayRow.is_rest ? "Rest Day" : `${exercises.length} exercises`}
          </h1>
          {!dayRow.is_rest && (
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Timer className="h-3 w-3" />{dayRow.est_minutes} min</span>
              <span className="inline-flex items-center gap-1"><Flame className="h-3 w-3" />{Number(dayRow.est_kcal).toFixed(0)} kcal</span>
              <span>{completedIndices.size}/{exercises.length} done</span>
            </div>
          )}
        </header>

        {dayRow.is_rest ? (
          <div className="rounded-3xl border border-dashed border-border p-8 text-center">
            <div className="text-6xl mb-2">🧘</div>
            <p className="text-sm text-muted-foreground">Recovery is part of the plan. Take today off.</p>
            <Button className="mt-4" variant="outline" onClick={() => markMut.mutate(0)} disabled={isDone || markMut.isPending}>
              {isDone ? "Marked complete" : "Mark rest taken"}
            </Button>
          </div>
        ) : (
          <>
            <ul className="space-y-2">
              {exercises.map((ex, i) => {
                const v = visualFor(ex.slug, ex.category);
                const done = completedIndices.has(i);
                const isNext = !done && i === firstIncompleteIdx;
                const safety = evaluateExerciseSafety(
                  { slug: ex.slug, name: ex.name, category: ex.category },
                  presetConditions,
                  customNotes
                );

                if (safety.isRestricted) {
                  return (
                    <li key={i}>
                      <div
                        onClick={() => setRestrictedEx({ ex: { slug: ex.slug, name: ex.name, category: ex.category }, reason: safety.reason })}
                        className="flex items-center gap-3 rounded-2xl border-2 border-red-500/80 bg-red-950/20 p-3 text-white cursor-pointer transition-colors"
                      >
                        <img src={v.image} alt={ex.name} loading="lazy" width={64} height={64} className="h-16 w-16 rounded-xl object-cover grayscale opacity-50" />
                        <div className="flex-1 min-w-0">
                          <div className="font-display font-bold text-red-200 truncate flex items-center gap-1.5">
                            <Lock className="h-3.5 w-3.5 text-red-400 shrink-0" /> {ex.name}
                          </div>
                          <div className="text-[11px] text-red-400/90 font-medium mt-0.5">
                            Restricted: Injury Risk Flagged
                          </div>
                        </div>
                        <ShieldAlert className="h-6 w-6 text-red-400 shrink-0" />
                      </div>
                    </li>
                  );
                }

                return (
                  <li key={i}>
                    <Link
                      to="/workout/$slug"
                      params={{ slug: ex.slug }}
                      search={{ program: data.program.id, day: dayNum, idx: i }}
                      className={`flex items-center gap-3 rounded-2xl border p-3 transition-colors ${
                        done ? "border-emerald-500/40 bg-emerald-500/5 opacity-70"
                          : isNext ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary"
                      }`}
                    >
                      <img src={v.image} alt={ex.name} loading="lazy" width={64} height={64} className="h-16 w-16 rounded-xl object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold truncate">{ex.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {ex.is_static ? `${ex.sets} × 30s hold` : `${ex.sets} × ${ex.reps} reps`} · {ex.est_kcal.toFixed(0)} kcal
                        </div>
                      </div>
                      {done ? (
                        <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                      ) : (
                        <span className={`grid h-9 w-9 place-items-center rounded-full ${isNext ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                          <Play className="h-4 w-4 fill-current" />
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <Button
              className="w-full"
              onClick={() => markMut.mutate(Number(dayRow.est_kcal))}
              disabled={isDone || markMut.isPending || !allExercisesDone}
            >
              {isDone ? (
                <><CheckCircle2 className="h-4 w-4 mr-2" /> Day completed</>
              ) : allExercisesDone ? (
                "Mark day as complete"
              ) : (
                `Finish all exercises to complete (${completedIndices.size}/${exercises.length})`
              )}
            </Button>
          </>
        )}

        {/* RESTRICTED EXERCISE SAFETY ALERT DIALOG */}
        <Dialog open={!!restrictedEx} onOpenChange={() => setRestrictedEx(null)}>
          <DialogContent className="max-w-md bg-black/95 border-red-500/50 text-white backdrop-blur-2xl p-6 space-y-4">
            <DialogHeader className="space-y-2 text-left">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-500/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-400 w-max">
                <ShieldAlert className="h-3.5 w-3.5 fill-red-500" /> Health Safety Protection
              </div>
              <DialogTitle className="font-display font-bold text-xl text-red-400">
                Exercise Restricted: {restrictedEx?.ex.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-white/80 leading-relaxed pt-1">
                {restrictedEx?.reason}
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-2xl border border-red-500/30 bg-red-950/30 p-3.5 text-xs text-red-200 leading-relaxed">
              ⚠️ PoseFit's AI Safety Engine has locked this exercise to prevent joint strain or reinjury.
            </div>

            <DialogFooter>
              <Button
                onClick={() => setRestrictedEx(null)}
                className="w-full h-11 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Close Safety Warning
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppShell>
  );
}
