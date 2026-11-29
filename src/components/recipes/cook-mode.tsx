"use client";

import { Check, ChevronLeft, ChevronRight, Pause, Play, Plus, Sparkles, Sun, SunDim, Timer, X } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { EmptyHint } from "@/components/ui/section";
import { openKi, recipeToText, useProvideKiContext } from "@/lib/ai/context";
import { useDB, useStoreState } from "@/lib/data/hooks";
import type { Recipe } from "@/lib/data/types";
import { extractDurations } from "@/lib/recipes/query";
import { scaleFactor, scaleIngredient } from "@/lib/recipes/scale";
import { currentVersion } from "@/lib/recipes/shopping";
import { cn } from "@/lib/utils";
import { servingsText } from "./recipe-card";
import { ServingsStepper } from "./recipe-detail";

// ---------- Timers (persisted, several at once) ----------
interface KitchenTimer {
  id: string;
  label: string;
  total: number; // seconds
  endsAt: number | null; // ms timestamp while running
  remaining: number; // seconds while paused
}
const TIMER_KEY = "hedonist:timers";
const timerListeners = new Set<() => void>();
let timerCache: KitchenTimer[] | null = null;
function readTimers(): KitchenTimer[] {
  if (timerCache) return timerCache;
  try {
    timerCache = JSON.parse(localStorage.getItem(TIMER_KEY) ?? "[]") as KitchenTimer[];
  } catch {
    timerCache = [];
  }
  return timerCache;
}
function writeTimers(t: KitchenTimer[]) {
  timerCache = t;
  try {
    localStorage.setItem(TIMER_KEY, JSON.stringify(t));
  } catch {}
  timerListeners.forEach((l) => l());
}
const EMPTY_TIMERS: KitchenTimer[] = [];
function useTimers() {
  return useSyncExternalStore(
    (fn) => {
      timerListeners.add(fn);
      return () => timerListeners.delete(fn);
    },
    readTimers,
    () => EMPTY_TIMERS,
  );
}
function remainingOf(t: KitchenTimer, now: number) {
  return t.endsAt ? Math.max(0, Math.round((t.endsAt - now) / 1000)) : t.remaining;
}
function fmt(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
function beep() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
    navigator.vibrate?.([300, 150, 300]);
  } catch {}
}

function useTick(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const i = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(i);
  }, [active]);
  return now;
}

function TimerTray() {
  const timers = useTimers();
  const now = useTick(timers.length > 0);
  const rung = useRef(new Set<string>());

  useEffect(() => {
    for (const t of timers) {
      if (t.endsAt && remainingOf(t, now) === 0 && !rung.current.has(t.id)) {
        rung.current.add(t.id);
        beep();
      }
    }
  }, [timers, now]);

  if (!timers.length) return null;
  return (
    <div className="flex flex-wrap gap-2" aria-label="Laufende Timer">
      {timers.map((t) => {
        const rem = remainingOf(t, now);
        const done = rem === 0;
        return (
          <div key={t.id} className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5", done ? "animate-pulse border-danger bg-danger-soft text-danger" : "border-line-strong bg-surface")}>
            <Timer className="size-4" strokeWidth={1.6} />
            <span className="max-w-[10rem] truncate text-[13px]">{t.label}</span>
            <span className="text-[17px] font-medium tabular">{done ? "Fertig" : fmt(rem)}</span>
            {!done && (
              <button
                type="button"
                aria-label={t.endsAt ? "Pausieren" : "Fortsetzen"}
                onClick={() =>
                  writeTimers(timers.map((x) => (x.id !== t.id ? x : x.endsAt ? { ...x, endsAt: null, remaining: rem } : { ...x, endsAt: Date.now() + x.remaining * 1000 })))
                }
              >
                {t.endsAt ? <Pause className="size-4" /> : <Play className="size-4" />}
              </button>
            )}
            <button type="button" aria-label="Timer entfernen" onClick={() => writeTimers(timers.filter((x) => x.id !== t.id))}>
              <X className="size-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

function startTimer(label: string, seconds: number) {
  writeTimers([...readTimers(), { id: crypto.randomUUID(), label, total: seconds, endsAt: Date.now() + seconds * 1000, remaining: seconds }]);
}

// ---------- Screen wake lock ----------
function useWakeLock() {
  const [state, setState] = useState<"on" | "off" | "unsupported">("off");
  const lock = useRef<WakeLockSentinel | null>(null);
  const request = useCallback(async () => {
    if (!("wakeLock" in navigator)) return setState("unsupported");
    try {
      lock.current = await navigator.wakeLock.request("screen");
      setState("on");
      lock.current.addEventListener("release", () => setState("off"));
    } catch {
      setState("off");
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void request();
    const onVis = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      void lock.current?.release();
    };
  }, [request]);
  return { state, request };
}

// ---------- Cook mode ----------
export function CookMode() {
  const { id } = useParams<{ id: string }>();
  const db = useDB();
  const { phase } = useStoreState();
  const recipe = db.recipes.find((r) => r.id === id);
  if (!recipe) return phase === "ready" ? <EmptyHint>Rezept nicht gefunden.</EmptyHint> : <p className="eyebrow animate-pulse">Wird geladen …</p>;
  return <Cook key={recipe.id} recipe={recipe} />;
}

function Cook({ recipe }: { recipe: Recipe }) {
  const params = useSearchParams();
  const version = currentVersion(recipe)!;
  const progressKey = `hedonist:cook:${recipe.id}`;
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(progressKey) ?? "null") as { step: number; done: string[]; ing: string[]; servings: number } | null;
    } catch {
      return null;
    }
  })();
  const [servings, setServings] = useState(Number(params.get("servings")) || saved?.servings || version.servings);
  const [stepIdx, setStepIdx] = useState(saved?.step ?? 0);
  const [done, setDone] = useState<Set<string>>(new Set(saved?.done ?? []));
  const [ingDone, setIngDone] = useState<Set<string>>(new Set(saved?.ing ?? []));
  const [tab, setTab] = useState<"steps" | "ingredients">("steps");
  const [custom, setCustom] = useState("");
  const wake = useWakeLock();

  const steps = version.components.flatMap((c) => c.steps.map((s) => ({ ...s, component: c.name })));
  const factor = scaleFactor(version.servings, servings);
  const step = steps[stepIdx];
  useProvideKiContext({
    label: `Kochmodus: ${recipe.title}`,
    cooking: true,
    text: `${recipeToText(recipe, version, servings)}\n\nAKTUELL: Schritt ${stepIdx + 1} von ${steps.length}${step ? ` (${step.component}): ${step.title}${step.description ? ` – ${step.description}` : ""}` : ""}\nErledigt: ${done.size} Schritte.`,
    prompts: ["Woran erkenne ich, dass dieser Schritt fertig ist?", "Mir fehlt eine Zutat – was kann ich nehmen?", "Etwas ist schiefgelaufen – wie rette ich es?", "Was kann ich parallel vorbereiten?"],
  });

  useEffect(() => {
    try {
      localStorage.setItem(progressKey, JSON.stringify({ step: stepIdx, done: [...done], ing: [...ingDone], servings }));
    } catch {}
  }, [progressKey, stepIdx, done, ingDone, servings]);

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setter(next);
  };

  return (
    <div className="flex min-h-[calc(100dvh-10rem)] flex-col gap-6">
      <header className="flex flex-wrap items-center gap-3">
        <Link href={`/recipes/${recipe.id}`} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong" aria-label="Kochmodus beenden">
          <X className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Kochmodus</p>
          <h1 className="display truncate text-2xl md:text-3xl">{recipe.title}</h1>
        </div>
        <ServingsStepper value={servings} onChange={setServings} recipe={recipe} />
        <button
          type="button"
          onClick={() => openKi()}
          className="inline-flex h-11 items-center gap-1.5 rounded-full bg-inverse px-4 text-[13px] text-on-inverse"
        >
          <Sparkles className="size-4 text-gold" /> Sous-Chef fragen
        </button>
        <button
          type="button"
          onClick={() => void wake.request()}
          title={wake.state === "on" ? "Bildschirm bleibt aktiv" : wake.state === "unsupported" ? "Dieses Gerät unterstützt das Wachhalten nicht" : "Bildschirm wachhalten"}
          className={cn("inline-flex h-11 items-center gap-1.5 rounded-full border px-3 text-[12.5px]", wake.state === "on" ? "border-accent text-accent-ink" : "border-line-strong text-muted")}
        >
          {wake.state === "on" ? <Sun className="size-4" /> : <SunDim className="size-4" />}
          {wake.state === "on" ? "Bildschirm aktiv" : wake.state === "unsupported" ? "Kein Wachhalten" : "Wachhalten"}
        </button>
      </header>

      <TimerTray />

      <div role="tablist" className="flex gap-2 lg:hidden">
        {(
          [
            ["steps", `Schritte (${steps.length})`],
            ["ingredients", "Zutaten"],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("h-12 flex-1 rounded-md border text-[15px]", tab === k ? "border-foreground bg-inverse text-on-inverse" : "border-line-strong")}>
            {label}
          </button>
        ))}
      </div>

      <div className="grid flex-1 gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className={cn("flex flex-col", tab !== "steps" && "max-lg:hidden")}>
          {steps.length === 0 ? (
            <p className="italic text-muted">Für dieses Rezept sind keine Zubereitungsschritte erfasst.</p>
          ) : (
            <>
              <p className="eyebrow">
                Schritt {stepIdx + 1} von {steps.length}
                {version.components.length > 1 ? ` · ${step.component}` : ""}
              </p>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-sunken">
                <div className="h-full bg-gold transition-all" style={{ width: `${(done.size / steps.length) * 100}%` }} />
              </div>
              <p className={cn("mt-8 font-serif text-[1.9rem] leading-snug md:text-[2.6rem]", done.has(step.id) && "text-muted")}>{step.title}</p>
              {step.description && <p className="mt-4 text-xl text-muted">{step.description}</p>}

              {extractDurations(step.title).length > 0 && (
                <div className="mt-8 flex flex-wrap gap-2">
                  {extractDurations(step.title).map((d, i) => (
                    <Button key={i} variant="accent" size="lg" onClick={() => startTimer(`${stepIdx + 1}: ${d.label}`, d.seconds)}>
                      <Timer /> Timer {d.label}
                    </Button>
                  ))}
                </div>
              )}

              <div className="mt-auto flex flex-wrap items-center gap-3 pt-10">
                <Button variant="outline" size="lg" className="h-16 flex-1 text-lg" disabled={stepIdx === 0} onClick={() => setStepIdx((i) => i - 1)}>
                  <ChevronLeft className="size-6!" /> Zurück
                </Button>
                <Button
                  variant={done.has(step.id) ? "outline" : "accent"}
                  size="lg"
                  className="h-16 flex-1 text-lg"
                  onClick={() => {
                    toggle(done, setDone, step.id);
                    if (!done.has(step.id) && stepIdx < steps.length - 1) setStepIdx((i) => i + 1);
                  }}
                >
                  <Check className="size-6!" /> {done.has(step.id) ? "Erledigt" : "Schritt erledigt"}
                </Button>
                <Button variant="outline" size="lg" className="h-16 flex-1 text-lg" disabled={stepIdx >= steps.length - 1} onClick={() => setStepIdx((i) => i + 1)}>
                  Weiter <ChevronRight className="size-6!" />
                </Button>
              </div>
              <div className="mt-6 flex flex-wrap gap-1.5">
                {steps.map((s, i) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStepIdx(i)}
                    aria-label={`Schritt ${i + 1}`}
                    className={cn("size-9 rounded-full border text-[13px] tabular", i === stepIdx ? "border-foreground bg-inverse text-on-inverse" : done.has(s.id) ? "border-accent bg-accent-soft text-accent-ink" : "border-line-strong")}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>

        <aside className={cn("flex flex-col gap-6", tab !== "ingredients" && "max-lg:hidden")}>
          <div>
            <p className="eyebrow mb-3">Zutaten für {servingsText(recipe, servings)}</p>
            <div className="flex flex-col gap-5">
              {version.components.map((c) => (
                <div key={c.id}>
                  {version.components.length > 1 && <p className="mb-1.5 text-[13px] font-medium">{c.name}</p>}
                  <ul className="divide-y divide-line border-y border-line">
                    {c.ingredients.map((i) => {
                      const s = scaleIngredient(i, factor);
                      const d = ingDone.has(i.id);
                      return (
                        <li key={i.id}>
                          <label className="flex cursor-pointer items-baseline gap-3 py-3 text-[17px]">
                            <input type="checkbox" checked={d} onChange={() => toggle(ingDone, setIngDone, i.id)} className="size-5 shrink-0 translate-y-1 accent-[var(--accent-ink)]" />
                            <span className={cn("w-24 shrink-0 text-right tabular", d && "text-muted line-through")}>{s.amountText}</span>
                            <span className={cn(d && "text-muted line-through")}>
                              {i.name}
                              {i.isOptional && <span className="text-[13px] text-muted"> (optional)</span>}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-lg border border-line p-4">
            <p className="eyebrow mb-2">Eigener Timer</p>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const m = Number(custom.replace(",", "."));
                if (m > 0) {
                  startTimer(`${m} min`, Math.round(m * 60));
                  setCustom("");
                }
              }}
            >
              <input inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Minuten" className="h-12 w-28 rounded-md border border-line-strong bg-surface px-3 text-lg" aria-label="Minuten" />
              <Button type="submit" size="lg" variant="outline">
                <Plus /> Starten
              </Button>
            </form>
          </div>
          <button
            type="button"
            className="self-start text-[13px] text-accent-ink underline"
            onClick={() => {
              if (window.confirm("Kochfortschritt zurücksetzen?")) {
                setDone(new Set());
                setIngDone(new Set());
                setStepIdx(0);
              }
            }}
          >
            Fortschritt zurücksetzen
          </button>
        </aside>
      </div>
    </div>
  );
}
