// Direct-to-Supabase client wrappers matching useServerFn call shape.
import { supabase } from "@/integrations/supabase/client";
import {
  generateProgram,
  type ProgramKind,
  type Goal,
  type ConditionSlug,
} from "@/lib/program/generate";
import type { Json } from "@/integrations/supabase/types";

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Not authenticated");
  return data.user.id;
}

export interface CreateProgramInput {
  kind: ProgramKind;
  goal?: Goal;
  conditionSlug?: ConditionSlug;
  minutesPerDay: number;
}

export async function createProgram({ data }: { data: CreateProgramInput }) {
  const userId = await requireUserId();

  await supabase
    .from("user_programs")
    .update({ active: false })
    .eq("user_id", userId)
    .eq("active", true);

  const [{ data: profile }, { data: exercises, error: exErr }] = await Promise.all([
    supabase.from("profiles").select("weight_kg").eq("id", userId).maybeSingle(),
    supabase
      .from("exercises")
      .select("slug,name,category,met,default_reps,default_sets,is_static"),
  ]);
  if (exErr) throw exErr;
  const weightKg = Number(profile?.weight_kg ?? 70);

  const days = generateProgram({
    kind: data.kind,
    goal: data.goal,
    conditionSlug: data.conditionSlug,
    minutesPerDay: data.minutesPerDay,
    weightKg,
    pool: (exercises ?? []).map((e) => ({
      slug: e.slug,
      name: e.name,
      category: (e.category ?? "").toLowerCase(),
      met: Number(e.met),
      default_reps: e.default_reps,
      default_sets: e.default_sets,
      is_static: e.is_static,
    })),
  });

  const { data: program, error: pErr } = await supabase
    .from("user_programs")
    .insert({
      user_id: userId,
      kind: data.kind,
      goal: data.goal ?? null,
      condition_slug: data.conditionSlug ?? null,
      minutes_per_day: data.minutesPerDay,
      active: true,
    })
    .select()
    .single();
  if (pErr) throw pErr;

  const rows = days.map((d) => ({
    program_id: program.id,
    day_num: d.day_num,
    is_rest: d.is_rest,
    exercises: d.exercises as unknown as Json,
    est_kcal: d.est_kcal,
    est_minutes: d.est_minutes,
  }));
  const { error: dErr } = await supabase.from("program_days").insert(rows);
  if (dErr) throw dErr;

  return { programId: program.id };
}

export async function getActiveProgram() {
  const userId = await requireUserId();
  const { data: program } = await supabase
    .from("user_programs")
    .select("*")
    .eq("user_id", userId)
    .eq("active", true)
    .maybeSingle();
  if (!program) return null;
  const { data: days } = await supabase
    .from("program_days")
    .select("*")
    .eq("program_id", program.id)
    .order("day_num");
  return { program, days: days ?? [] };
}

export async function markExerciseComplete({
  data,
}: {
  data: { programId: string; dayNum: number; index: number };
}) {
  const userId = await requireUserId();
  const { data: prog } = await supabase
    .from("user_programs")
    .select("id")
    .eq("id", data.programId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!prog) throw new Error("Program not found");
  const { data: day } = await supabase
    .from("program_days")
    .select("completed_indices")
    .eq("program_id", data.programId)
    .eq("day_num", data.dayNum)
    .maybeSingle();
  const current = (day?.completed_indices ?? []) as number[];
  if (!current.includes(data.index)) current.push(data.index);
  const { error } = await supabase
    .from("program_days")
    .update({ completed_indices: current })
    .eq("program_id", data.programId)
    .eq("day_num", data.dayNum);
  if (error) throw error;
  return { ok: true, completed: current };
}

export async function markDayComplete({
  data,
}: {
  data: { programId: string; dayNum: number; actualKcal: number };
}) {
  const userId = await requireUserId();
  const { data: prog } = await supabase
    .from("user_programs")
    .select("id")
    .eq("id", data.programId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!prog) throw new Error("Program not found");
  const { data: day } = await supabase
    .from("program_days")
    .select("exercises, completed_indices, is_rest")
    .eq("program_id", data.programId)
    .eq("day_num", data.dayNum)
    .maybeSingle();
  if (!day) throw new Error("Day not found");
  const exCount = Array.isArray(day.exercises) ? day.exercises.length : 0;
  const doneCount = (day.completed_indices ?? []).length;
  if (!day.is_rest && doneCount < exCount) {
    throw new Error(`Finish all ${exCount} exercises first (${doneCount}/${exCount} done)`);
  }
  const { error } = await supabase
    .from("program_days")
    .update({ completed_at: new Date().toISOString(), actual_kcal: data.actualKcal })
    .eq("program_id", data.programId)
    .eq("day_num", data.dayNum);
  if (error) throw error;
  return { ok: true };
}

export async function cancelProgram() {
  const userId = await requireUserId();
  await supabase
    .from("user_programs")
    .update({ active: false })
    .eq("user_id", userId)
    .eq("active", true);
  return { ok: true };
}
