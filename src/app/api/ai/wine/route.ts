/**
 * HEDONIST KI: wine label photo → identification + web research.
 * Step 1: Claude reads the label and researches with the web search tool.
 * Step 2: the findings are converted into a structured draft.
 * Ratings and prices are kept only if their URL was actually returned by the
 * web search – nothing unsourced reaches the wine world.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { NextRequest } from "next/server";
import { type WineResearchResult, WineDraftSchema } from "@/lib/ai/schemas";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, MODEL, readImage, requireUser } from "@/lib/ai/server";

export const maxDuration = 300;

const RESEARCH_SYSTEM = `Du bist der Sommelier von HEDONIST.
1. Lies das Weinetikett auf dem Foto genau: Produzent, Weinname, Jahrgang, Appellation, Region, Land.
2. Recherchiere im Web zu genau diesem Wein (und Jahrgang): Rebsorten, Stil, Ausbau, Trinkfenster,
   Bewertungen bekannter Kritiker (Robert Parker / Wine Advocate, James Suckling, Vinous, Wine Spectator,
   Decanter, Jancis Robinson, Falstaff, Guía Peñín usw.) und aktuelle Preise, bevorzugt bei Schweizer Händlern in CHF.
3. Erfinde nichts. Nenne jede Bewertung und jeden Preis nur mit der Quelle (URL), wo du ihn gefunden hast,
   und mit dem Jahrgang, auf den er sich bezieht. Was du nicht findest, bleibt offen.
4. Schliesse mit einem sachlichen Recherchebericht auf Deutsch (Schweiz, ohne «ß»).`;

const EXTRACT_SYSTEM = `Übertrage den Recherchebericht in die vorgegebene Struktur.
Übernimm ausschliesslich Angaben, die im Bericht stehen. Bewertungen und Preise nur mit ihrer URL aus dem Bericht.
Deutsch (Schweiz), ohne «ß».`;

type Block = Anthropic.Beta.BetaContentBlock;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const img = await readImage(request);
    const client = anthropic();

    // ---- Step 1: read label + web research (resume pause_turn up to 3 times)
    const messages: Anthropic.Beta.BetaMessageParam[] = [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } },
          { type: "text", text: `Identifiziere und recherchiere diesen Wein.${img.hint ? `\nHinweis: ${img.hint}` : ""}` },
        ],
      },
    ];
    const usages: Anthropic.Beta.BetaUsage[] = [];
    let research: Anthropic.Beta.BetaMessage | null = null;
    for (let i = 0; i < 4; i++) {
      research = await client.beta.messages.create({
        model: MODEL,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        system: RESEARCH_SYSTEM,
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 }],
        messages,
      });
      usages.push(research.usage);
      if (research.stop_reason !== "pause_turn") break;
      messages.push({ role: "assistant", content: research.content });
    }
    if (!research || research.stop_reason === "refusal") throw new AiError("Zu diesem Foto ist keine Recherche möglich.", 422);

    // All URLs the web search actually returned (whitelist for ratings/prices).
    const allBlocks: Block[] = messages.flatMap((m) => (m.role === "assistant" && Array.isArray(m.content) ? (m.content as Block[]) : [])).concat(research.content);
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

    // ---- Step 2: structured draft from the report
    const parsed = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: zodOutputFormat(WineDraftSchema) },
      system: EXTRACT_SYSTEM,
      messages: [{ role: "user", content: `Recherchebericht:\n\n${report}\n\nGefundene Quellen:\n${[...found].map(([u, t]) => `- ${t}: ${u}`).join("\n")}` }],
    });
    usages.push(parsed.usage);
    const draft = parsed.parsed_output;
    if (!draft) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
    if (!draft.is_wine) throw new AiError("Auf dem Foto ist kein Weinetikett zu erkennen.", 422);

    // Keep only ratings/prices whose source URL the search really returned.
    const known = (url: string) => found.has(url) || [...found.keys()].some((u) => u.replace(/\/$/, "") === url.replace(/\/$/, ""));
    draft.external_ratings = draft.external_ratings.filter((r) => known(r.url));
    draft.prices = draft.prices.filter((p) => known(p.url));
    const usedUrls = new Set([...draft.external_ratings.map((r) => r.url), ...draft.prices.map((p) => p.url)]);
    const sources = [...found].map(([url, title]) => ({ url, title })).sort((a, b) => Number(usedUrls.has(b.url)) - Number(usedUrls.has(a.url))).slice(0, 15);

    const cost = await logUsage(userId, "wine_from_photo", usages);
    const result: WineResearchResult = { draft, sources, researchedAt: new Date().toISOString(), costChf: cost * 0.9 };
    return Response.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
