/** HEDONIST KI chat / sous-chef. Streams plain text; usage is logged when the answer is complete. */
import type { NextRequest } from "next/server";
import { chatStream } from "@/lib/ai/assist";
import type { ChatTurn } from "@/lib/ai/schemas";
import { AiError, anthropic, checkBudget, errorResponse, logUsage, requireUser } from "@/lib/ai/server";

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  try {
    const { userId, budgetChf } = await requireUser(request);
    await checkBudget(userId, budgetChf);
    const body = (await request.json().catch(() => null)) as { turns?: ChatTurn[]; context?: string; library?: string; cooking?: boolean } | null;
    const turns = (body?.turns ?? []).filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.content === "string" && t.content.trim()).slice(-20);
    if (!turns.length || turns[0].role !== "user" || turns.at(-1)!.role !== "user") throw new AiError("Keine Frage erhalten.");
    if (turns.some((t) => t.content.length > 8000)) throw new AiError("Die Nachricht ist zu lang.");
    const stream = chatStream(anthropic(), {
      turns,
      context: String(body?.context ?? "").slice(0, 30000),
      library: String(body?.library ?? "").slice(0, 30000),
      cooking: !!body?.cooking,
    });
    const encoder = new TextEncoder();
    const out = new ReadableStream<Uint8Array>({
      async start(controller) {
        stream.on("text", (t) => controller.enqueue(encoder.encode(t)));
        try {
          const final = await stream.finalMessage();
          await logUsage(userId, body?.cooking ? "sous_chef" : "chat", [final.usage]);
          if (final.stop_reason === "refusal") controller.enqueue(encoder.encode("\n\n(Dazu kann ich leider nichts sagen.)"));
        } catch (e) {
          console.error(e);
          controller.enqueue(encoder.encode("\n\n(Die Antwort wurde unterbrochen. Bitte erneut fragen.)"));
        }
        controller.close();
      },
      cancel() {
        stream.abort();
      },
    });
    return new Response(out, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
