"use client";

import { useSyncExternalStore } from "react";
import { store } from "./store";
import type { HedonistDB } from "./types";

/** Whole local database. Returns an empty DB during SSR and before hydration. */
export function useDB(): HedonistDB {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

const noop = () => () => {};
/** true once running in the browser (after hydration). */
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function useStoreError() {
  return useSyncExternalStore(store.subscribe, store.getError, () => null);
}

// ---------- Current time (client only, ticks every minute) ----------
let nowCache: Date | null = null;
const nowListeners = new Set<() => void>();
let nowTimer: ReturnType<typeof setInterval> | undefined;

function subscribeNow(fn: () => void) {
  nowListeners.add(fn);
  if (!nowTimer) {
    nowTimer = setInterval(() => {
      nowCache = new Date();
      nowListeners.forEach((l) => l());
    }, 60_000);
  }
  return () => {
    nowListeners.delete(fn);
    if (!nowListeners.size && nowTimer) {
      clearInterval(nowTimer);
      nowTimer = undefined;
    }
  };
}

/** Current time in the browser; null during prerender/SSR (time must never be baked into static HTML). */
export function useNow(): Date | null {
  return useSyncExternalStore(
    subscribeNow,
    () => (nowCache ??= new Date()),
    () => null,
  );
}
