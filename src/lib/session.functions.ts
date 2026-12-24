// Direct-to-Supabase client wrappers. Same function names & call shape
// (`fn({ data: {...} })`) that useServerFn used to produce, so callers only
// need to drop the useServerFn hook — the wrapped functions are drop-in.
// RLS on every table already scopes to auth.uid(), so security is unchanged.

import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("Not authenticated");
  return data.user.id;
}

// -------- Start session --------
export async function startSession({ data }: { data: { exerciseId: string } }) {
  const parsed = z.object({ exerciseId: z.string().uuid() }).parse(data);
  const userId = await requireUserId();
  const { data: row, error } = await supabase
    .from("sessions")
    .insert({ user_id: userId, exercise_id: parsed.exerciseId, status: "active" })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return { sessionId: row.id as string };
}

// -------- Log rep batch --------
const RepEventSchema = z.object({
  rep_number: z.number().int().min(0),
  form_score: z.number().min(0).max(100),
  faults: z.array(z.string()).max(10),
  ts: z.string().datetime().optional(),
});

export async function logRepBatch({ data }: { data: { sessionId: string; events: unknown[] } }) {
  const parsed = z
    .object({ sessionId: z.string().uuid(), events: z.array(RepEventSchema).max(100) })
    .parse(data);
  if (parsed.events.length === 0) return { inserted: 0 };
  const userId = await requireUserId();
  const rows = parsed.events.map((e) => ({
    session_id: parsed.sessionId,
    user_id: userId,
    ts: e.ts ?? new Date().toISOString(),
    rep_number: e.rep_number,
    form_score: e.form_score,
    faults: e.faults,
  }));
  const { error } = await supabase.from("rep_events").insert(rows);
  if (error) throw new Error(error.message);
  return { inserted: rows.length };
}

// -------- Finish session --------
export async function finishSession({
  data,
}: {
  data: {
    sessionId: string;
    totalReps: number;
    avgFormScore: number;
    durationSeconds: number;
    caloriesBurned: number;
    abandoned?: boolean;
  };
}) {
  const parsed = z
    .object({
      sessionId: z.string().uuid(),
      totalReps: z.number().int().min(0).max(10000),
      avgFormScore: z.number().min(0).max(100),
      durationSeconds: z.number().int().min(0).max(24 * 3600),
      caloriesBurned: z.number().min(0).max(10000),
      abandoned: z.boolean().optional(),
    })
    .parse(data);
  const userId = await requireUserId();
  const { error } = await supabase
    .from("sessions")
    .update({
      ended_at: new Date().toISOString(),
      total_reps: parsed.totalReps,
      avg_form_score: parsed.avgFormScore,
      duration_seconds: parsed.durationSeconds,
      total_calories: parsed.caloriesBurned,
      status: parsed.abandoned ? "abandoned" : "completed",
    })
    .eq("id", parsed.sessionId)
    .eq("user_id", userId);
  if (error) throw new Error(error.message);

  const unlocked: string[] = [];
  const { count: sessionCount } = await supabase
    .from("sessions")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "completed");
  const codes: { code: string; when: boolean }[] = [
    { code: "first-workout", when: (sessionCount ?? 0) >= 1 },
    { code: "ten-workouts", when: (sessionCount ?? 0) >= 10 },
    { code: "hundred-reps", when: parsed.totalReps >= 100 },
    { code: "perfect-form", when: parsed.avgFormScore >= 95 && parsed.totalReps >= 10 },
  ];
  for (const c of codes) {
    if (!c.when) continue;
    const { error: aErr } = await supabase
      .from("achievements")
      .insert({ user_id: userId, code: c.code })
      .select();
    if (!aErr) unlocked.push(c.code);
  }
  return { ok: true, unlocked };
}

// -------- Profile update --------
export async function upsertProfile({ data }: { data: unknown }) {
  const parsed = z
    .object({
      display_name: z.string().trim().min(1).max(80),
      age: z.number().int().min(10).max(100).nullable().optional(),
      sex: z.enum(["male", "female", "other", "prefer_not_to_say"]).nullable().optional(),
      height_cm: z.number().min(50).max(260).nullable().optional(),
      weight_kg: z.number().min(20).max(300).nullable().optional(),
      fitness_level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
      onboarded: z.boolean().optional(),
    })
    .parse(data);
  const userId = await requireUserId();
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: userId, ...parsed }, { onConflict: "id" });
  if (error) throw new Error(error.message);
  return { ok: true };
}

// -------- Health conditions --------
export async function setHealthConditions({
  data,
}: {
  data: { conditions: string[]; customNotes?: string };
}) {
  const userId = await requireUserId();
  await supabase.from("health_conditions").delete().eq("user_id", userId);

  const validConditions = (data.conditions || []).filter((c) =>
    ["knee", "back", "shoulder", "hypertension", "pregnancy", "none"].includes(c)
  );

  const customNotes = data.customNotes?.trim() || "";

  if (validConditions.length > 0) {
    const rows = validConditions.map((c, i) => ({
      user_id: userId,
      condition: c,
      notes: i === 0 && customNotes ? customNotes : null,
    }));
    const { error } = await supabase.from("health_conditions").insert(rows);
    if (error) throw new Error(error.message);
  } else if (customNotes) {
    const { error } = await supabase.from("health_conditions").insert({
      user_id: userId,
      condition: "none",
      notes: customNotes,
    });
    if (error) throw new Error(error.message);
  }
  return { ok: true };
}

// -------- Settings --------
export async function updateSettings({ data }: { data: unknown }) {
  const parsed = z
    .object({
      voice_enabled: z.boolean().optional(),
      voice_rate: z.number().min(0.5).max(2).optional(),
      units: z.enum(["metric", "imperial"]).optional(),
      camera_facing: z.enum(["user", "environment"]).optional(),
    })
    .parse(data);
  const userId = await requireUserId();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: userId, ...parsed }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  return { ok: true };
}

// -------- Clear all history --------
export async function clearAllHistory() {
  const userId = await requireUserId();
  const { error } = await supabase.from("sessions").delete().eq("user_id", userId);
  if (error) throw new Error(error.message);
  return { ok: true };
}
