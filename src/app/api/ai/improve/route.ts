/** HEDONIST KI improves a recipe → proposal (saved as a new version by the client after confirmation). */
import type { NextRequest } from "next/server";
import { improveRecipe } from "@/lib/ai/assist";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, requireUser } from "@/lib/ai/server";

export const maxDuration = 300;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const body = (await request.json().catch(() => null)) as { recipe?: string; wish?: string; library?: string } | null;
    if (!body?.recipe?.trim()) throw new AiError("Kein Rezept erhalten.");
    const { result, usage } = await improveRecipe(anthropic(), {
      recipe: body.recipe.slice(0, 40000),
      wish: String(body.wish ?? "").slice(0, 1000),
      library: String(body.library ?? "").slice(0, 20000),
    });
    const cost = await logUsage(userId, "improve_recipe", [usage]);
    return Response.json({ ...result, costChf: cost * 0.9 });
  } catch (e) {
    return errorResponse(e);
  }
}
