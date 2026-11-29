/** Weekly automatic backup of all approved accounts (Vercel Cron, see vercel.json). */
import type { NextRequest } from "next/server";
import { serviceClient } from "@/lib/ai/server";
import { backupUser } from "@/lib/backup/server";

export const maxDuration = 300;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Nicht erlaubt" }, { status: 401 });
  }
  const sb = serviceClient();
  const { data: users, error } = await sb.from("profiles").select("id").eq("status", "approved");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const results = [];
  for (const u of users ?? []) {
    try {
      results.push({ user: u.id, ...(await backupUser(sb, u.id)) });
    } catch (e) {
      results.push({ user: u.id, error: (e as Error).message });
    }
  }
  return Response.json({ ok: results.every((r) => !("error" in r)), results });
}
