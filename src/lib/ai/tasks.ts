/**
 * HEDONIST KI tasks (server only). Each task takes an image and returns a
 * draft plus the token usage; routes handle auth, budget and logging.
 */
import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod/v4";
import { type PhotoKind, RecipeDraftSchema, type RecipeDraft, WineDraftSchema, type WineResearchResult } from "./schemas";
import { AiError, MODEL } from "./server";

export type Img = { data: string; mediaType: "image/jpeg" | "image/png" | "image/webp"; hint: string };
type Usage = Anthropic.Beta.BetaUsage;

const BASE = { model: MODEL, betas: ["server-side-fallback-2026-07-01"] as Anthropic.Beta.AnthropicBeta[], fallbacks: "default" as const };

const imageBlock = (img: Img) => ({ type: "image" as const, source: { type: "base64" as const, media_type: img.mediaType, data: img.data } });
const hintText = (img: Img) => (img.hint ? `\nHinweis des Nutzers: ${img.hint}` : "");

// ---------------------------------------------------------------------------
// 1. What is on the photo?
// ---------------------------------------------------------------------------

const ClassifySchema = z.object({
  kind: z.enum(["dish", "wine", "recipe_text", "other"]),
  confident: z.boolean().describe("true, wenn die Zuordnung eindeutig ist"),
  label: z.string().describe("Kurze Beschreibung auf Deutsch, z. B. «Teller Pasta mit Languste» oder «Etikett Rioja 2015»"),
});

export async function classify(client: Anthropic, img: Img): Promise<{ kind: PhotoKind; confident: boolean; label: string; usage: Usage }> {
  const res = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 2000,
    output_config: { effort: "low", format: zodOutputFormat(ClassifySchema) },
    system: `Ordne das Foto genau einer Kategorie zu:
- dish: ein angerichtetes oder gekochtes Gericht, Speisen auf Teller/Platte/Pfanne
- wine: eine Weinflasche, ein Weinetikett oder eine Wein-/Champagnerkiste
- recipe_text: ein geschriebenes Rezept (Kochbuchseite, Rezeptkarte, handschriftliche Notiz, Screenshot eines Rezepts)
- other: alles andere
Setze confident auf false, wenn mehrere Kategorien plausibel sind.`,
    messages: [{ role: "user", content: [imageBlock(img), { type: "text", text: `Was ist auf diesem Foto?${hintText(img)}` }] }],
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new AiError("Das Foto konnte nicht eingeordnet werden.", 422);
  return { ...res.parsed_output, usage: res.usage };
}

// ---------------------------------------------------------------------------
// 2a. Dish photo → reconstructed recipe
// ---------------------------------------------------------------------------

const DISH_SYSTEM = `Du bist der Küchenchef von HEDONIST, einem persönlichen Gourmet-Kochbuch.
Aus einem Foto eines Gerichts erstellst du ein vollständiges, kochbares Rezept.

Regeln:
- Sprache: Deutsch (Schweiz), Schweizer Rechtschreibung ohne «ß» (ss).
- Metrische Einheiten (g, kg, ml, l) sowie EL, TL, Stk, Zehe, Zweig, Bund, Prise. Temperaturen in °C.
- Realistische Mengen für die angegebene Personenzahl (Standard 4), Zutaten nach Komponenten gruppiert (z. B. Hauptkomponente, Sauce, Garnitur).
- Nummerierte, präzise Schritte inkl. Temperaturen, Zeiten und Garpunkten; Lebensmittelsicherheit beachten (z. B. Kerntemperaturen, Rohverzehr).
- Das Rezept ist eine Rekonstruktion nach dem Foto. Nenne in «uncertainties» ehrlich, was nicht sicher erkennbar ist.
- Weinempfehlung international und hochwertig, nicht auf das Herkunftsland beschränkt; spanischer Tempranillo (z. B. Pintia, La Rioja Alta 904) und grosse Champagner sind willkommen, wenn sie passen.
- Ist kein Gericht erkennbar, setze is_food auf false.`;

export async function recipeFromDish(client: Anthropic, img: Img): Promise<{ draft: RecipeDraft; usage: Usage }> {
  const res = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(RecipeDraftSchema) },
    system: DISH_SYSTEM,
    messages: [{ role: "user", content: [imageBlock(img), { type: "text", text: `Erstelle das Rezept zu diesem Gericht.${hintText(img)}` }] }],
  });
  if (res.stop_reason === "refusal") throw new AiError("Für dieses Foto kann kein Rezept erstellt werden.", 422);
  if (!res.parsed_output) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
  if (!res.parsed_output.is_food) throw new AiError("Auf dem Foto ist kein Gericht zu erkennen.", 422);
  return { draft: res.parsed_output, usage: res.usage };
}

// ---------------------------------------------------------------------------
// 2b. Written recipe (book page, card, handwriting) → transcribed recipe
// ---------------------------------------------------------------------------

const TRANSCRIBE_SYSTEM = `Du schreibst für HEDONIST ein Rezept ab, das auf dem Foto steht (Kochbuchseite, Rezeptkarte, handschriftliche Notiz, Screenshot).

Regeln:
- Übernimm Titel, Zutaten, Mengen, Einheiten und Schritte so wörtlich wie möglich. Nichts weglassen, nichts dazuerfinden.
- Ist das Rezept nicht auf Deutsch, übersetze es ins Deutsche (Schweiz, ohne «ß») und setze den Originaltitel in original_title.
- Mengen und Einheiten genau wie geschrieben; rechne nichts um. Unleserliches nicht raten, sondern in «uncertainties» nennen.
- Anrichten, Tipps und Wein nur ausfüllen, wenn sie im Text stehen; sonst leerer String.
- servings: wie angegeben; fehlt die Angabe, 4 und in «uncertainties» vermerken. time_text: wie angegeben, sonst leer.
- Kategorie und Küche nach dem Inhalt wählen; difficulty nach deiner Einschätzung (1–5).
- is_food auf true, wenn ein Rezept erkennbar ist, sonst false.`;

export async function recipeFromText(client: Anthropic, img: Img): Promise<{ draft: RecipeDraft; usage: Usage }> {
  const res = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 16000,
    output_config: { effort: "medium", format: zodOutputFormat(RecipeDraftSchema) },
    system: TRANSCRIBE_SYSTEM,
    messages: [{ role: "user", content: [imageBlock(img), { type: "text", text: `Schreibe dieses Rezept ab.${hintText(img)}` }] }],
  });
  if (res.stop_reason === "refusal") throw new AiError("Dieses Rezept kann nicht abgeschrieben werden.", 422);
  if (!res.parsed_output) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
  if (!res.parsed_output.is_food) throw new AiError("Auf dem Foto ist kein Rezept zu erkennen.", 422);
  return { draft: res.parsed_output, usage: res.usage };
}

// ---------------------------------------------------------------------------
// 2c. Wine label → identification + web research (sourced ratings/prices)
// ---------------------------------------------------------------------------

const RESEARCH_SYSTEM = `Du bist der Sommelier von HEDONIST.
1. Lies das Weinetikett auf dem Foto genau: Produzent, Weinname, Jahrgang, Appellation, Region, Land.
2. Recherchiere im Web zu genau diesem Wein (und Jahrgang), mit wenigen gezielten Suchen (höchstens 5), z. B.:
   - «<Produzent> <Wein> <Jahrgang> Parker Suckling Punkte» für Bewertungen bekannter Kritiker
     (Robert Parker / Wine Advocate, James Suckling, Vinous, Wine Spectator, Decanter, Jancis Robinson, Falstaff, Guía Peñín usw.)
   - «<Wein> <Jahrgang> Preis CHF» für aktuelle Preise bei Schweizer Händlern
   - eine Suche zu Rebsorten, Stil, Ausbau und Trinkfenster (Produzentenseite bevorzugt)
   Wiederhole keine Suchen, die schon beantwortet sind.
3. Erfinde nichts. Nenne jede Bewertung und jeden Preis nur mit der Quelle (URL), wo du ihn gefunden hast,
   und mit dem Jahrgang, auf den er sich bezieht. Was du nicht findest, bleibt offen.
4. Schliesse mit einem knappen, sachlichen Recherchebericht auf Deutsch (Schweiz, ohne «ß»): Stichpunkte, keine Einleitung.`;

const EXTRACT_SYSTEM = `Übertrage den Recherchebericht in die vorgegebene Struktur.
Übernimm ausschliesslich Angaben, die im Bericht stehen. Bewertungen und Preise nur mit ihrer URL aus dem Bericht.
Deutsch (Schweiz), ohne «ß».`;

type Block = Anthropic.Beta.BetaContentBlock;

export async function wineFromLabel(client: Anthropic, img: Img): Promise<{ result: Omit<WineResearchResult, "costChf">; usages: Usage[] }> {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: [imageBlock(img), { type: "text", text: `Identifiziere und recherchiere diesen Wein.${hintText(img)}` }] },
  ];
  const usages: Usage[] = [];
  let research: Anthropic.Beta.BetaMessage | null = null;
  for (let i = 0; i < 4; i++) {
    research = await client.beta.messages.create({
      ...BASE,
      max_tokens: 16000,
      output_config: { effort: "low" },
      system: RESEARCH_SYSTEM,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }],
      messages,
    });
    usages.push(research.usage);
    if (research.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: research.content });
  }
  if (!research || research.stop_reason === "refusal") throw new AiError("Zu diesem Foto ist keine Recherche möglich.", 422);

  // All URLs the web search actually returned (whitelist for ratings/prices).
  const allBlocks: Block[] = messages
    .flatMap((m) => (m.role === "assistant" && Array.isArray(m.content) ? (m.content as Block[]) : []))
    .concat(research.content);
  const found = new Map<string, string>();
  for (const b of allBlocks) {
    if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
      for (const r of b.content) if (r.type === "web_search_result") found.set(r.url, r.title);
    }
  }
  const report = allBlocks
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text + ((b.citations ?? []).length ? `\n[Quellen: ${(b.citations ?? []).map((c) => ("url" in c ? c.url : "")).filter(Boolean).join(", ")}]` : ""))
    .join("\n");
  if (!report.trim()) throw new AiError("Die Recherche lieferte kein Ergebnis. Bitte erneut versuchen.", 502);

  const parsed = await client.beta.messages.parse({
    ...BASE,
    max_tokens: 8000,
    output_config: { effort: "low", format: zodOutputFormat(WineDraftSchema) },
    system: EXTRACT_SYSTEM,
    messages: [{ role: "user", content: `Recherchebericht:\n\n${report}\n\nGefundene Quellen:\n${[...found].map(([u, t]) => `- ${t}: ${u}`).join("\n")}` }],
  });
  usages.push(parsed.usage);
  const draft = parsed.parsed_output;
  if (!draft) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
  if (!draft.is_wine) throw new AiError("Auf dem Foto ist kein Weinetikett zu erkennen.", 422);

  // Keep only ratings/prices whose source URL the search really returned.
  const norm = (u: string) => u.replace(/\/$/, "");
  const knownUrls = new Set([...found.keys()].map(norm));
  draft.external_ratings = draft.external_ratings.filter((r) => knownUrls.has(norm(r.url)));
  draft.prices = draft.prices.filter((p) => knownUrls.has(norm(p.url)));
  const usedUrls = new Set([...draft.external_ratings.map((r) => r.url), ...draft.prices.map((p) => p.url)]);
  const sources = [...found]
    .map(([url, title]) => ({ url, title }))
    .sort((a, b) => Number(usedUrls.has(b.url)) - Number(usedUrls.has(a.url)))
    .slice(0, 15);
  return { result: { draft, sources, researchedAt: new Date().toISOString() }, usages };
}
