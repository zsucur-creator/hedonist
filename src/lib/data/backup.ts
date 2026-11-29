import { parseDB } from "./schema";
import { store } from "./store";
import { emptyDB, type HedonistDB } from "./types";

export interface ExportFile {
  app: "HEDONIST";
  exportedAt: string;
  data: HedonistDB;
}

export function buildExport(db: HedonistDB, now = new Date()): ExportFile {
  return { app: "HEDONIST", exportedAt: now.toISOString(), data: db };
}

/** Triggers a JSON download of the full database. */
export function downloadExport(db: HedonistDB) {
  const file = buildExport(db);
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = file.exportedAt.slice(0, 10);
  const a = Object.assign(document.createElement("a"), { href: url, download: `hedonist-backup-${stamp}.json` });
  a.click();
  URL.revokeObjectURL(url);
}

export function readImport(text: string): { ok: true; db: HedonistDB } | { ok: false; error: string } {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "Die Datei ist kein gültiges JSON." };
  }
  const payload = json && typeof json === "object" && "data" in json ? (json as ExportFile).data : json;
  return parseDB(payload);
}

export function resetAll() {
  store.replace(emptyDB());
}
