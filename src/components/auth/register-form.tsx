"use client";

import type React from "react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { authErrorMessage } from "@/lib/auth/errors";
import { supabase } from "@/lib/supabase/client";

export function RegisterForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    const password = String(form.get("password"));
    if (password !== String(form.get("password2"))) {
      setError("Die Passwörter stimmen nicht überein.");
      return;
    }
    setPending(true);
    const { data, error } = await supabase().auth.signUp({
      email: String(form.get("email")).trim(),
      password,
    });
    if (error) {
      setError(authErrorMessage(error.message));
      setPending(false);
      return;
    }
    // Supabase returns a user without identities when the e-mail is taken.
    if (data.user && data.user.identities?.length === 0) {
      setError("Für diese E-Mail-Adresse besteht bereits ein Konto.");
      setPending(false);
      return;
    }
    // Full load after the session changed (fresh cookies for the proxy, clean client state).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Zugang beantragen</p>
      <h1 className="display mt-2 text-5xl">Registrieren</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        HEDONIST ist eine private Anwendung. Nach der Registrierung wird dein Zugang vom Administrator geprüft und freigeschaltet. Der Administrator kann die Inhalte aller Mitglieder einsehen.
      </p>
      <form onSubmit={(e) => void onSubmit(e)} className="mt-8 flex flex-col gap-4">
        <Field label="E-Mail">
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Passwort" hint="Mindestens 10 Zeichen, mit Buchstaben und Zahlen.">
          <Input name="password" type="password" autoComplete="new-password" minLength={10} required />
        </Field>
        <Field label="Passwort wiederholen">
          <Input name="password2" type="password" autoComplete="new-password" minLength={10} required />
        </Field>
        {error && <FormMessage>{error}</FormMessage>}
        <Button type="submit" size="lg" disabled={pending} className="mt-2">
          {pending ? "Wird gesendet …" : "Zugang beantragen"}
        </Button>
      </form>
      <p className="mt-6 text-[13.5px] text-muted">
        Bereits registriert?{" "}
        <Link href="/login" className="text-accent-ink hover:underline">
          Anmelden
        </Link>
      </p>
    </div>
  );
}
