import { Link, useRouter } from "@tanstack/react-router";
import { Home, Search, Timer, ClipboardList, User } from "lucide-react";
import { useRef, useLayoutEffect, useEffect, type ReactNode } from "react";

const tabs = [
  { to: "/dashboard", label: "Home", Icon: Home },
  { to: "/exercises", label: "Explore", Icon: Search },
  { to: "/history", label: "History", Icon: Timer },
  { to: "/progress", label: "Progress", Icon: ClipboardList },
  { to: "/profile", label: "Profile", Icon: User },
] as const;

interface AppShellProps {
  children: ReactNode;
  hideNav?: boolean;
}

export function AppShell({ children, hideNav = false }: AppShellProps) {
  const router = useRouter();
  const path = router.state.location.pathname;
  const mainRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    // Synchronously reset scroll before paint
    if (mainRef.current) mainRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [path]);

  // Multi-stage scroll lock — fires at rAF, 80ms, and 280ms to beat:
  // 1. Child useEffect scroll calls (rAF)
  // 2. Android WebView input auto-focus scroll (80ms)
  // 3. Late-rendering content reflow shifts (280ms)
  useEffect(() => {
    const resetAll = () => {
      if (mainRef.current) mainRef.current.scrollTop = 0;
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      // Blur any auto-focused input to prevent WebView from re-scrolling
      const active = document.activeElement as HTMLElement | null;
      if (active && (active.tagName === "INPUT" || active.tagName === "TEXTAREA")) {
        active.blur();
      }
    };

    const id1 = requestAnimationFrame(resetAll);
    const id2 = setTimeout(resetAll, 80);
    const id3 = setTimeout(resetAll, 280);

    return () => {
      cancelAnimationFrame(id1);
      clearTimeout(id2);
      clearTimeout(id3);
    };
  }, [path]);

  return (
    <div className="flex flex-col h-dvh w-full overflow-hidden bg-[oklch(0.14_0.005_240)] text-foreground">
      {/* Background container */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 grid-bg opacity-60" />
      </div>

      {/*
        Scrollable content wrapper.
        We use flex-1 and overflow-y-auto to contain the scroll within the app viewport.
        The bottom padding is explicitly controlled via CSS variables/env for mobile.
      */}
      <main ref={mainRef} className="flex-1 overflow-y-auto overscroll-y-contain z-10 w-full max-w-md mx-auto">
        <div className="pb-[calc(80px+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </main>

      {/* Fixed Bottom Navigation */}
      {!hideNav && <BottomNav />}
    </div>
  );
}

function BottomNav() {
  const router = useRouter();
  const path = router.state.location.pathname;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-2 pointer-events-none">
      <div
        className="mx-auto max-w-md rounded-2xl border border-white/10 bg-black/80 backdrop-blur-2xl shadow-2xl pointer-events-auto transition-transform duration-300 active:scale-[0.99]"
      >
        <ul className="flex items-center justify-between px-6 py-3">
          {tabs.map(({ to, label, Icon }) => {
            const active = path === to || (to !== "/dashboard" && path.startsWith(to));
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-label={label}
                  className="group relative flex flex-col items-center gap-1.5 p-1"
                >
                  <Icon
                    className={`h-[24px] w-[24px] transition-all duration-300 ease-out ${
                      active ? "text-primary scale-110 -translate-y-0.5" : "text-white/40 hover:text-white/70"
                    }`}
                    strokeWidth={active ? 2.5 : 2}
                  />
                  {active && (
                    <span className="absolute -bottom-1.5 h-1 w-1 rounded-full bg-primary shadow-[0_0_8px_var(--primary)] animate-in fade-in zoom-in duration-200" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}
