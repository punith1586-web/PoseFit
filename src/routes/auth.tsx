import { createFileRoute, useNavigate, Navigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Sparkles, Zap, Eye, EyeOff } from "lucide-react";
import posefitLogo from "@/assets/posefit-mark.png";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in — PoseFit" },
      { name: "description", content: "Sign in to PoseFit with Email & Password for real-time AI posture coaching." },
    ],
  }),
  component: AuthPage,
});

function parseErrorMessage(err: unknown): string {
  if (!err) return "An error occurred during authentication.";
  console.error("[Supabase Auth Error Raw]:", err);

  if (typeof err === "string" && err.trim()) {
    const s = err.trim();
    if (s.toLowerCase().includes("failed to fetch") || s.toLowerCase().includes("networkerror")) {
      return "Network connection error. Please check your internet connection.";
    }
    if (s.toLowerCase().includes("already registered") || s.toLowerCase().includes("already exists")) {
      return "An account with this email address already exists. Please switch to Sign In.";
    }
    return s;
  }

  if (typeof err === "object" && err !== null) {
    const e = err as Record<string, unknown>;

    const msg =
      (typeof e.message === "string" && e.message) ||
      (typeof e.error_description === "string" && e.error_description) ||
      (typeof (e.error as any)?.message === "string" && (e.error as any).message) ||
      (typeof e.error === "string" && e.error) ||
      (typeof e.msg === "string" && e.msg) ||
      "";

    if (
      msg &&
      msg.trim() &&
      !msg.includes("AuthRetryableFetchError") &&
      msg !== "{}" &&
      msg !== "[object Object]"
    ) {
      const cleanMsg = msg.trim();
      if (cleanMsg.toLowerCase().includes("failed to fetch") || cleanMsg.toLowerCase().includes("networkerror")) {
        return "Network connection error. Please check your internet connection and try again.";
      }
      if (cleanMsg.toLowerCase().includes("already registered") || cleanMsg.toLowerCase().includes("already exists")) {
        return "An account with this email address already exists. Please switch to Sign In.";
      }
      if (cleanMsg.toLowerCase().includes("confirmation email") || cleanMsg.toLowerCase().includes("sending email")) {
        return "Account created! Check your inbox for a confirmation email before signing in.";
      }
      return cleanMsg;
    }

    if (e.name === "AuthRetryableFetchError") {
      return "Network connection error. Please check your internet connection or try again in a moment.";
    }
    if (e.status === 400 || e.code === "invalid_credentials") {
      return "Incorrect email or password. Please check your details.";
    }
    if (e.status === 422) {
      return "Unable to process account creation. Please check your email and password format.";
    }
    if (e.status === 429) {
      return "Email rate limit exceeded. Please wait 60 seconds before trying again.";
    }
  }

  return "Network connection error. Please check your internet connection and try again.";
}

function AuthPage() {
  const navigate = useNavigate();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");

  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [alreadyIn, setAlreadyIn] = useState(false);

  useEffect(() => {
    supabase.auth
      .getUser()
      .then(({ data }) => {
        setAlreadyIn(!!data?.user);
        setChecking(false);
      })
      .catch((err) => {
        console.warn("Auth check error:", err);
        setChecking(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        navigate({ to: "/dashboard" });
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      toast.error("Please enter your email and password.");
      return;
    }
    setLoading(true);

    try {
      if (mode === "signup") {
        if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
          toast.error("Password needs 8+ characters, one uppercase letter and one number");
          setLoading(false);
          return;
        }

        // 1. Create account with Supabase
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { display_name: name || cleanEmail.split("@")[0] },
          },
        });

        // 2. Direct session created
        if (signUpData?.session) {
          toast.success("Welcome to PoseFit! Account created successfully.");
          navigate({ to: "/onboarding" });
          return;
        }

        // 3. Fallback direct sign-in for existing account or email confirmation pending
        const { data: signInData } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (signInData?.session) {
          toast.success("Welcome back! Signed in successfully.");
          navigate({ to: "/onboarding" });
          return;
        }

        // 4. Handle sign up errors (e.g. user already exists or rate limit)
        if (signUpError) {
          const rawErr = String(signUpError?.message || signUpError || "").toLowerCase();
          if (rawErr.includes("already registered") || rawErr.includes("already exists") || rawErr.includes("user_already_exists")) {
            toast.info("Account already exists with this email address. Switching to Sign In.");
            setMode("signin");
            setLoading(false);
            return;
          }
          throw signUpError;
        }

        // 5. User created in Supabase (Confirmation email sent)
        if (signUpData?.user) {
          toast.success(`Account created! A confirmation email was sent to ${cleanEmail}. Please check your inbox or sign in.`);
          setMode("signin");
          return;
        }

        toast.success("Account created successfully!");
        navigate({ to: "/onboarding" });
      } else {
        // Direct Sign In for existing users
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) throw signInError;

        toast.success("Signed in successfully!");
        navigate({ to: "/dashboard" });
      }
    } catch (err: unknown) {
      const msg = parseErrorMessage(err);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }
  if (alreadyIn) return <Navigate to="/dashboard" />;

  return (
    <div className="relative min-h-screen overflow-hidden flex items-center justify-center px-4 py-10">
      <div className="pointer-events-none absolute inset-0 grid-bg opacity-40" />
      <div className="pointer-events-none absolute -top-32 -left-24 h-80 w-80 rounded-full bg-primary/40 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-chart-2/30 blur-3xl" />

      <div className="relative w-full max-w-sm space-y-6">
        <div className="text-center space-y-3">
          <img
            src={posefitLogo}
            alt="PoseFit — AI Fitness Trainer"
            className="mx-auto w-56 h-auto rounded-[30px] overflow-hidden drop-shadow-[0_10px_30px_rgba(163,230,53,0.35)]"
          />
          <p className="text-sm text-muted-foreground mt-1">AI form coach for every rep</p>
          <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" /> Real-time posture read
            <span className="opacity-30">·</span>
            <Zap className="h-3 w-3 text-primary" /> Voice cues
          </div>
        </div>

        <div className="surface-card p-5 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-2 text-xs font-semibold">
              {(["signin", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-2 rounded-full transition-all ${
                    mode === m
                      ? "bg-gradient-primary text-primary-foreground font-bold shadow-md"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "signin" ? "Sign in" : "Sign up"}
                </button>
              ))}
            </div>

            {mode === "signup" && (
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs uppercase tracking-wider text-muted-foreground">
                  Full Name
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="h-11"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs uppercase tracking-wider text-muted-foreground">
                Email Address
              </Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@posefit.app"
                className="h-11"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs uppercase tracking-wider text-muted-foreground">
                Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={mode === "signup" ? 8 : 6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="h-11 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-gradient-primary text-primary-foreground glow-primary font-display font-bold text-sm"
            >
              {loading ? "Authenticating…" : mode === "signup" ? "Create Account" : "Sign In"}
            </Button>
          </form>
        </div>

        <p className="text-center text-[11px] text-muted-foreground">
          By continuing, you accept camera access for on-device pose analysis.
        </p>
      </div>
    </div>
  );
}
