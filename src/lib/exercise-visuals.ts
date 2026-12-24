import {
  Dumbbell,
  Footprints,
  StretchHorizontal,
  ArrowUpFromLine,
  Zap,
  Activity,
  Flame,
  Target,
  Waves,
  Mountain,
  Anchor,
  Timer,
  MoveHorizontal,
  Minus,
  Bike,
  RotateCw,
  Plane,
  ChevronsUp,
  TrendingDown,
  Rocket,
  MoveUp,
  ArrowDownLeft,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import imgSquat from "@/assets/ex-squat.jpg";
import imgPushup from "@/assets/ex-pushup.jpg";
import imgLunge from "@/assets/ex-lunge.jpg";
import imgPlank from "@/assets/ex-plank.jpg";
import imgShoulder from "@/assets/ex-shoulder-press.jpg";
import imgBicep from "@/assets/ex-bicep-curl.jpg";
import imgJack from "@/assets/ex-jumping-jack.jpg";
import imgKnees from "@/assets/ex-high-knees.jpg";
import imgBurpee from "@/assets/ex-burpee.jpg";
import imgMountain from "@/assets/ex-mountain-climber.jpg";
import imgGlute from "@/assets/ex-glute-bridge.jpg";
import imgWall from "@/assets/ex-wall-sit.jpg";
import imgSidePlank from "@/assets/ex-side-plank.jpg";
import imgCrunch from "@/assets/ex-crunch.jpg";
import imgBicycle from "@/assets/ex-bicycle-crunch.jpg";
import imgRussian from "@/assets/ex-russian-twist.jpg";
import imgSuperman from "@/assets/ex-superman.jpg";
import imgCalf from "@/assets/ex-calf-raise.jpg";
import imgDip from "@/assets/ex-tricep-dip.jpg";
import imgSquatJump from "@/assets/ex-squat-jump.jpg";
import imgLegRaise from "@/assets/ex-leg-raise.jpg";
import imgReverseLunge from "@/assets/ex-reverse-lunge.jpg";
import imgFallback from "@/assets/hero-full-body.jpg";

import demoSquat from "@/assets/demo-squat.mp4";
import demoPushup from "@/assets/demo-pushup.mp4";
import demoLunge from "@/assets/demo-lunge.mp4";
import demoPlank from "@/assets/demo-plank.mp4";
import demoShoulder from "@/assets/demo-shoulder-press.mp4";
import demoBicep from "@/assets/demo-bicep-curl.mp4";
import demoJack from "@/assets/demo-jumping-jack.mp4";
import demoKnees from "@/assets/demo-high-knees.mp4";
import demoBurpee from "@/assets/demo-burpee.mp4";
import demoMountain from "@/assets/demo-mountain-climber.mp4";
import demoGlute from "@/assets/demo-glute-bridge.mp4";
import demoWall from "@/assets/demo-wall-sit.mp4";
import demoSidePlank from "@/assets/demo-side-plank.mp4";
import demoCrunch from "@/assets/demo-crunch.mp4";
import demoBicycle from "@/assets/demo-bicycle-crunch.mp4";
import demoRussian from "@/assets/demo-russian-twist.mp4";
import demoSuperman from "@/assets/demo-superman.mp4";
import demoCalf from "@/assets/demo-calf-raise.mp4";
import demoDip from "@/assets/demo-tricep-dip.mp4";
import demoSquatJump from "@/assets/demo-squat-jump.mp4";
import demoLegRaise from "@/assets/demo-leg-raise.mp4";
import demoReverseLunge from "@/assets/demo-reverse-lunge.mp4";

export type ExerciseVisual = {
  Icon: LucideIcon;
  gradient: string;
  tint: string;
  image: string;
  video?: string;
};

const VIDEO_BY_SLUG: Record<string, string> = {
  squat: demoSquat,
  pushup: demoPushup,
  lunge: demoLunge,
  plank: demoPlank,
  "shoulder-press": demoShoulder,
  "bicep-curl": demoBicep,
  "jumping-jack": demoJack,
  "high-knees": demoKnees,
  burpee: demoBurpee,
  "mountain-climber": demoMountain,
  "glute-bridge": demoGlute,
  "wall-sit": demoWall,
  "side-plank": demoSidePlank,
  crunch: demoCrunch,
  "bicycle-crunch": demoBicycle,
  "russian-twist": demoRussian,
  superman: demoSuperman,
  "calf-raise": demoCalf,
  "tricep-dip": demoDip,
  "squat-jump": demoSquatJump,
  "leg-raise": demoLegRaise,
  "reverse-lunge": demoReverseLunge,
  "sumo-squat": demoSquat,
  "diamond-pushup": demoPushup,
  "skater-jumps": demoSquatJump,
  "flutter-kicks": demoLegRaise,
  "shoulder-tap": demoMountain,
  "bird-dog": demoSuperman,
};

const BY_SLUG: Record<string, ExerciseVisual> = {
  squat:              { Icon: ArrowUpFromLine,   gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgSquat },
  pushup:             { Icon: Dumbbell,          gradient: "bg-[image:var(--gradient-chest)]",     tint: "bg-fuchsia-500/15", image: imgPushup },
  lunge:              { Icon: Footprints,        gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgLunge },
  plank:              { Icon: StretchHorizontal, gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgPlank },
  "shoulder-press":   { Icon: ArrowUpFromLine,   gradient: "bg-[image:var(--gradient-shoulders)]", tint: "bg-sky-500/15",     image: imgShoulder },
  "bicep-curl":       { Icon: Dumbbell,          gradient: "bg-[image:var(--gradient-arms)]",      tint: "bg-amber-500/15",   image: imgBicep },
  "jumping-jack":     { Icon: Zap,               gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgJack },
  "high-knees":       { Icon: Activity,          gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgKnees },
  burpee:             { Icon: Rocket,            gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgBurpee },
  "mountain-climber": { Icon: Mountain,          gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgMountain },
  "glute-bridge":     { Icon: ChevronsUp,        gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgGlute },
  "wall-sit":         { Icon: Timer,             gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgWall },
  "side-plank":       { Icon: MoveHorizontal,    gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgSidePlank },
  crunch:             { Icon: Minus,             gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgCrunch },
  "bicycle-crunch":   { Icon: Bike,              gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgBicycle },
  "russian-twist":    { Icon: RotateCw,          gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgRussian },
  superman:           { Icon: Plane,             gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgSuperman },
  "calf-raise":       { Icon: MoveUp,            gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgCalf },
  "tricep-dip":       { Icon: TrendingDown,      gradient: "bg-[image:var(--gradient-arms)]",      tint: "bg-amber-500/15",   image: imgDip },
  "squat-jump":       { Icon: Zap,               gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgSquatJump },
  "leg-raise":        { Icon: Waves,             gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgLegRaise },
  "reverse-lunge":    { Icon: ArrowDownLeft,     gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgReverseLunge },
  "sumo-squat":       { Icon: ArrowUpFromLine,   gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgSquat },
  "diamond-pushup":   { Icon: Dumbbell,          gradient: "bg-[image:var(--gradient-chest)]",     tint: "bg-fuchsia-500/15", image: imgPushup },
  "skater-jumps":     { Icon: Zap,               gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgSquatJump },
  "flutter-kicks":    { Icon: Waves,             gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgLegRaise },
  "shoulder-tap":     { Icon: StretchHorizontal, gradient: "bg-[image:var(--gradient-shoulders)]", tint: "bg-sky-500/15",     image: imgPlank },
  "bird-dog":         { Icon: Anchor,            gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgSuperman },
};

const BY_CATEGORY: Record<string, ExerciseVisual> = {
  legs:      { Icon: Footprints,        gradient: "bg-[image:var(--gradient-legs)]",      tint: "bg-emerald-500/15", image: imgSquat },
  chest:     { Icon: Dumbbell,          gradient: "bg-[image:var(--gradient-chest)]",     tint: "bg-fuchsia-500/15", image: imgPushup },
  arms:      { Icon: Dumbbell,          gradient: "bg-[image:var(--gradient-arms)]",      tint: "bg-amber-500/15",   image: imgBicep },
  shoulders: { Icon: ArrowUpFromLine,   gradient: "bg-[image:var(--gradient-shoulders)]", tint: "bg-sky-500/15",     image: imgShoulder },
  core:      { Icon: StretchHorizontal, gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgPlank },
  cardio:    { Icon: Flame,             gradient: "bg-[image:var(--gradient-cardio)]",    tint: "bg-orange-500/15",  image: imgJack },
  back:      { Icon: Anchor,            gradient: "bg-[image:var(--gradient-core)]",      tint: "bg-rose-500/15",    image: imgSuperman },
};

export function visualFor(slug: string, category?: string): ExerciseVisual {
  const base =
    BY_SLUG[slug] ??
    (category ? BY_CATEGORY[category.toLowerCase()] : undefined) ??
    { Icon: Target, gradient: "bg-gradient-primary", tint: "bg-primary/15", image: imgFallback };
  const video = VIDEO_BY_SLUG[slug];
  return video ? { ...base, video } : base;
}

