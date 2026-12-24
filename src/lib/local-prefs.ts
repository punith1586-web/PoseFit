import { useCallback, useEffect, useState } from "react";

export type LocalPrefs = {
  countdown: 0 | 3 | 5 | 10;
  showSkeleton: boolean;
  haptics: boolean;
  keepAwake: boolean;
  mirror: boolean;
  restSeconds: number;
  hideBackground: boolean;
};

const DEFAULTS: LocalPrefs = {
  countdown: 3,
  showSkeleton: true,
  haptics: true,
  keepAwake: true,
  mirror: true,
  restSeconds: 30,
  hideBackground: false,
};

const KEY = "posefit.prefs.v1";

function read(): LocalPrefs {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<LocalPrefs>) };
  } catch {
    return DEFAULTS;
  }
}

export function getLocalPrefs(): LocalPrefs {
  return read();
}

export function useLocalPrefs(): [LocalPrefs, (patch: Partial<LocalPrefs>) => void] {
  const [prefs, setPrefs] = useState<LocalPrefs>(DEFAULTS);
  useEffect(() => {
    setPrefs(read());
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setPrefs(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const update = useCallback((patch: Partial<LocalPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);
  return [prefs, update];
}
