/** Data from the former browser-only mode (Phase 1 prototype), if any. */
import { parseDB } from "./schema";
import type { HedonistDB } from "./types";

const KEY = "hedonist:db:v1";

export function readLegacy(): HedonistDB | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const r = parseDB(JSON.parse(raw));
    if (!r.ok) return null;
    const db = r.db;
    const has = db.recipes.length + db.restaurants.length + db.inspirations.length + db.menus.length > 0;
    return has ? db : null;
  } catch {
    return null;
  }
}

export function clearLegacy() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
