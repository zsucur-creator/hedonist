"use client";

import type React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { authErrorMessage } from "@/lib/auth/errors";
import { supabase } from "@/lib/supabase/client";

export function LoginForm() {
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error } = await supabase().auth.signInWithPassword({
      email: String(form.get("email")).trim(),
      password: String(form.get("password")),
    });
    if (error) {
      setError(authErrorMessage(error.message));
      setPending(false);
      return;
    }
    const next = params.get("next");
    // Full navigation so the proxy sees the fresh session cookie.
     
    window.location.assign(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Willkommen zurück</p>
      <h1 className="display mt-2 text-5xl">Anmelden</h1>
      <form onSubmit={(e) => void onSubmit(e)} className="mt-8 flex flex-col gap-4">
        <Field label="E-Mail">
          <Input name="email" type="email" autoComplete="email" required autoFocus />
        </Field>
        <Field label="Passwort">
          <Input name="password" type="password" autoComplete="current-password" required />
        </Field>
        {error && <FormMessage>{error}</FormMessage>}
        <Button type="submit" size="lg" disabled={pending} className="mt-2">
          {pending ? "Anmelden …" : "Anmelden"}
        </Button>
      </form>
      <div className="mt-6 flex flex-col gap-2 text-[13.5px] text-muted">
        <Link href="/forgot-password" className="text-accent-ink hover:underline">
          Passwort vergessen oder noch keines festgelegt?
        </Link>
        <p>
          Noch kein Zugang?{" "}
          <Link href="/register" className="text-accent-ink hover:underline">
            Zugang beantragen
          </Link>
        </p>
      </div>
    </div>
  );
}
