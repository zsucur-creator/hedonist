"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { authErrorMessage } from "@/lib/auth/errors";
import { supabase } from "@/lib/supabase/client";

export default function UpdatePasswordPage() {
  const [ready, setReady] = useState<"checking" | "ok" | "invalid">("checking");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const sb = supabase();
    const code = new URLSearchParams(window.location.search).get("code");
    const check = async () => {
      if (code) {
        const { error } = await sb.auth.exchangeCodeForSession(code);
        if (error) {
          const { data } = await sb.auth.getSession();
          if (!data.session) return setReady("invalid");
        }
      }
      const { data } = await sb.auth.getSession();
      setReady(data.session ? "ok" : "invalid");
    };
    void check();
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    const password = String(form.get("password"));
    if (password !== String(form.get("password2"))) return setError("Die Passwörter stimmen nicht überein.");
    setPending(true);
    const { error } = await supabase().auth.updateUser({ password });
    if (error) {
      setError(authErrorMessage(error.message));
      setPending(false);
      return;
    }
    // Full load after the session changed (fresh cookies for the proxy, clean client state).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Passwort</p>
      <h1 className="display mt-2 text-5xl">Neues Passwort</h1>
      {ready === "checking" && <p className="mt-6 text-[14px] text-muted">Link wird geprüft …</p>}
      {ready === "invalid" && (
        <div className="mt-6">
          <FormMessage>
            Der Link ist ungültig oder abgelaufen. Bitte fordere einen neuen an und öffne ihn im selben Browser.
          </FormMessage>
          <a href="/forgot-password" className="mt-4 inline-block text-[13.5px] text-accent-ink hover:underline">
            Neuen Link anfordern
          </a>
        </div>
      )}
      {ready === "ok" && (
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 flex flex-col gap-4">
          <Field label="Neues Passwort" hint="Mindestens 10 Zeichen, mit Buchstaben und Zahlen.">
            <Input name="password" type="password" autoComplete="new-password" minLength={10} required autoFocus />
          </Field>
          <Field label="Passwort wiederholen">
            <Input name="password2" type="password" autoComplete="new-password" minLength={10} required />
          </Field>
          {error && <FormMessage>{error}</FormMessage>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Speichern …" : "Passwort speichern"}
          </Button>
        </form>
      )}
    </div>
  );
}
