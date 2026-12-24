// Pure 30-day program generator. No DOM, no network.

export type ProgramKind = "beginner" | "condition";
export type Goal = "lose-weight" | "build-strength" | "general-fitness";
export type ConditionSlug = "back" | "knee" | "shoulder" | "hypertension" | "pregnancy";

export interface ExercisePoolItem {
  slug: string;
  name: string;
  category: string; // legs | chest | arms | shoulders | core | cardio
  met: number;
  default_reps: number;
  default_sets: number;
  is_static: boolean;
}

export interface PlannedExercise {
  slug: string;
  name: string;
  category: string;
  sets: number;
  reps: number;
  is_static: boolean;
  est_seconds: number;
  est_kcal: number;
}

export interface PlannedDay {
  day_num: number;
  is_rest: boolean;
  exercises: PlannedExercise[];
  est_kcal: number;
  est_minutes: number;
}

// Safe categories per condition. Cardio + heavy compound work is dropped for
// hypertension / pregnancy / back; jumping/plyo removed for knee.
const CONDITION_SAFE_CATEGORIES: Record<ConditionSlug, string[]> = {
  back: ["core", "legs", "shoulders"],
  knee: ["core", "arms", "chest", "shoulders"],
  shoulder: ["legs", "core", "cardio"],
  hypertension: ["core", "legs", "arms"],
  pregnancy: ["legs", "shoulders", "arms"], // no supine/prone/plyo; gentle only
};

const CONDITION_BLOCKED_SLUGS: Record<ConditionSlug, string[]> = {
  back: ["burpee", "squat-jump", "russian-twist", "superman", "leg-raise"],
  knee: ["squat-jump", "burpee", "high-knees", "lunge", "reverse-lunge", "wall-sit"],
  shoulder: ["pushup", "shoulder-press", "tricep-dip", "plank", "side-plank", "mountain-climber"],
  hypertension: ["burpee", "squat-jump", "high-knees", "jumping-jack", "mountain-climber"],
  pregnancy: [
    // Block anything supine, prone, plyometric, or high-impact
    "crunch", "bicycle-crunch", "russian-twist", "leg-raise", "superman",
    "plank", "side-plank", "pushup",
    "burpee", "squat-jump", "jumping-jack", "high-knees", "mountain-climber",
    "lunge", "reverse-lunge", // deep single-leg loads — replaced with wall-sit / glute-bridge
  ],
};

// Rotating focus per weekday for the beginner track.
const BEGINNER_ROTATION: Record<Goal, string[][]> = {
  "lose-weight": [
    ["cardio", "legs", "core"],
    ["cardio", "arms", "shoulders"],
    ["cardio", "legs", "core"],
    ["cardio", "chest", "core"],
    ["cardio", "legs", "arms"],
    ["cardio", "core"],
  ],
  "build-strength": [
    ["legs", "core"],
    ["chest", "arms"],
    ["legs", "shoulders"],
    ["chest", "core"],
    ["arms", "shoulders"],
    ["legs", "core"],
  ],
  "general-fitness": [
    ["legs", "core"],
    ["chest", "arms"],
    ["cardio", "core"],
    ["shoulders", "arms"],
    ["legs", "cardio"],
    ["core", "chest"],
  ],
};

const SECONDS_PER_REP = 3.5; // conservative average across categories
const REST_BETWEEN_SETS = 30; // seconds

function kcal(met: number, weightKg: number, seconds: number): number {
  const minutes = seconds / 60;
  return (met * 3.5 * weightKg) / 200 * minutes;
}

function exerciseSeconds(ex: ExercisePoolItem, sets: number, reps: number): number {
  if (ex.is_static) return sets * 30 + Math.max(0, sets - 1) * REST_BETWEEN_SETS;
  return sets * reps * SECONDS_PER_REP + Math.max(0, sets - 1) * REST_BETWEEN_SETS;
}

function pickPool(
  pool: ExercisePoolItem[],
  wantedCats: string[],
  excludeSlugs: Set<string>,
): ExercisePoolItem[] {
  const buckets = new Map<string, ExercisePoolItem[]>();
  for (const ex of pool) {
    if (excludeSlugs.has(ex.slug)) continue;
    if (!wantedCats.includes(ex.category)) continue;
    if (!buckets.has(ex.category)) buckets.set(ex.category, []);
    buckets.get(ex.category)!.push(ex);
  }
  const out: ExercisePoolItem[] = [];
  // round-robin pull one from each category, up to 8 total
  let round = 0;
  while (out.length < 8) {
    let added = false;
    for (const cat of wantedCats) {
      const b = buckets.get(cat);
      if (!b || round >= b.length) continue;
      out.push(b[round]);
      added = true;
      if (out.length >= 8) break;
    }
    if (!added) break;
    round += 1;
  }
  return out;
}

// Prescribed prenatal plan. Fixed prescription — no user tuning, no plyo,
// no supine/prone work. Rotates gentle upright strength + mobility across a
// 6-day cycle with day 7 rest, ~20 min/day.
const PRENATAL_CYCLE: { slug: string; sets: number; reps: number; is_static: boolean }[][] = [
  // Day 1 · Lower body mobility
  [
    { slug: "glute-bridge", sets: 3, reps: 12, is_static: false },
    { slug: "calf-raise",   sets: 3, reps: 15, is_static: false },
    { slug: "wall-sit",     sets: 2, reps: 1,  is_static: true  },
  ],
  // Day 2 · Upper body pull/press (seated/standing)
  [
    { slug: "bicep-curl",     sets: 3, reps: 12, is_static: false },
    { slug: "shoulder-press", sets: 3, reps: 10, is_static: false },
    { slug: "tricep-dip",     sets: 2, reps: 8,  is_static: false },
  ],
  // Day 3 · Legs (bodyweight, shallow depth)
  [
    { slug: "squat",       sets: 3, reps: 10, is_static: false },
    { slug: "glute-bridge",sets: 3, reps: 12, is_static: false },
    { slug: "calf-raise",  sets: 3, reps: 15, is_static: false },
  ],
  // Day 4 · Gentle upper body
  [
    { slug: "shoulder-press", sets: 3, reps: 10, is_static: false },
    { slug: "bicep-curl",     sets: 3, reps: 12, is_static: false },
  ],
  // Day 5 · Full-body mobility
  [
    { slug: "wall-sit",    sets: 2, reps: 1,  is_static: true  },
    { slug: "glute-bridge",sets: 3, reps: 12, is_static: false },
    { slug: "bicep-curl",  sets: 2, reps: 12, is_static: false },
  ],
  // Day 6 · Light legs + arms
  [
    { slug: "squat",       sets: 2, reps: 10, is_static: false },
    { slug: "calf-raise",  sets: 3, reps: 15, is_static: false },
    { slug: "tricep-dip",  sets: 2, reps: 8,  is_static: false },
  ],
];

const PRENATAL_MINUTES = 20; // fixed session length

function buildPrenatalProgram(weightKg: number, pool: ExercisePoolItem[]): PlannedDay[] {
  const poolBySlug = new Map(pool.map((e) => [e.slug, e]));
  const days: PlannedDay[] = [];
  for (let day = 1; day <= 30; day++) {
    if (day % 7 === 0) {
      days.push({ day_num: day, is_rest: true, exercises: [], est_kcal: 0, est_minutes: 0 });
      continue;
    }
    const template = PRENATAL_CYCLE[(day - 1) % PRENATAL_CYCLE.length];
    const chosen: PlannedExercise[] = [];
    let usedSeconds = 0;
    for (const t of template) {
      const ex = poolBySlug.get(t.slug);
      if (!ex) continue;
      const secs = exerciseSeconds(ex, t.sets, t.reps);
      const cals = kcal(Math.min(ex.met, 3.5), weightKg, secs); // cap MET for prenatal safety
      chosen.push({
        slug: ex.slug, name: ex.name, category: ex.category,
        sets: t.sets, reps: t.reps, is_static: t.is_static,
        est_seconds: Math.round(secs),
        est_kcal: Math.round(cals * 10) / 10,
      });
      usedSeconds += secs;
    }
    days.push({
      day_num: day,
      is_rest: false,
      exercises: chosen,
      est_kcal: Math.round(chosen.reduce((s, e) => s + e.est_kcal, 0) * 10) / 10,
      est_minutes: Math.max(PRENATAL_MINUTES, Math.round(usedSeconds / 60)),
    });
  }
  return days;
}

const DEFAULT_EXERCISES_POOL: ExercisePoolItem[] = [
  { slug: "squat", name: "Bodyweight Squat", category: "legs", met: 5.0, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "pushup", name: "Push-Up", category: "chest", met: 8.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "lunge", name: "Forward Lunge", category: "legs", met: 4.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "reverse-lunge", name: "Reverse Lunge", category: "legs", met: 4.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "sumo-squat", name: "Sumo Squat", category: "legs", met: 5.0, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "wall-sit", name: "Wall Sit", category: "legs", met: 3.5, default_reps: 30, default_sets: 3, is_static: true },
  { slug: "calf-raise", name: "Calf Raise", category: "legs", met: 3.0, default_reps: 15, default_sets: 3, is_static: false },
  { slug: "glute-bridge", name: "Glute Bridge", category: "legs", met: 3.5, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "squat-jump", name: "Squat Jump", category: "legs", met: 9.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "plank", name: "Plank", category: "core", met: 3.0, default_reps: 30, default_sets: 3, is_static: true },
  { slug: "side-plank", name: "Side Plank", category: "core", met: 3.0, default_reps: 20, default_sets: 3, is_static: true },
  { slug: "crunch", name: "Abdominal Crunch", category: "core", met: 3.5, default_reps: 15, default_sets: 3, is_static: false },
  { slug: "bicycle-crunch", name: "Bicycle Crunch", category: "core", met: 4.5, default_reps: 16, default_sets: 3, is_static: false },
  { slug: "russian-twist", name: "Russian Twist", category: "core", met: 4.0, default_reps: 16, default_sets: 3, is_static: false },
  { slug: "leg-raise", name: "Leg Raise", category: "core", met: 4.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "flutter-kicks", name: "Flutter Kicks", category: "core", met: 4.5, default_reps: 20, default_sets: 3, is_static: false },
  { slug: "shoulder-tap", name: "High Plank Shoulder Tap", category: "core", met: 4.5, default_reps: 16, default_sets: 3, is_static: false },
  { slug: "bird-dog", name: "Bird-Dog", category: "back", met: 3.5, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "superman", name: "Superman", category: "back", met: 3.5, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "shoulder-press", name: "Overhead Press", category: "shoulders", met: 4.5, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "bicep-curl", name: "Bicep Curl", category: "arms", met: 3.5, default_reps: 12, default_sets: 3, is_static: false },
  { slug: "tricep-dip", name: "Tricep Dip", category: "arms", met: 5.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "diamond-pushup", name: "Diamond Push-Up", category: "arms", met: 8.0, default_reps: 8, default_sets: 3, is_static: false },
  { slug: "jumping-jack", name: "Jumping Jack", category: "cardio", met: 8.0, default_reps: 20, default_sets: 3, is_static: false },
  { slug: "high-knees", name: "High Knees", category: "cardio", met: 9.0, default_reps: 30, default_sets: 3, is_static: false },
  { slug: "burpee", name: "Burpee", category: "cardio", met: 10.0, default_reps: 10, default_sets: 3, is_static: false },
  { slug: "mountain-climber", name: "Mountain Climber", category: "cardio", met: 8.5, default_reps: 30, default_sets: 3, is_static: false },
  { slug: "skater-jumps", name: "Skater Jumps", category: "cardio", met: 8.0, default_reps: 16, default_sets: 3, is_static: false },
];

interface GenerateInput {
  kind: ProgramKind;
  goal?: Goal;
  conditionSlug?: ConditionSlug;
  minutesPerDay: number;
  weightKg: number;
  pool: ExercisePoolItem[];
}

export function generateProgram(input: GenerateInput): PlannedDay[] {
  const { kind, goal, conditionSlug, minutesPerDay, weightKg, pool: inputPool } = input;
  const pool = inputPool && inputPool.length >= 8 ? inputPool : DEFAULT_EXERCISES_POOL;

  // Pregnancy = prescribed plan. Ignore minutesPerDay and rotation entirely.
  if (kind === "condition" && conditionSlug === "pregnancy") {
    return buildPrenatalProgram(weightKg, pool);
  }

  const targetSeconds = minutesPerDay * 60;
  const days: PlannedDay[] = [];

  let allowedPool = pool;
  let rotation: string[][];

  if (kind === "condition" && conditionSlug) {
    const safeCats = CONDITION_SAFE_CATEGORIES[conditionSlug] ?? ["core", "legs"];
    const blocked = new Set(CONDITION_BLOCKED_SLUGS[conditionSlug] ?? []);
    allowedPool = pool.filter((e) => safeCats.includes(e.category) && !blocked.has(e.slug));
    rotation = [
      safeCats.slice(0, 2),
      [safeCats[0], safeCats[safeCats.length - 1]],
      safeCats.slice(0, 3),
    ];
  } else {
    rotation = BEGINNER_ROTATION[goal ?? "general-fitness"];
  }

  for (let day = 1; day <= 30; day++) {
    // Rest day every 7th day
    if (day % 7 === 0) {
      days.push({ day_num: day, is_rest: true, exercises: [], est_kcal: 0, est_minutes: 0 });
      continue;
    }

    const wantedCats = rotation[(day - 1) % rotation.length];

    // Day-based pool offset so every single day features different exercise combinations!
    const dayOffset = (day * 3 + (goal === "lose-weight" ? 1 : goal === "build-strength" ? 2 : 0)) % allowedPool.length;
    const rotatedPool = [
      ...allowedPool.slice(dayOffset),
      ...allowedPool.slice(0, dayOffset),
    ];

    const candidates = pickPool(rotatedPool, wantedCats, new Set());
    if (candidates.length === 0) {
      days.push({ day_num: day, is_rest: true, exercises: [], est_kcal: 0, est_minutes: 0 });
      continue;
    }

    // Fit exercises to match target duration (e.g., 30 minutes)
    const chosen: PlannedExercise[] = [];
    let usedSeconds = 0;
    const week = Math.ceil(day / 7);
    const setBonus = kind === "condition" ? 0 : Math.min(1, Math.floor((day - 1) / 5));

    for (const ex of candidates) {
      const sets = Math.max(2, (ex.default_sets ?? 3) + setBonus);
      const reps = ex.is_static ? 30 : ex.default_reps;
      const secs = exerciseSeconds(ex, sets, reps);

      // Fill until target duration is met (allowing up to 1.15x target duration)
      if (usedSeconds + secs > targetSeconds * 1.15 && chosen.length >= 3) break;

      const cals = kcal(ex.met, weightKg, secs);
      chosen.push({
        slug: ex.slug,
        name: ex.name,
        category: ex.category,
        sets,
        reps,
        is_static: ex.is_static,
        est_seconds: Math.round(secs),
        est_kcal: Math.round(cals * 10) / 10,
      });
      usedSeconds += secs;

      if (chosen.length >= 8) break;
    }

    const totalKcal = chosen.reduce((s, e) => s + e.est_kcal, 0);
    days.push({
      day_num: day,
      is_rest: false,
      exercises: chosen,
      est_kcal: Math.round(totalKcal * 10) / 10,
      est_minutes: Math.max(10, Math.round(usedSeconds / 60)),
    });
  }

  return days;
}
