/** Daily suggestion on the start page (what to cook today, which wine). */
import type { NextRequest } from "next/server";
import { dailySuggestion } from "@/lib/ai/assist";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, requireUser } from "@/lib/ai/server";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const body = (await request.json().catch(() => null)) as { today?: string; library?: string } | null;
    if (!body?.library?.trim()) throw new AiError("Das Kochbuch ist noch leer.");
    const { result, usage } = await dailySuggestion(anthropic(), { today: String(body.today ?? "").slice(0, 200), library: body.library.slice(0, 30000) });
    const cost = await logUsage(userId, "daily_suggestion", [usage]);
    return Response.json({ ...result, costChf: cost * 0.9 });
  } catch (e) {
    return errorResponse(e);
  }
}
