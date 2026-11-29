"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { applyTheme, THEME_KEY, type ThemePref } from "@/lib/theme";
import { cn } from "@/lib/utils";

const listeners = new Set<() => void>();
function read(): ThemePref {
  try {
    return (localStorage.getItem(THEME_KEY) as ThemePref) || "system";
  } catch {
    return "system";
  }
}

export function useTheme() {
  const pref = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    read,
    () => "system" as ThemePref,
  );

  // Follow OS changes while on «system».
  useEffect(() => {
    if (pref !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [pref]);

  const setPref = useCallback((p: ThemePref) => {
    try {
      localStorage.setItem(THEME_KEY, p);
    } catch {}
    applyTheme(p);
    listeners.forEach((l) => l());
  }, []);

  return { pref, setPref };
}

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Hell", icon: Sun },
  { value: "dark", label: "Dunkel", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

export function ThemeSwitch({ compact = false }: { compact?: boolean }) {
  const { pref, setPref } = useTheme();
  return (
    <div role="radiogroup" aria-label="Darstellung" className="inline-flex rounded-md border border-line p-0.5">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          title={label}
          onClick={() => setPref(value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] text-muted transition-colors",
            pref === value && "bg-sunken text-foreground",
          )}
        >
          <Icon className="size-3.5" />
          {!compact && label}
          {compact && <span className="sr-only">{label}</span>}
        </button>
      ))}
    </div>
  );
}
