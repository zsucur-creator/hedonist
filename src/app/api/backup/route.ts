/** Backups of the signed-in user: GET lists them (with download links), POST makes one now. */
import type { NextRequest } from "next/server";
import { errorResponse, requireUser, serviceClient } from "@/lib/ai/server";
import { backupUser } from "@/lib/backup/server";

export const maxDuration = 120;

export async function GET(request: NextRequest) {
  request.cookies.getAll();
  try {
    const { userId } = await requireUser(request);
    const sb = serviceClient();
    const { data, error } = await sb.storage.from("backups").list(userId, { sortBy: { column: "name", order: "desc" }, limit: 100 });
    if (error) throw new Error(error.message);
    const files = (data ?? []).filter((f) => f.name.endsWith(".json"));
    const signed = files.length
      ? (await sb.storage.from("backups").createSignedUrls(files.map((f) => `${userId}/${f.name}`), 600, { download: true })).data ?? []
      : [];
    return Response.json({
      backups: files.map((f, i) => ({ name: f.name, createdAt: f.created_at, bytes: (f.metadata as { size?: number } | null)?.size ?? null, url: signed[i]?.signedUrl ?? null })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(request: NextRequest) {
  request.cookies.getAll();
  try {
    const { userId } = await requireUser(request);
    return Response.json(await backupUser(serviceClient(), userId));
  } catch (e) {
    return errorResponse(e);
  }
}
