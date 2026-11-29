/**
 * HEDONIST KI: dish photo → recipe draft (structured output).
 * The result is only a draft; the client saves it after the user reviewed it.
 */
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { NextRequest } from "next/server";
import { RecipeDraftSchema } from "@/lib/ai/schemas";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, MODEL, readImage, requireUser } from "@/lib/ai/server";

export const maxDuration = 120;

const SYSTEM = `Du bist der Küchenchef von HEDONIST, einem persönlichen Gourmet-Kochbuch.
Aus einem Foto eines Gerichts erstellst du ein vollständiges, kochbares Rezept.

Regeln:
- Sprache: Deutsch (Schweiz), Schweizer Rechtschreibung ohne «ß» (ss).
- Metrische Einheiten (g, kg, ml, l) sowie EL, TL, Stk, Zehe, Zweig, Bund, Prise. Temperaturen in °C.
- Realistische Mengen für die angegebene Personenzahl (Standard 4), Zutaten nach Komponenten gruppiert (z. B. Hauptkomponente, Sauce, Garnitur).
- Nummerierte, präzise Schritte inkl. Temperaturen, Zeiten und Garpunkten; Lebensmittelsicherheit beachten (z. B. Kerntemperaturen, Rohverzehr).
- Das Rezept ist eine Rekonstruktion nach dem Foto. Nenne in «uncertainties» ehrlich, was nicht sicher erkennbar ist.
- Weinempfehlung international und hochwertig, nicht auf das Herkunftsland beschränkt; spanischer Tempranillo (z. B. Pintia, La Rioja Alta 904) und grosse Champagner sind willkommen, wenn sie passen.
- Ist kein Gericht erkennbar, setze is_food auf false.`;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const img = await readImage(request);
    const client = anthropic();

    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: zodOutputFormat(RecipeDraftSchema) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: img.mediaType, data: img.data } },
            { type: "text", text: `Erstelle das Rezept zu diesem Gericht.${img.hint ? `\nHinweis des Kochs: ${img.hint}` : ""}` },
          ],
        },
      ],
    });

    if (response.stop_reason === "refusal") throw new AiError("Für dieses Foto kann kein Rezept erstellt werden.", 422);
    const draft = response.parsed_output;
    if (!draft) throw new AiError("Die Antwort konnte nicht gelesen werden. Bitte erneut versuchen.", 502);
    if (!draft.is_food) throw new AiError("Auf dem Foto ist kein Gericht zu erkennen.", 422);
    const cost = await logUsage(userId, "recipe_from_photo", [response.usage]);
    return Response.json({ draft, costChf: cost * 0.9 });
  } catch (e) {
    return errorResponse(e);
  }
}
