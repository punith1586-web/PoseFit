# PoseFit — Real-Time AI Form Coach

PoseFit is a cross-platform web and Android fitness application that performs **on-device pose estimation**, **real-time posture correction**, and **automated repetition counting** directly through a device camera. Built with React, TypeScript, MediaPipe PoseLandmarker, Supabase, and Capacitor, it pairs live biomechanical feedback and voice coaching with health-aware workout programming and session analytics.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Problem Statement](#problem-statement)
- [Proposed Solution](#proposed-solution)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Database Schema](#database-schema)
- [Installation and Execution](#installation-and-execution)
- [Android APK Build](#android-apk-build)
- [Project Structure](#project-structure)
- [Screenshots](#screenshots)
- [Current Limitations](#current-limitations)
- [Future Enhancements](#future-enhancements)

---

## Project Overview

PoseFit runs computer-vision inference entirely on the client device (`@mediapipe/tasks-vision`), evaluating 33 body landmarks per video frame without uploading raw camera video to a server. Users authenticate via Supabase, complete an onboarding profile with optional health conditions, browse a 28-exercise catalog with demonstration videos, execute live camera-guided workouts with real-time skeleton overlays and voice cues, follow 30-day adaptive workout plans, and export PDF progress reports.

---

## Problem Statement

People exercising at home or without a trainer face several common issues:

- **Lack of real-time form feedback:** Without visual or audio coaching, posture faults (shallow depth, knee cave, hip sag, forward lean, improper alignment) often go unnoticed until discomfort or injury occurs.
- **Inaccurate manual rep tracking:** Counting reps manually distracts from tempo and form, and does not distinguish complete, controlled repetitions from rushed or incomplete ones.
- **Generic workout routines:** Static workout lists rarely filter out high-impact, supine, or joint-loading exercises for users managing knee, back, shoulder, hypertension, or pregnancy-related considerations.
- **Privacy concerns:** Server-side video analysis introduces latency, bandwidth cost, and privacy trade-offs when sending camera feeds over the network.

---

## Proposed Solution

PoseFit addresses these challenges through a client-first architecture:

1. **On-device 33-point pose tracking** via MediaPipe `PoseLandmarker` in `VIDEO` mode, keeping raw video frames local to the user's browser or Android WebView.
2. **Deterministic biomechanical analysis engine** (`src/lib/pose/exercises.ts`) combining Exponential Moving Average (EMA) landmark smoothing, joint-angle calculations, hysteresis-based phase state machines, consecutive-frame confirmation, half-rep fault detection, and bad-rep rejection.
3. **Real-time visual and voice coaching** rendering skeleton/fault overlays on an HTML5 `<canvas>` alongside priority-queued voice cues via Capacitor Text-to-Speech (Android) and the Web Speech API (browser fallback).
4. **Health-condition safety layer** adjusting form tolerances/fault suppression during live tracking and flagging or restricting contraindicated exercises across the catalog and 30-day program generator.
5. **Cloud persistence with Row Level Security (RLS)** powered by Supabase Auth and PostgreSQL across 10 normalized tables.

---

## Key Features

- **Real-Time Posture Analysis & Rep Counting (28 Exercises)**
  - Categories: `Legs`, `Chest`, `Core`, `Back`, `Shoulders`, `Arms`, and `Cardio`.
  - Dynamic rep-based movements (e.g., Bodyweight Squat, Push-Up, Forward/Reverse Lunge, Sumo Squat, Calf Raise, Glute Bridge, Squat Jump, Crunch, Bicycle Crunch, Russian Twist, Leg Raise, Flutter Kicks, High Plank Shoulder Tap, Bird-Dog, Superman, Overhead Press, Bicep Curl, Tricep Dip, Diamond Push-Up, Jumping Jack, High Knees, Burpee, Mountain Climber, Skater Jumps).
  - Isometric time-based holds: `Plank`, `Side Plank`, and `Wall Sit`.
  - Frame-edge visibility checks, EMA smoothing (`alpha = 0.55`), hysteresis thresholds, consecutive-frame confirmation, half-rep fault alerts during descent, and automatic rejection of sustained poor-form reps.
- **Cross-Platform Voice Coach (`src/lib/pose/voice.ts`)**
  - Short actionable fault cues mapped to biomechanical fault codes (e.g., `"Push knees out!"`, `"Chest up, back straight!"`, `"Go deeper!"`).
  - Smart rep milestone callouts (first rep, halfway, final rep, and countdown).
  - Uses `@capacitor-community/text-to-speech` (`playback` audio category) on Android and Web Speech API with a periodic keep-alive on web browsers.
- **Health-Condition Safety Evaluation (`src/lib/healthSafety.ts`)**
  - Supports preset conditions (`knee`, `back`, `shoulder`, `hypertension`, `pregnancy`) and free-text custom injury notes.
  - Flags exercises as `safe`, `caution`, or `restricted` in the UI and suppresses/adjusts non-applicable fault penalties during analysis.
- **30-Day Adaptive Program Generator (`src/lib/program/generate.ts`)**
  - Beginner tracks (`lose-weight`, `build-strength`, `general-fitness`) and condition-safe tracks (including a dedicated prenatal cycle with capped MET estimates and excluded supine/prone/plyometric exercises).
  - Sequential day unlocking persisted in Supabase (`user_programs`, `program_days`).
- **Interactive Exercise Library & Bundled Media**
  - Reference images and looping demonstration videos (`src/assets/ex-*.jpg`, `src/assets/demo-*.mp4`) bundled for fast playback.
- **In-App Fitness & Nutrition Assistant (`src/components/AIChatBot.tsx`)**
  - Rule-based interactive assistant using the user's profile metrics (`weight_kg`, `height_cm`, `fitness_level`, `conditions`) to compute Mifflin-St Jeor BMR/TDEE estimates, macro splits, vegetarian/non-vegetarian meal templates, and form/joint-care tips.
- **Analytics, Achievements & PDF Export**
  - Workout history list and per-session detail view showing individual rep form scores and recorded fault codes.
  - 14-day repetition bar chart (`recharts`), lifetime form average, total reps, calories, workouts, and minutes.
  - Unlockable achievement badges (`first-workout`, `ten-workouts`, `hundred-reps`, `perfect-form`).
  - Client-side PDF progress report generation via `jsPDF` with browser download on web and a custom Android MediaStore plugin (`NativePdfDownloaderPlugin.java`) on mobile.
- **Android Packaging via Capacitor 8**
  - Native Android shell with camera/internet/storage permissions, hardware back-button handling, and native PDF saving to the device `Downloads` folder.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend & UI** | React 19, TypeScript 5.8, Vite 8, Tailwind CSS 4, shadcn/ui (Radix UI primitives), Lucide Icons |
| **Routing & State** | TanStack Router (file-based routing with auto code splitting), TanStack React Query, Zustand, React Hook Form, Zod |
| **Computer Vision / AI** | MediaPipe Tasks Vision (`@mediapipe/tasks-vision` `0.10.35`, `PoseLandmarker` lite float16 model), custom geometric angle & state-machine analyzers |
| **Voice / Audio** | `@capacitor-community/text-to-speech`, Web Speech API (`speechSynthesis`) |
| **Charts & Reports** | Recharts, jsPDF |
| **Backend & Database** | Supabase Auth, PostgreSQL (with Row Level Security & triggers), `@supabase/supabase-js` |
| **Mobile Runtime** | Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`, `@capacitor/browser`, `@capacitor/filesystem`, `@capacitor/share`), custom Java `NativePdfDownloaderPlugin` |
| **Code Quality & Tooling** | ESLint 9, TypeScript ESLint, Prettier, npm |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Client App (Web SPA / Capacitor Android)"]
        Cam["Device Camera Stream"] --> MP["MediaPipe PoseLandmarker\n(33 Landmarks · VIDEO Mode)"]
        MP --> Smooth["EMA Smoothing &\nVisibility Checks"]
        Smooth --> Engine["Exercise Analyzer Engine\n(src/lib/pose/exercises.ts)"]
        Engine --> UI["HTML5 Canvas Skeleton &\nFault Highlight Overlay"]
        Engine --> TTS["Voice Coach\n(Capacitor TTS / Web Speech)"]
        Engine --> Batch["Zod-Validated Rep Batch\n(session.functions.ts)"]
        UI --> PDF["PDF Report Generator\n(jsPDF / NativePdfDownloaderPlugin)"]
    end

    subgraph Cloud["Supabase Backend"]
        Auth["Supabase Auth"]
        DB["PostgreSQL Database\n(10 Tables · RLS Policies)"]
        Auth --> DB
    end

    Client <--> Auth
    Batch --> DB
    Client <-->|"TanStack Query\n(queries.ts)"| DB
```

### Key Architectural Highlights

- **Pure, DOM-free core logic:** Both the pose analyzer (`src/lib/pose/exercises.ts`) and 30-day program generator (`src/lib/program/generate.ts`) are written as pure TypeScript modules with no DOM or network dependencies, isolating domain logic from React UI components.
- **Zero-server video processing:** Raw video never leaves the device; only structured session summaries and rep metrics (`rep_number`, `form_score`, `faults`, timestamp) are persisted to Supabase.
- **Zod-validated persistence wrappers:** `src/lib/session.functions.ts` validates session creation, rep batches, workout completion, profile updates, and settings before writing to PostgreSQL.
- **Graceful offline catalog fallback:** `src/lib/queries.ts` includes `DEFAULT_EXERCISES` definitions so the exercise catalog remains browsable if the database query returns empty.

---

## Database Schema

All SQL migrations are located in `supabase/migrations/`. Every user-owned table enables **Row Level Security (RLS)** scoped to `auth.uid()`.

| Table | Purpose |
| --- | --- |
| `profiles` | User display name, age, sex, height, weight, fitness level, and onboarding state |
| `user_roles` | Role mapping (`admin`, `user`) with `has_role` helper function |
| `health_conditions` | User-selected condition flags (`knee`, `back`, `shoulder`, `hypertension`, `pregnancy`, `none`) and optional notes |
| `exercises` | Public exercise catalog (seeded in initial migration) |
| `sessions` | Workout sessions (duration, total reps, average form score, calories, status) |
| `rep_events` | Per-rep log entries linked to `sessions` (`rep_number`, `form_score`, `faults`) |
| `achievements` | Unlocked badge records per user |
| `user_settings` | Persisted voice toggle, voice rate, units, and preferred camera facing |
| `user_programs` | Active/historical 30-day user programs |
| `program_days` | Per-day exercise JSON plans, estimates, completion timestamps, and `completed_indices` |

An `on_auth_user_created` database trigger automatically creates default rows in `profiles`, `user_settings`, and `user_roles` when a new user signs up.

---

## Installation and Execution

### Prerequisites

- **Node.js 20+** and **npm**
- A **Supabase** project (free tier works)

### 1. Clone the repository

```bash
git clone https://github.com/punith1586-web/PoseFit.git
cd PoseFit
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your Supabase project credentials (`Supabase Dashboard -> Settings -> API`):

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Required variables:

```env
VITE_SUPABASE_URL="https://your-project-ref.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-supabase-anon-publishable-key"
VITE_SUPABASE_PROJECT_ID="your-project-ref"

# Optional: displayed in the Help & Feedback dialog on the Profile screen
VITE_SUPPORT_EMAIL="support@posefit.example"
```

### 4. Apply Supabase database migrations

Run the SQL files inside `supabase/migrations/` in chronological order via the Supabase SQL Editor or the Supabase CLI (`supabase db push`):

1. `20260703170101_337830c3-9d8d-4062-95cf-34ce6afe92dc.sql`
2. `20260703170150_b8aaa245-8e2f-4d49-bd4c-90b7767a6d3a.sql`
3. `20260703193814_c92dc75a-48f3-42d8-b779-00fac0630522.sql`
4. `20260703195121_2ac33b6b-d30a-487c-9daa-0a389144857f.sql`
5. `20260703195609_5b440388-fa17-44b7-8e3e-9858909fdc36.sql`

> **Note:** The initial migration seeds 8 core exercises into `public.exercises`. The app also defines all 28 exercises in `src/lib/queries.ts` (`DEFAULT_EXERCISES`) and merges any missing slugs at runtime.

### 5. Run locally

```bash
npm run dev
```

The app runs on `http://localhost:8080`. Camera access works on `localhost` or over HTTPS.

### 6. Production build

```bash
npm run build
npm run preview
```

---

## Android APK Build

See [BUILD_APK.md](BUILD_APK.md) for instructions on syncing `dist/` into the included Capacitor Android project (`android/`) and building a debug or release APK via Gradle.

---

## Project Structure

```text
PoseFit/
├── android/                          # Capacitor Android native shell & custom plugins
│   ├── app/src/main/java/app/lovable/posefit/
│   │   ├── MainActivity.java
│   │   └── NativePdfDownloaderPlugin.java
│   └── ...
├── docs/
│   └── screenshots/
│       └── posefit-auth.png          # Authentication screen screenshot
├── icons/                            # PWA icon assets (48px - 512px WebP)
├── public/
│   ├── icon-512.png
│   └── manifest.webmanifest          # Web app manifest
├── src/
│   ├── assets/                       # Active exercise photos (22), demo videos (22), logo & fallback
│   ├── components/
│   │   ├── ui/                       # shadcn/ui (Radix) primitives
│   │   ├── AIChatBot.tsx             # Rule-based fitness & nutrition assistant
│   │   ├── AppShell.tsx              # Mobile-first layout & bottom navigation
│   │   ├── ProgramSetupDialog.tsx    # Program configuration modal
│   │   ├── ProgressReportDialog.tsx  # PDF progress report preview & export
│   │   ├── ThirtyDayBeginnerChallenge.tsx
│   │   └── WorkoutSession.tsx        # Camera loop, MediaPipe inference, canvas overlay & TTS
│   ├── hooks/
│   │   └── use-mobile.tsx
│   ├── integrations/
│   │   └── supabase/                 # Client proxy initialization & generated DB types
│   ├── lib/
│   │   ├── pose/
│   │   │   ├── exercises.ts          # 28 pure biomechanical analyzers & rep state machine
│   │   │   ├── mediapipe.ts          # PoseLandmarker loader & lifecycle management
│   │   │   └── voice.ts              # Cross-platform TTS engine & fault cue library
│   │   ├── program/
│   │   │   └── generate.ts           # Pure 30-day workout program generator
│   │   ├── achievements.ts
│   │   ├── exercise-visuals.ts       # Static mapping from exercise slug to icons/images/videos
│   │   ├── healthSafety.ts           # Health-condition exercise restriction evaluator
│   │   ├── local-prefs.ts            # LocalStorage workout preferences hook
│   │   ├── logoData.ts               # Inline data URI logo fallback
│   │   ├── lovable-error-reporting.ts
│   │   ├── pdfDownloader.ts          # Web & Android MediaStore PDF saver
│   │   ├── programs.functions.ts     # Supabase CRUD wrappers for 30-day programs
│   │   ├── queries.ts                # TanStack Query options & DEFAULT_EXERCISES catalog
│   │   ├── session.functions.ts      # Zod-validated Supabase wrappers for sessions/reps/profile
│   │   └── utils.ts
│   ├── routes/
│   │   ├── __root.tsx                # Root route, 404 & error boundary
│   │   ├── index.tsx                 # Auth gate & splash loader
│   │   ├── auth.tsx                  # Email/password Sign In & Sign Up screen
│   │   └── _authenticated/           # Protected app routes (dashboard, exercises, workout,
│   │                                 #   history, progress, program, profile, settings,
│   │                                 #   onboarding, achievements)
│   ├── main.tsx                      # App entrypoint, QueryClient, Router & Android back handler
│   ├── routeTree.gen.ts              # Auto-generated TanStack Router tree
│   └── styles.css                    # Tailwind CSS 4 theme & custom utilities
├── supabase/
│   └── migrations/                   # 5 PostgreSQL schema, RLS, trigger & seed migrations
├── .env.example                      # Safe environment variable template
├── .gitignore
├── BUILD_APK.md                      # Android APK build instructions
├── capacitor.config.ts
├── components.json
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

---

## Screenshots

### Authentication Screen

Verified from the live local dev build (`http://127.0.0.1:8080/auth`):

![PoseFit Sign In Screen](docs/screenshots/posefit-auth.png)

> Additional authenticated views (Dashboard, Live Camera Workout Session, Exercise Library, 30-Day Program, Progress Analytics) require a connected Supabase project and, for live pose tracking, a device webcam.

---

## Current Limitations

- **External CDN dependency for pose model:** `src/lib/pose/mediapipe.ts` fetches the MediaPipe WASM runtime from `cdn.jsdelivr.net` and the `pose_landmarker_lite` float16 model from `storage.googleapis.com` on first workout launch; initial pose detection requires internet access.
- **Rule-based in-app chat assistant:** `AIChatBot.tsx` uses deterministic keyword matching and Mifflin-St Jeor formulas rather than a generative LLM API.
- **2D single-camera angle sensitivity:** Posture analysis depends on camera placement (e.g., front-facing vs. side-on) and adequate full-body visibility/lighting.
- **Supabase required for account workflows:** Authentication, onboarding, workout history, and 30-day programs depend on a live Supabase backend.
- **Bundled media repository size:** The 22 statically imported `.mp4` exercise demonstration videos account for most of the repository size (~45 MB).
- **No automated test suite yet:** There are currently no unit or end-to-end tests configured in `package.json`.
- **Pre-existing strict TypeScript warnings:** `npm run build` succeeds cleanly via Vite, while running `npx tsc --noEmit` currently reports strict-mode typing mismatches in `session.functions.ts`, `dashboard.tsx`, `exercises.index.tsx`, and `history.$sessionId.tsx`.

---

## Future Enhancements

- Bundle MediaPipe WASM and model assets locally for fully offline first-time workout detection.
- Resolve strict TypeScript diagnostics (`npx tsc --noEmit`) across Supabase query return types and null guards.
- Add unit tests (e.g., Vitest) for the pure biomechanical analyzer state machines (`src/lib/pose/exercises.ts`), health safety evaluator (`src/lib/healthSafety.ts`), and program generator (`src/lib/program/generate.ts`).
- Add a GitHub Actions CI workflow for linting, type-checking, tests, and production builds.
- Move exercise demonstration videos to object storage/CDN with lazy loading to shrink initial repository and APK sizes.
- Add optional multi-angle camera calibration hints and lighting/framing readiness indicators before countdown starts.
- Optionally integrate an LLM backend (via Supabase Edge Functions) to upgrade the rule-based fitness assistant while keeping API keys server-side.
