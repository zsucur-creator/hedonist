"use client";

import { Clock, LogOut, ShieldX } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/field";
import { refreshSession, signOut, useSession } from "@/lib/auth/session";
import { store } from "@/lib/data/store";
import { Wordmark } from "./wordmark";

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col px-5 py-8 md:px-10">
      <Wordmark withClaim />
      <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center py-12">{children}</main>
    </div>
  );
}

/**
 * Shows the app only to approved users. Pending/rejected users get a
 * status page. (The database enforces the same rule via RLS.)
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session.status === "signedIn" && session.access === "approved") store.ensureLoaded(session.userId);
    if (session.status === "signedOut") router.replace("/login");
  }, [session, router]);

  if (session.status === "loading" || session.status === "signedOut") {
    return (
      <Centered>
        <p className="eyebrow animate-pulse">Wird geladen …</p>
      </Centered>
    );
  }
  if (session.status === "error") {
    return (
      <Centered>
        <FormMessage>Verbindung zur Datenbank fehlgeschlagen: {session.message}</FormMessage>
        <Button variant="outline" className="mt-4 self-start" onClick={() => window.location.reload()}>
          Erneut versuchen
        </Button>
      </Centered>
    );
  }
  if (session.access !== "approved") {
    const rejected = session.access === "rejected";
    const Icon = rejected ? ShieldX : Clock;
    return (
      <Centered>
        <div className="animate-fade-up">
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <Icon className="size-5" strokeWidth={1.6} />
          </span>
          <h1 className="display mt-5 text-5xl">{rejected ? "Kein Zugang" : "Wartet auf Freigabe"}</h1>
          <p className="mt-4 text-[14.5px] leading-relaxed text-muted">
            {rejected
              ? "Dein Zugang zu HEDONIST wurde nicht freigegeben."
              : `Dein Konto (${session.email}) ist registriert. Sobald der Administrator deinen Zugang freigibt, kannst du HEDONIST nutzen.`}
          </p>
          <div className="mt-8 flex flex-wrap gap-2">
            {!rejected && <Button onClick={refreshSession}>Status prüfen</Button>}
            <Button variant="outline" onClick={() => void signOut()}>
              <LogOut /> Abmelden
            </Button>
          </div>
        </div>
      </Centered>
    );
  }
  return <>{children}</>;
}
