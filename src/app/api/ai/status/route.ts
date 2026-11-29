/** Status of HEDONIST KI for the settings page: configured? spend this month vs. budget. */
import type { NextRequest } from "next/server";
import { AiError, checkBudget, errorResponse, requireUser } from "@/lib/ai/server";

export async function GET(request: NextRequest) {
  // Request-time data first (outside try), so prerendering bails out correctly.
  request.cookies.getAll();
  try {
    const { userId, budgetChf } = await requireUser(request);
    let spentChf = 0;
    try {
      spentChf = await checkBudget(userId, budgetChf);
    } catch (e) {
      if (!(e instanceof AiError) || e.status !== 402) throw e;
      spentChf = budgetChf;
    }
    return Response.json({ configured: !!process.env.ANTHROPIC_API_KEY, spentChf, budgetChf });
  } catch (e) {
    return errorResponse(e);
  }
}
