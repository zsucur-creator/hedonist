"use client";

import type React from "react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/field";
import { authErrorMessage } from "@/lib/auth/errors";
import { supabase } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [state, setState] = useState<"idle" | "pending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("pending");
    setError(null);
    const { error } = await supabase().auth.resetPasswordForEmail(String(form.get("email")).trim(), {
      redirectTo: `${window.location.origin}/auth/update-password`,
    });
    if (error) {
      setError(authErrorMessage(error.message));
      setState("idle");
      return;
    }
    setState("sent");
  }

  return (
    <div className="animate-fade-up">
      <p className="eyebrow">Passwort</p>
      <h1 className="display mt-2 text-5xl">Passwort festlegen</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        Du erhältst eine E-Mail mit einem Link, über den du ein neues Passwort festlegen kannst. Öffne den Link auf diesem Gerät
        und in diesem Browser.
      </p>
      {state === "sent" ? (
        <div className="mt-8">
          <FormMessage tone="ok">Falls ein Konto existiert, ist die E-Mail unterwegs. Prüfe auch den Spam-Ordner.</FormMessage>
        </div>
      ) : (
        <form onSubmit={(e) => void onSubmit(e)} className="mt-8 flex flex-col gap-4">
          <Field label="E-Mail">
            <Input name="email" type="email" autoComplete="email" required autoFocus />
          </Field>
          {error && <FormMessage>{error}</FormMessage>}
          <Button type="submit" size="lg" disabled={state === "pending"}>
            {state === "pending" ? "Wird gesendet …" : "Link senden"}
          </Button>
        </form>
      )}
      <Link href="/login" className="mt-6 inline-block text-[13.5px] text-accent-ink hover:underline">
        Zurück zur Anmeldung
      </Link>
    </div>
  );
}
