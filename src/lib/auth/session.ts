"use client";

import { useSyncExternalStore } from "react";
import { supabase } from "@/lib/supabase/client";

export type AccessStatus = "pending" | "approved" | "rejected";
export type Role = "member" | "admin";

export type Session =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "error"; message: string }
  | { status: "signedIn"; userId: string; email: string; access: AccessStatus; role: Role };

let state: Session = { status: "loading" };
const listeners = new Set<() => void>();
let started = false;

function set(next: Session) {
  state = next;
  listeners.forEach((l) => l());
}

async function resolve(userId: string | undefined, email: string | undefined) {
  if (!userId) return set({ status: "signedOut" });
  const { data, error } = await supabase().from("profiles").select("status, role").eq("id", userId).maybeSingle();
  if (error) return set({ status: "error", message: error.message });
  set({
    status: "signedIn",
    userId,
    email: email ?? "",
    access: (data?.status as AccessStatus) ?? "pending",
    role: (data?.role as Role) ?? "member",
  });
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const sb = supabase();
  void sb.auth.getUser().then(({ data }) => resolve(data.user?.id, data.user?.email));
  sb.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT") set({ status: "signedOut" });
    else if (event === "SIGNED_IN" || event === "USER_UPDATED") {
      // Defer: Supabase recommends not awaiting inside the callback.
      setTimeout(() => void resolve(session?.user.id, session?.user.email), 0);
    }
  });
}

export function useSession(): Session {
  return useSyncExternalStore(
    (fn) => {
      start();
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
    () => ({ status: "loading" }) as Session,
  );
}

/** Re-reads the profile (e.g. after an admin approved this user). */
export function refreshSession() {
  void supabase()
    .auth.getUser()
    .then(({ data }) => resolve(data.user?.id, data.user?.email));
}

export async function signOut() {
  await supabase().auth.signOut();
  // Full reload clears all in-memory user data (intentional, not a client navigation).
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/login";
}
