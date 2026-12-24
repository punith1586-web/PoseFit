// PoseFit Voice Coach — Mobile & Web Universal TTS Engine
// ─────────────────────────────────────────────────────────
// Priority system, Android WebSpeech keep-alive, extended fault library,
// smart rep phrases, and correct audio category for Android/iOS.

import { TextToSpeech } from "@capacitor-community/text-to-speech";

let lastSpokenAt = 0;
let lastMessage = "";
let cachedVoice: SpeechSynthesisVoice | null = null;
let audioUnlocked = false;
let webSpeechKeepaliveTimer: ReturnType<typeof setInterval> | null = null;

function isNativeApp(): boolean {
  return (
    typeof (window as any).Capacitor !== "undefined" &&
    (window as any).Capacitor?.isNativePlatform?.() === true
  );
}

// ── Audio unlock ──────────────────────────────────────────────────────────────
// Must be called from a user-gesture handler (tap / click) before any TTS.
export function unlockAudio() {
  if (audioUnlocked || typeof window === "undefined") return;
  try {
    if (isNativeApp()) {
      // Speak a near-silent word to prime the TTS engine; empty string is ignored by some engines.
      TextToSpeech.speak({
        text: ".",
        lang: "en-US",
        rate: 1.0,
        pitch: 1.0,
        volume: 0.01,
        // "playback" category ensures TTS ducks music and stays audible at all times
        category: "playback",
      }).catch(() => {});
    }
    if ("speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(".");
      u.volume = 0.001;
      window.speechSynthesis.speak(u);
      window.speechSynthesis.resume();
      // Android WebSpeech fix: resume() every 10 s to prevent silent stall
      startWebSpeechKeepalive();
    }
    audioUnlocked = true;
  } catch {
    /* ignore */
  }
}

// ── Android WebSpeech keep-alive ──────────────────────────────────────────────
// Android Chrome's speechSynthesis silently pauses after ~60 s of speech.
// Calling resume() every 10 s keeps it awake without interfering with playback.
function startWebSpeechKeepalive() {
  if (webSpeechKeepaliveTimer || typeof window === "undefined") return;
  webSpeechKeepaliveTimer = setInterval(() => {
    try {
      if ("speechSynthesis" in window && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    } catch { /* ignore */ }
  }, 10_000);
}

// ── Voice selection ───────────────────────────────────────────────────────────
// Prefer high-quality natural English voices; Google TTS > Samantha > any en-US.
function getPreferredVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  if (cachedVoice) return cachedVoice;

  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const preferred =
    // Highest quality: Google-powered neural voices
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Google US English")) ??
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Google")) ??
    // Apple/macOS natural voices
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Samantha")) ??
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Karen")) ??
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Daniel")) ??
    voices.find((v) => v.lang.startsWith("en") && v.name.includes("Natural")) ??
    voices.find((v) => v.lang === "en-US") ??
    voices.find((v) => v.lang.startsWith("en")) ??
    voices[0];

  cachedVoice = preferred ?? null;
  return cachedVoice;
}

if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    cachedVoice = null;
    getPreferredVoice();
  };
}

// ── Fault → Voice Cue library ─────────────────────────────────────────────────
// Short, punchy, actionable cues — max ~6 words each for fast delivery.
const FAULT_VOICE_MAP: Record<string, string> = {
  // Posture / back
  "back-lean":        "Chest up, back straight!",
  "back-arch":        "Flatten your back!",
  "back-round":       "Keep your back flat!",
  "forward-lean":     "Stand tall, shoulders back!",

  // Depth / range of motion
  "shallow":          "Go deeper!",
  "half-rep":         "Full range of motion!",
  "too-fast":         "Slow down the movement!",
  "incomplete":       "Complete the full rep!",

  // Core / hips
  "hip-sag":          "Brace your core, stay straight!",
  "hip-hike":         "Keep hips level!",
  "hip-drop":         "Engage your glutes!",

  // Knees
  "knee-cave":        "Push knees out!",
  "knee-forward":     "Keep knees behind toes!",
  "knee-lock":        "Soft bend in the knees!",

  // Stance / feet
  "narrow-stance":    "Widen your stance!",
  "wide-stance":      "Bring feet closer!",
  "foot-position":    "Check your foot position!",

  // Arms / shoulders
  "not-overhead":     "Extend arms fully overhead!",
  "elbows-flared":    "Tuck your elbows in!",
  "elbow-drop":       "Keep elbows up!",
  "shoulder-shrug":   "Relax your shoulders!",
  "wrist-position":   "Stack wrists over elbows!",

  // Head / neck
  "head-drop":        "Keep your head neutral!",
  "chin-tuck":        "Look slightly forward!",

  // Rep quality
  "bad-rep":          "Fix your form first!",
  "start-position":   "Return to start position!",

  // Camera / visibility
  "edge-contact":     "Step into the frame!",
  "not-visible":      "Step back so I can see you!",
  "partial-visible":  "Show your full body!",

  // Generic fallback
  "poor-form":        "Focus on your form!",
};

export function getVoiceCueForFault(fault: string, fallbackCue?: string): string {
  if (FAULT_VOICE_MAP[fault]) return FAULT_VOICE_MAP[fault];
  if (fallbackCue && fallbackCue.trim()) return fallbackCue;
  return "Fix your form!";
}

// ── Rep count phrases ─────────────────────────────────────────────────────────
// Returns a natural, motivating phrase for each rep count.
export function getRepPhrase(repCount: number, targetReps: number): string {
  const remaining = targetReps - repCount;

  // Milestone callouts
  if (repCount === 1) return "One!";
  if (repCount === targetReps) return `${repCount}! Great set!`;
  if (remaining === 1) return `${repCount}! One more!`;
  if (remaining <= 3) return `${repCount}!`;

  // Midpoint encouragement
  const half = Math.floor(targetReps / 2);
  if (repCount === half) return `${repCount}! Halfway!`;

  // Every 5th rep
  if (repCount % 5 === 0) return `${repCount}!`;

  // Plain count
  return `${repCount}`;
}

// ── Core speak function ───────────────────────────────────────────────────────
export function speak(
  text: string,
  opts: {
    rate?: number;
    minGapMs?: number;
    force?: boolean;
    priority?: boolean;
  } = {}
) {
  if (typeof window === "undefined" || !text.trim()) return;

  const now = performance.now();
  // Increased minimum gap: 1800ms between any two cues prevents overlap/garble.
  const gap = opts.minGapMs ?? 1800;

  if (!opts.force && !opts.priority) {
    if (text === lastMessage && now - lastSpokenAt < gap) return;
    if (now - lastSpokenAt < gap) return;
  }
  // Even priority cues need at least 300ms to avoid back-to-back interrupts
  if (opts.priority && now - lastSpokenAt < 300) return;

  lastSpokenAt = now;
  lastMessage = text;

  // ── 1. Native Mobile (Capacitor TextToSpeech) ──
  if (isNativeApp()) {
    try {
      TextToSpeech.stop().catch(() => {});
      TextToSpeech.speak({
        text,
        lang: "en-US",
        // Clear, punchy rate and elevated pitch so voice cuts through loud music & breathing
        rate: opts.rate ?? 0.96,
        pitch: 1.14,   // Higher pitch significantly increases perceived loudness & intelligibility
        volume: 1.0,   // Full maximum volume
        // "playback" = highest-priority audio category on Android/iOS
        // forces music ducking so voice cue is front and center
        category: "playback",
      }).catch(() => {
        // If Capacitor TTS fails, fall back to WebSpeech
        speakWebSpeech(text, opts);
      });
      return;
    } catch {
      /* fall through to WebSpeech */
    }
  }

  // ── 2. Web Speech API (browser + WebView fallback) ──
  speakWebSpeech(text, opts);
}

function speakWebSpeech(
  text: string,
  opts: { rate?: number; force?: boolean; priority?: boolean }
) {
  if (!("speechSynthesis" in window)) return;
  const synth = window.speechSynthesis;

  if (synth.paused) synth.resume();

  if (opts.priority && synth.speaking) {
    // Cancel only if currently speaking so we don't interrupt silence-gaps
    synth.cancel();
    // Small delay after cancel to avoid the "ghost utterance" Chrome bug
    setTimeout(() => _doSpeak(synth, text, opts), 60);
    return;
  } else if (synth.speaking && !opts.force) {
    // Skip non-priority cues if already speaking (prevents garble/overlap)
    return;
  }

  _doSpeak(synth, text, opts);
}

function _doSpeak(
  synth: SpeechSynthesis,
  text: string,
  opts: { rate?: number }
) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voice = getPreferredVoice();
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 0.96;   // Clear, authoritative pace
    u.pitch = 1.14;               // Higher pitch carries further through noise
    u.volume = 1.0;               // Maximum volume level
    u.lang = "en-US";
    synth.speak(u);
  } catch {
    /* ignore */
  }
}

// ── Silence / stop ────────────────────────────────────────────────────────────
export function silence() {
  if (typeof window === "undefined") return;
  if (isNativeApp()) {
    TextToSpeech.stop().catch(() => {});
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  // Clear keepalive when workout ends
  if (webSpeechKeepaliveTimer) {
    clearInterval(webSpeechKeepaliveTimer);
    webSpeechKeepaliveTimer = null;
  }
}
