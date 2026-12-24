import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const DEFAULT_EXERCISES = [
  { id: "e1", slug: "squat", name: "Bodyweight Squat", category: "Legs", description: "Classic lower-body builder. Stand facing camera at 2m distance.", difficulty: "beginner", target_muscles: ["quads", "glutes", "hamstrings"], tips: ["Keep chest up", "Knees track over toes", "Sit hips back"], default_reps: 12, default_sets: 3, met: 5.0, is_static: false },
  { id: "e2", slug: "pushup", name: "Push-Up", category: "Chest", description: "Full-body pressing movement. Side-on to camera works best.", difficulty: "intermediate", target_muscles: ["chest", "triceps", "core"], tips: ["Straight line from head to heels", "Elbows ~45°", "Full range of motion"], default_reps: 10, default_sets: 3, met: 8.0, is_static: false },
  { id: "e3", slug: "lunge", name: "Forward Lunge", category: "Legs", description: "Single-leg strength and balance.", difficulty: "intermediate", target_muscles: ["quads", "glutes"], tips: ["Front knee 90°", "Back knee near floor", "Torso upright"], default_reps: 10, default_sets: 3, met: 4.0, is_static: false },
  { id: "e4", slug: "reverse-lunge", name: "Reverse Lunge", category: "Legs", description: "Knee-friendly single leg movement stepping backwards.", difficulty: "beginner", target_muscles: ["quads", "glutes"], tips: ["Step back controlled", "Chest high"], default_reps: 10, default_sets: 3, met: 4.0, is_static: false },
  { id: "e5", slug: "sumo-squat", name: "Sumo Squat", category: "Legs", description: "Wide-stance squat targeting glutes and inner thighs.", difficulty: "beginner", target_muscles: ["glutes", "quads", "inner thighs"], tips: ["Wide stance", "Toes pointed out 45°", "Push knees outwards"], default_reps: 12, default_sets: 3, met: 5.0, is_static: false },
  { id: "e6", slug: "wall-sit", name: "Wall Sit", category: "Legs", description: "Isometric quad and glute burn against a wall.", difficulty: "beginner", target_muscles: ["quads", "glutes"], tips: ["Back flat against wall", "Knees at 90 degrees"], default_reps: 30, default_sets: 3, met: 3.5, is_static: true },
  { id: "e7", slug: "calf-raise", name: "Calf Raise", category: "Legs", description: "Lower leg strength and ankle stability.", difficulty: "beginner", target_muscles: ["calves"], tips: ["Rise onto tiptoes", "Pause at peak"], default_reps: 15, default_sets: 3, met: 3.0, is_static: false },
  { id: "e8", slug: "glute-bridge", name: "Glute Bridge", category: "Legs", description: "Posterior chain activation lying on your back.", difficulty: "beginner", target_muscles: ["glutes", "hamstrings"], tips: ["Drive through heels", "Squeeze glutes at top"], default_reps: 12, default_sets: 3, met: 3.5, is_static: false },
  { id: "e9", slug: "squat-jump", name: "Squat Jump", category: "Legs", description: "Explosive lower-body plyometric movement.", difficulty: "advanced", target_muscles: ["quads", "calves", "glutes"], tips: ["Explode upwards", "Land softly into squat"], default_reps: 10, default_sets: 3, met: 9.0, is_static: false },
  { id: "e10", slug: "plank", name: "Plank", category: "Core", description: "Static core hold. Time-based isometric endurance.", difficulty: "beginner", target_muscles: ["core", "shoulders"], tips: ["Straight body line", "Neutral neck", "Squeeze glutes"], default_reps: 30, default_sets: 3, met: 3.0, is_static: true },
  { id: "e11", slug: "side-plank", name: "Side Plank", category: "Core", description: "Oblique and lateral core stability hold.", difficulty: "intermediate", target_muscles: ["obliques", "core"], tips: ["Elbow directly under shoulder", "Hips high"], default_reps: 20, default_sets: 3, met: 3.0, is_static: true },
  { id: "e12", slug: "crunch", name: "Abdominal Crunch", category: "Core", description: "Upper abdominal curl targeting core strength.", difficulty: "beginner", target_muscles: ["abs"], tips: ["Lift shoulders off mat", "Exhale on crunch"], default_reps: 15, default_sets: 3, met: 3.5, is_static: false },
  { id: "e13", slug: "bicycle-crunch", name: "Bicycle Crunch", category: "Core", description: "Rotational abs and oblique builder.", difficulty: "intermediate", target_muscles: ["abs", "obliques"], tips: ["Elbow to opposite knee", "Controlled tempo"], default_reps: 16, default_sets: 3, met: 4.5, is_static: false },
  { id: "e14", slug: "russian-twist", name: "Russian Twist", category: "Core", description: "Seated rotational core exercise.", difficulty: "intermediate", target_muscles: ["obliques", "abs"], tips: ["Lean back 45 degrees", "Rotate shoulders side to side"], default_reps: 16, default_sets: 3, met: 4.0, is_static: false },
  { id: "e15", slug: "leg-raise", name: "Leg Raise", category: "Core", description: "Lower abs builder lying on back.", difficulty: "intermediate", target_muscles: ["lower abs"], tips: ["Keep lower back flat", "Control descent"], default_reps: 10, default_sets: 3, met: 4.0, is_static: false },
  { id: "e16", slug: "flutter-kicks", name: "Flutter Kicks", category: "Core", description: "Continuous lower abdominal scissor kicks.", difficulty: "intermediate", target_muscles: ["lower abs", "hip flexors"], tips: ["Press lower back down", "Small rapid kicks"], default_reps: 20, default_sets: 3, met: 4.5, is_static: false },
  { id: "e17", slug: "shoulder-tap", name: "High Plank Shoulder Tap", category: "Core", description: "Anti-rotation plank stability tapping opposite shoulders.", difficulty: "intermediate", target_muscles: ["core", "shoulders"], tips: ["Keep hips still", "Tap opposite shoulder"], default_reps: 16, default_sets: 3, met: 4.5, is_static: false },
  { id: "e18", slug: "bird-dog", name: "Bird-Dog", category: "Back", description: "Contralateral core and lower back stability.", difficulty: "beginner", target_muscles: ["lower back", "glutes", "core"], tips: ["Reach arm & leg out straight", "Keep spine neutral"], default_reps: 12, default_sets: 3, met: 3.5, is_static: false },
  { id: "e19", slug: "superman", name: "Superman", category: "Back", description: "Prone lower back and spinal erector extension.", difficulty: "beginner", target_muscles: ["lower back", "glutes"], tips: ["Lift chest and thighs off floor", "Hold at top"], default_reps: 12, default_sets: 3, met: 3.5, is_static: false },
  { id: "e20", slug: "shoulder-press", name: "Overhead Press", category: "Shoulders", description: "Standing overhead press mimicking shoulder strength.", difficulty: "intermediate", target_muscles: ["shoulders", "triceps"], tips: ["Press straight up", "Avoid arching back"], default_reps: 10, default_sets: 3, met: 4.5, is_static: false },
  { id: "e21", slug: "bicep-curl", name: "Bicep Curl", category: "Arms", description: "Bicep isolation movement.", difficulty: "beginner", target_muscles: ["biceps"], tips: ["Elbows pinned to sides", "Control descent"], default_reps: 12, default_sets: 3, met: 3.5, is_static: false },
  { id: "e22", slug: "tricep-dip", name: "Tricep Dip", category: "Arms", description: "Bodyweight tricep builder on bench or chair.", difficulty: "intermediate", target_muscles: ["triceps"], tips: ["Lower until elbows 90°", "Push up strong"], default_reps: 10, default_sets: 3, met: 5.0, is_static: false },
  { id: "e23", slug: "diamond-pushup", name: "Diamond Push-Up", category: "Arms", description: "Close-grip push-up isolating triceps & inner chest.", difficulty: "advanced", target_muscles: ["triceps", "chest"], tips: ["Hands form diamond shape", "Keep elbows tucked"], default_reps: 8, default_sets: 3, met: 8.0, is_static: false },
  { id: "e24", slug: "jumping-jack", name: "Jumping Jack", category: "Cardio", description: "Full body warm-up cardio builder.", difficulty: "beginner", target_muscles: ["full body"], tips: ["Land softly", "Full arm range"], default_reps: 20, default_sets: 3, met: 8.0, is_static: false },
  { id: "e25", slug: "high-knees", name: "High Knees", category: "Cardio", description: "Fast-paced knee-drive cardio burn.", difficulty: "intermediate", target_muscles: ["legs", "core"], tips: ["Knees to hip height", "Stay on balls of feet"], default_reps: 30, default_sets: 3, met: 9.0, is_static: false },
  { id: "e26", slug: "burpee", name: "Burpee", category: "Cardio", description: "Full-body explosive conditioning exercise.", difficulty: "advanced", target_muscles: ["full body"], tips: ["Chest to floor", "Jump at top"], default_reps: 10, default_sets: 3, met: 10.0, is_static: false },
  { id: "e27", slug: "mountain-climber", name: "Mountain Climber", category: "Cardio", description: "Dynamic plank with rapid knee drives.", difficulty: "intermediate", target_muscles: ["core", "quads", "cardio"], tips: ["Keep hips low", "Drive knees rapidly"], default_reps: 30, default_sets: 3, met: 8.5, is_static: false },
  { id: "e28", slug: "skater-jumps", name: "Skater Jumps", category: "Cardio", description: "Lateral bounding jump for cardio and balance.", difficulty: "intermediate", target_muscles: ["quads", "glutes", "cardio"], tips: ["Bound side to side", "Land softly on one foot"], default_reps: 16, default_sets: 3, met: 8.0, is_static: false },
];

export const exercisesQuery = () =>
  queryOptions({
    queryKey: ["exercises"],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.from("exercises").select("*").order("name");
        if (error || !data || data.length === 0) return DEFAULT_EXERCISES as any;
        const existingSlugs = new Set(data.map((d) => d.slug));
        const missing = DEFAULT_EXERCISES.filter((e) => !existingSlugs.has(e.slug));
        return [...data, ...missing] as any;
      } catch {
        return DEFAULT_EXERCISES as any;
      }
    },
  });

export const exerciseBySlugQuery = (slug: string) =>
  queryOptions({
    queryKey: ["exercise", slug],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.from("exercises").select("*").eq("slug", slug).single();
        if (error || !data) {
          return (DEFAULT_EXERCISES.find((e) => e.slug === slug) ?? DEFAULT_EXERCISES[0]) as any;
        }
        return data;
      } catch {
        return (DEFAULT_EXERCISES.find((e) => e.slug === slug) ?? DEFAULT_EXERCISES[0]) as any;
      }
    },
  });

export const profileQuery = () =>
  queryOptions({
    queryKey: ["profile"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return null;
        const { data, error } = await supabase.from("profiles").select("*").eq("id", uid).maybeSingle();
        if (error) return null;
        return data;
      } catch {
        return null;
      }
    },
  });

export const healthConditionsQuery = () =>
  queryOptions({
    queryKey: ["health-conditions"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return [];
        const { data, error } = await supabase.from("health_conditions").select("*").eq("user_id", uid);
        if (error) return [];
        return data ?? [];
      } catch {
        return [];
      }
    },
  });

export const settingsQuery = () =>
  queryOptions({
    queryKey: ["settings"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return null;
        const { data, error } = await supabase.from("user_settings").select("*").eq("user_id", uid).maybeSingle();
        if (error) return null;
        return data;
      } catch {
        return null;
      }
    },
  });

export const sessionsQuery = () =>
  queryOptions({
    queryKey: ["sessions"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return [];
        const { data, error } = await supabase
          .from("sessions")
          .select("*, exercises(name,slug,category)")
          .eq("user_id", uid)
          .eq("status", "completed")
          .order("started_at", { ascending: false })
          .limit(100);
        if (error) return [];
        return data ?? [];
      } catch {
        return [];
      }
    },
  });

export const sessionDetailQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ["session", sessionId],
    queryFn: async () => {
      try {
        const { data, error } = await supabase
          .from("sessions")
          .select("*, exercises(name,slug,category,met)")
          .eq("id", sessionId)
          .single();
        if (error) return { session: null, reps: [] };
        const { data: reps } = await supabase
          .from("rep_events")
          .select("rep_number, form_score, faults, ts")
          .eq("session_id", sessionId)
          .order("rep_number");
        return { session: data, reps: reps ?? [] };
      } catch {
        return { session: null, reps: [] };
      }
    },
  });

export const achievementsQuery = () =>
  queryOptions({
    queryKey: ["achievements"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return [];
        const { data, error } = await supabase.from("achievements").select("*").eq("user_id", uid);
        if (error) return [];
        return data ?? [];
      } catch {
        return [];
      }
    },
  });

export const activeProgramQuery = () =>
  queryOptions({
    queryKey: ["active-program"],
    queryFn: async () => {
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id;
        if (!uid) return null;
        const { data: program } = await supabase
          .from("user_programs")
          .select("*")
          .eq("user_id", uid)
          .eq("active", true)
          .maybeSingle();
        if (!program) return null;
        const { data: days } = await supabase
          .from("program_days")
          .select("*")
          .eq("program_id", program.id)
          .order("day_num");
        return { program, days: days ?? [] };
      } catch {
        return null;
      }
    },
  });
