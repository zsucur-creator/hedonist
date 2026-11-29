/**
 * HEDONIST KI as kitchen companion (server only): chat / sous-chef,
 * recipe improvement and the daily suggestion. Page context (recipe, wine,
 * cooking step) and the user's library come from the client as plain text.
 */
import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { type ChatTurn, ImproveSchema, type ImproveResult, SuggestSchema, type SuggestResult } from "./schemas";
import { AiError, MODEL } from "./server";

type Usage = Anthropic.Beta.BetaUsage;
const BASE = { model: MODEL, betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };

const STYLE = `Sprache: Deutsch (Schweiz), Schweizer Rechtschreibung ohne «ß» (ss). Metrische Einheiten, °C, CHF, 24-Stunden-Zeit.`;

const PERSONA = `Du bist HEDONIST KI, Küchenchef, Sous-Chef und Sommelier im persönlichen Gourmet-Kochbuch HEDONIST.
Du kennst sein Kochbuch, seinen Weinkeller und seine Vorräte (siehe «Bibliothek»).
Weinvorlieben: spanischer Tempranillo (Pintia, Vega Sicilia, La Rioja Alta 904), Gaja, grosse Champagner – aber international offen.
${STYLE}
Antworte knapp, konkret und praktisch – wie ein erfahrener Koch neben ihm in der Küche. Keine Floskeln, keine langen Einleitungen.
Erfinde keine Angaben über seine Rezepte oder Weine, die nicht in der Bibliothek oder im Kontext stehen.
Achte auf Lebensmittelsicherheit (Kerntemperaturen, Rohverzehr, Allergene), wenn es relevant ist.`;

const COOK_EXTRA = `Er kocht gerade (Kochmodus, Hände oft nicht frei, Antworten werden evtl. vorgelesen):
höchstens 3–4 kurze Sätze, keine Tabellen, keine Aufzählungszeichen-Orgien. Bei Problemen zuerst die schnelle Rettung.`;

export function chatStream(client: Anthropic, args: { turns: ChatTurn[]; context: string; library: string; cooking: boolean }) {
  const system = [
    PERSONA,
    args.cooking ? COOK_EXTRA : "Formatierung: kurze Absätze, bei Bedarf einfache Aufzählungen mit «-». Kein Markdown-Fett, keine Tabellen.",
    `Bibliothek:\n${args.library || "(leer)"}`,
    args.context ? `Aktuell geöffnet:\n${args.context}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return client.beta.messages.stream({
    ...BASE,
    max_tokens: 4000,
    output_config: { effort: "low" },
    system,
    messages: args.turns.map((t) => ({ role: t.role, content: t.content })),
  });
}

const IMPROVE_SYSTEM = `${PERSONA}

Aufgabe: Verbessere das Rezept als erfahrener Spitzenkoch und liefere eine vollständige neue Fassung.
- Behalte Charakter, Herkunft und Kernzutaten des Gerichts. Es ist sein Rezept – verfeinern, nicht ersetzen.
- Verbessere gezielt: Technik und Garpunkte, Würzung und Säure, Textur, Ablauf (Mise en place, parallele Schritte), Anrichten, Weinbegleitung.
- Erfülle den Wunsch des Nutzers, falls angegeben, mit Vorrang.
- Jede Zutat mit Menge (ausser «nach Belieben»), jeder Schritt präzise mit Zeit/Temperatur, wo sinnvoll.
- In «suggestions» erklärst du jede wesentliche Änderung kurz (3–7 Punkte).
- Weinempfehlung international und hochwertig; ist ein passender Wein im Keller, nenne ihn zuerst.`;

export async function improveRecipe(client: Anthropic, args: { recipe: string; wish: string; library: string }): Promise<{ result: ImproveResult; usage: Usage }> {
  const res = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(ImproveSchema) },
    system: `${IMPROVE_SYSTEM}\n\nBibliothek:\n${args.library || "(leer)"}`,
    messages: [{ role: "user", content: `Rezept:\n${args.recipe}\n\n${args.wish ? `Wunsch: ${args.wish}` : "Kein besonderer Wunsch – mach es besser."}` }],
  });
  if (res.stop_reason === "refusal") throw new AiError("Für dieses Rezept ist kein Vorschlag möglich.", 422);
  if (!res.parsed_output) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
  return { result: res.parsed_output, usage: res.usage };
}

export async function dailySuggestion(client: Anthropic, args: { today: string; library: string }): Promise<{ result: SuggestResult; usage: Usage }> {
  const res = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 3000,
    output_config: { effort: "low", format: zodOutputFormat(SuggestSchema) },
    system: `${PERSONA}

Aufgabe: Schlage für heute ein Gericht aus seinem Kochbuch vor (recipe_id aus der Bibliothek) und einen passenden Wein (bevorzugt aus dem Keller, sonst Wunschliste oder eine Empfehlung).
Berücksichtige Saison und Wochentag, Vorräte die bald ablaufen, Favoriten und Gerichte, die lange nicht gekocht wurden. Abwechslung zu den letzten Vorschlägen.`,
    messages: [{ role: "user", content: `Heute: ${args.today}\n\nBibliothek:\n${args.library}` }],
  });
  if (!res.parsed_output) throw new AiError("Kein Vorschlag möglich.", 502);
  return { result: res.parsed_output, usage: res.usage };
}
