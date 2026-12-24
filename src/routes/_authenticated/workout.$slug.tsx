import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { exerciseBySlugQuery, healthConditionsQuery, profileQuery, settingsQuery, activeProgramQuery } from "@/lib/queries";
import { WorkoutSession } from "@/components/WorkoutSession";
import { evaluateExerciseSafety } from "@/lib/healthSafety";
import { AppShell } from "@/components/AppShell";
import { ShieldAlert, Lock, AlertTriangle } from "lucide-react";
import type { ConditionCode } from "@/lib/pose/exercises";

const workoutSearchSchema = z.object({
  program: z.string().uuid().optional(),
  day: z.coerce.number().int().min(1).max(30).optional(),
  idx: z.coerce.number().int().min(0).optional(),
});

export const Route = createFileRoute("/_authenticated/workout/$slug")({
  ssr: false,
  validateSearch: workoutSearchSchema,
  loader: ({ context, params }) => {
    context.queryClient.ensureQueryData(exerciseBySlugQuery(params.slug));
    context.queryClient.ensureQueryData(healthConditionsQuery());
    context.queryClient.ensureQueryData(profileQuery());
    context.queryClient.ensureQueryData(settingsQuery());
    context.queryClient.ensureQueryData(activeProgramQuery());
  },
  component: WorkoutPage,
});

interface PlannedExercise {
  slug: string;
  name: string;
}

function WorkoutPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const { data: ex } = useSuspenseQuery(exerciseBySlugQuery(slug));
  const { data: cond } = useSuspenseQuery(healthConditionsQuery());
  const { data: profile } = useSuspenseQuery(profileQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const { data: activeProgram } = useSuspenseQuery(activeProgramQuery());

  const presetConditions = cond.map((c) => c.condition);
  const customNotes = cond.find((c) => c.notes)?.notes || "";
  const conditions = cond.map((c) => c.condition as ConditionCode);

  // Health Safety Evaluation
  const safety = evaluateExerciseSafety(
    { slug: ex.slug, name: ex.name, category: ex.category, target_muscles: ex.target_muscles ?? [] },
    presetConditions,
    customNotes
  );

  if (safety.isRestricted) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 pt-10 pb-24 space-y-6 text-center">
          <div className="mx-auto h-20 w-20 rounded-3xl bg-red-500/20 border border-red-500/50 grid place-items-center shadow-2xl">
            <Lock className="h-10 w-10 text-red-500" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/20 border border-red-500/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-400">
              <ShieldAlert className="h-3.5 w-3.5 fill-red-500 text-black" /> Health Safety Restriction
            </span>
            <h1 className="text-2xl font-display font-bold text-white">Exercise Restricted: {ex.name}</h1>
            <p className="text-xs text-white/80 leading-relaxed px-2">
              {safety.reason}
            </p>
          </div>

          <div className="rounded-2xl border border-red-500/30 bg-red-950/40 p-4 text-xs text-red-200 text-left space-y-2">
            <div className="font-bold flex items-center gap-1.5 text-red-400">
              <AlertTriangle className="h-4 w-4 shrink-0" /> Injury Protection Protocol
            </div>
            <p>
              Your health profile indicates a sensitivity or injury that makes {ex.name} high-risk. PoseFit has locked this workout to protect your joints and prevent injury.
            </p>
          </div>

          <Link
            to="/exercises"
            className="inline-flex w-full items-center justify-center rounded-2xl bg-gradient-primary h-12 text-sm font-bold text-primary-foreground glow-primary"
          >
            Select Safe Exercise
          </Link>
        </div>
      </AppShell>
    );
  }

  let programContext: React.ComponentProps<typeof WorkoutSession>["programContext"] = undefined;
  if (search.program && typeof search.day === "number" && typeof search.idx === "number" && activeProgram) {
    const dayRow = activeProgram.days.find((d) => d.day_num === search.day);
    const list = (dayRow?.exercises as unknown as PlannedExercise[]) ?? [];
    const nextIdx = search.idx + 1;
    const nextEx = list[nextIdx];
    programContext = {
      programId: search.program,
      day: search.day,
      idx: search.idx,
      total: list.length,
      nextSlug: nextEx?.slug,
      nextName: nextEx?.name,
    };
  }

  return (
    <WorkoutSession
      exercise={{
        id: ex.id,
        slug: ex.slug,
        name: ex.name,
        met: Number(ex.met),
        is_static: ex.is_static,
        default_reps: ex.default_reps,
        default_sets: ex.default_sets,
        category: ex.category,
        description: ex.description ?? undefined,
        tips: ex.tips ?? [],
        target_muscles: ex.target_muscles ?? [],
      }}
      conditions={conditions}
      weightKg={Number(profile?.weight_kg ?? 70)}
      voiceEnabled={settings?.voice_enabled ?? true}
      voiceRate={Number(settings?.voice_rate ?? 1)}
      cameraFacing={(settings?.camera_facing as "user" | "environment") ?? "user"}
      programContext={programContext}
    />
  );
}
