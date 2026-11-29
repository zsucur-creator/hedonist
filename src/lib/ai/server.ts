/**
 * Server-only helpers for HEDONIST KI (Claude API).
 * - The Anthropic API key and the Supabase secret key exist only on the server.
 * - Every request is authenticated (Supabase session cookie) and limited to
 *   approved accounts.
 * - Usage is logged in public.ai_usage and checked against the monthly budget.
 */
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export const MODEL = "claude-opus-5-5";

/** USD per million tokens (claude-opus-5-5) and per web search, for the budget estimate. */
const PRICE = { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5, search: 0.01 };
/** Rough conversion for the budget check (budget is stored in CHF). */
const USD_TO_CHF = 0.9;

export class AiError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new AiError("HEDONIST KI ist noch nicht eingerichtet: Der Claude-API-Schlüssel fehlt auf dem Server.", 503);
  }
  return new Anthropic();
}

export function serviceClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new AiError("Serverkonfiguration unvollständig (Supabase).", 503);
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
}

/** Signed-in, approved user or an AiError. */
export async function requireUser(request: NextRequest) {
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => request.cookies.getAll(), setAll: () => {} },
  });
  const { data } = await sb.auth.getUser();
  if (!data.user) throw new AiError("Nicht angemeldet.", 401);
  const { data: profile } = await sb.from("profiles").select("status, ai_monthly_budget_chf").eq("id", data.user.id).maybeSingle();
  if (profile?.status !== "approved") throw new AiError("Kein freigegebener Zugang.", 403);
  return { userId: data.user.id, budgetChf: Number(profile.ai_monthly_budget_chf ?? 10) };
}

/** Throws when this month's estimated spend has reached the budget. */
export async function checkBudget(userId: string, budgetChf: number) {
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const { data, error } = await serviceClient().from("ai_usage").select("cost_usd_estimate").eq("user_id", userId).gte("created_at", start.toISOString());
  if (error) throw new AiError(`Budgetprüfung fehlgeschlagen: ${error.message}`, 500);
  const spentChf = (data ?? []).reduce((s, r) => s + Number(r.cost_usd_estimate), 0) * USD_TO_CHF;
  if (spentChf >= budgetChf) {
    throw new AiError(`Das Monatsbudget für HEDONIST KI (CHF ${budgetChf.toFixed(2)}) ist aufgebraucht. Es lässt sich in den Einstellungen anpassen.`, 402);
  }
  return spentChf;
}

type Usage = {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  server_tool_use?: { web_search_requests?: number | null } | null;
};

export function estimateUsd(u: Usage) {
  const searches = u.server_tool_use?.web_search_requests ?? 0;
  return (
    (u.input_tokens * PRICE.input + u.output_tokens * PRICE.output + (u.cache_read_input_tokens ?? 0) * PRICE.cacheRead + (u.cache_creation_input_tokens ?? 0) * PRICE.cacheWrite) / 1e6 +
    searches * PRICE.search
  );
}

export async function logUsage(userId: string, feature: string, usages: Usage[]) {
  const input = usages.reduce((s, u) => s + u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0), 0);
  const output = usages.reduce((s, u) => s + u.output_tokens, 0);
  const cost = usages.reduce((s, u) => s + estimateUsd(u), 0);
  await serviceClient().from("ai_usage").insert({ user_id: userId, feature, model: MODEL, input_tokens: input, output_tokens: output, cost_usd_estimate: cost });
  return cost;
}

/** Reads and validates the uploaded image (JPEG/PNG/WebP, base64, max ~5 MB). */
export async function readImage(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { image?: string; mediaType?: string; hint?: string } | null;
  const mediaType = body?.mediaType;
  if (!body?.image || !mediaType || !["image/jpeg", "image/png", "image/webp"].includes(mediaType)) {
    throw new AiError("Bitte ein Foto (JPEG, PNG oder WebP) senden.");
  }
  if (body.image.length > 7_000_000) throw new AiError("Das Foto ist zu gross.");
  return { data: body.image, mediaType: mediaType as "image/jpeg" | "image/png" | "image/webp", hint: (body.hint ?? "").slice(0, 500) };
}

export function errorResponse(e: unknown) {
  if (e instanceof AiError) return Response.json({ error: e.message }, { status: e.status });
  if (e instanceof Anthropic.RateLimitError) return Response.json({ error: "HEDONIST KI ist gerade ausgelastet. Bitte in einer Minute erneut versuchen." }, { status: 429 });
  if (e instanceof Anthropic.AuthenticationError) return Response.json({ error: "Der Claude-API-Schlüssel ist ungültig." }, { status: 503 });
  if (e instanceof Anthropic.APIError) return Response.json({ error: `Claude-API-Fehler (${e.status}).` }, { status: 502 });
  console.error(e);
  return Response.json({ error: "Unerwarteter Fehler." }, { status: 500 });
}
