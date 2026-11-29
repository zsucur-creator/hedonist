/**
 * HEDONIST KI – one photo, automatic recognition:
 *   dish → reconstructed recipe · recipe_text → transcribed recipe · wine → research.
 * Optional `as` forces a task (used when the user answers «unclear»).
 */
import type Anthropic from "@anthropic-ai/sdk";
import type { NextRequest } from "next/server";
import type { PhotoKind, PhotoResult } from "@/lib/ai/schemas";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, readImage, requireUser } from "@/lib/ai/server";
import { classify, recipeFromDish, recipeFromText, wineFromLabel } from "@/lib/ai/tasks";

export const maxDuration = 300;
const USD_TO_CHF = 0.9;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const forced = request.nextUrl.searchParams.get("as") as PhotoKind | null;
    if (forced && !["dish", "wine", "recipe_text"].includes(forced)) throw new AiError("Unbekannte Auswahl.");
    const img = await readImage(request);
    const client = anthropic();
    const usages: Anthropic.Beta.BetaUsage[] = [];

    let kind: PhotoKind = forced ?? "other";
    let label = "";
    if (!forced) {
      const c = await classify(client, img);
      usages.push(c.usage);
      label = c.label;
      if (!c.confident || c.kind === "other") {
        const cost = await logUsage(userId, "photo_classify", usages);
        const result: PhotoResult = { kind: "unclear", label: c.label, guess: c.kind, costChf: cost * USD_TO_CHF };
        return Response.json(result);
      }
      kind = c.kind;
    }

    let result: PhotoResult;
    if (kind === "wine") {
      const w = await wineFromLabel(client, img);
      usages.push(...w.usages);
      const cost = await logUsage(userId, "photo_wine", usages);
      result = { kind, label, ...w.result, costChf: cost * USD_TO_CHF };
    } else {
      const r = kind === "dish" ? await recipeFromDish(client, img) : await recipeFromText(client, img);
      usages.push(r.usage);
      const cost = await logUsage(userId, kind === "dish" ? "photo_dish" : "photo_recipe_text", usages);
      result = { kind: kind as "dish" | "recipe_text", label, draft: r.draft, costChf: cost * USD_TO_CHF };
    }
    return Response.json(result);
  } catch (e) {
    return errorResponse(e);
  }
}
