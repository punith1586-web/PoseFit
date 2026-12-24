export interface ExerciseSafetyResult {
  isRestricted: boolean;
  severity: "safe" | "caution" | "restricted";
  reason: string;
  badge: string;
  matchedConditions: string[];
}

export interface ExerciseData {
  slug: string;
  name: string;
  category: string;
  target_muscles?: string[];
}

export function evaluateExerciseSafety(
  exercise: ExerciseData,
  presetConditions: string[] = [],
  customNotes: string = ""
): ExerciseSafetyResult {
  const cat = (exercise.category || "").toLowerCase();
  const slug = (exercise.slug || "").toLowerCase();
  const muscles = (exercise.target_muscles || []).map((m) => m.toLowerCase());

  const allNotes = (customNotes + " " + presetConditions.join(" ")).toLowerCase();

  const isLegCondition =
    presetConditions.includes("knee") ||
    allNotes.includes("leg") ||
    allNotes.includes("knee") ||
    allNotes.includes("ankle") ||
    allNotes.includes("thigh") ||
    allNotes.includes("calf") ||
    allNotes.includes("hamstring") ||
    allNotes.includes("quad") ||
    allNotes.includes("hip") ||
    allNotes.includes("fracture") ||
    allNotes.includes("sprain");

  const isBackCondition =
    presetConditions.includes("back") ||
    allNotes.includes("back") ||
    allNotes.includes("spine") ||
    allNotes.includes("lumbar") ||
    allNotes.includes("disc");

  const isShoulderArmCondition =
    presetConditions.includes("shoulder") ||
    allNotes.includes("shoulder") ||
    allNotes.includes("wrist") ||
    allNotes.includes("arm") ||
    allNotes.includes("elbow") ||
    allNotes.includes("rotator");

  const isCardioHypertensionCondition =
    presetConditions.includes("hypertension") ||
    presetConditions.includes("pregnancy") ||
    allNotes.includes("heart") ||
    allNotes.includes("pressure") ||
    allNotes.includes("cardiac") ||
    allNotes.includes("pregnancy");

  const matchedConditions: string[] = [];

  // --- 1. LEG & LOWER BODY EXERCISES ---
  const isLowerBodyExercise =
    cat === "legs" ||
    muscles.some((m) => ["quads", "glutes", "hamstrings", "calves", "legs"].includes(m)) ||
    ["squat", "lunge", "reverse-lunge", "high-knees", "jumping-jack", "squat-jump", "calf-raise", "wall-sit", "skater-jumps"].includes(slug);

  if (isLegCondition && isLowerBodyExercise) {
    matchedConditions.push("Leg / Knee / Joint Sensitivity");
    return {
      isRestricted: true,
      severity: "restricted",
      reason: `You have reported a leg or knee health condition (${customNotes || "knee/leg sensitivity"}). Performing ${exercise.name} carries a high risk of aggravating your injury.`,
      badge: "Restricted: Leg/Knee Risk",
      matchedConditions,
    };
  }

  // --- 2. BACK & SPINE EXERCISES ---
  const isBackStrainingExercise =
    cat === "back" ||
    muscles.some((m) => ["back", "lower back", "spine"].includes(m)) ||
    ["superman", "russian-twist", "deadlift", "burpee"].includes(slug);

  if (isBackCondition && isBackStrainingExercise) {
    matchedConditions.push("Back / Spine Sensitivity");
    return {
      isRestricted: true,
      severity: "restricted",
      reason: `You have reported a back or lumbar condition. ${exercise.name} puts high strain on your spine and lower back.`,
      badge: "Restricted: Back Strain Risk",
      matchedConditions,
    };
  }

  // --- 3. SHOULDER & WRIST EXERCISES ---
  const isUpperPushingExercise =
    cat === "shoulders" ||
    cat === "chest" ||
    ["shoulder-press", "pushup", "diamond-pushup", "tricep-dip", "shoulder-tap"].includes(slug);

  if (isShoulderArmCondition && isUpperPushingExercise) {
    matchedConditions.push("Shoulder / Arm / Joint Sensitivity");
    return {
      isRestricted: true,
      severity: "restricted",
      reason: `You have reported a shoulder or arm condition. ${exercise.name} places bodyweight load on your upper body joints.`,
      badge: "Restricted: Shoulder/Arm Risk",
      matchedConditions,
    };
  }

  // --- 4. HYPERTENSION / PREGNANCY CARDIO EXERCISES ---
  const isHighImpactCardio =
    cat === "cardio" || ["burpee", "jumping-jack", "high-knees", "squat-jump", "mountain-climber"].includes(slug);

  if (isCardioHypertensionCondition && isHighImpactCardio) {
    matchedConditions.push("Hypertension / High-Impact Warning");
    return {
      isRestricted: true,
      severity: "caution",
      reason: `High-impact exercise (${exercise.name}) causes rapid heart rate spikes. Perform with extreme caution or low intensity.`,
      badge: "Caution: High Impact",
      matchedConditions,
    };
  }

  return {
    isRestricted: false,
    severity: "safe",
    reason: "Safe for your current health profile.",
    badge: "Safe Exercise",
    matchedConditions: [],
  };
}
