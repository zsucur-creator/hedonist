/**
 * Local-mode persistence (PROTOTYPE STORAGE).
 *
 * Until a Supabase project is connected, HEDONIST keeps all data in this
 * browser's localStorage. Data is real and persistent on this device, but
 * it is NOT synced, NOT backed up and is lost if browser data is cleared.
 * The UI shows this clearly («Lokaler Modus») and offers JSON export.
 *
 * The store is a tiny external store compatible with useSyncExternalStore.
 */
import { emptyDB, type HedonistDB } from "./types";
import { parseDB } from "./schema";

const STORAGE_KEY = "hedonist:db:v1";

type Listener = () => void;

export type StoreError = { kind: "quota" | "corrupt" | "unavailable"; message: string } | null;

class LocalStore {
  private db: HedonistDB = emptyDB();
  private loaded = false;
  private listeners = new Set<Listener>();
  private error: StoreError = null;

  private ensureLoaded() {
    if (this.loaded || typeof window === "undefined") return;
    this.loaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = parseDB(JSON.parse(raw));
        if (parsed.ok) this.db = parsed.db;
        else {
          // Keep the unreadable payload so nothing is silently destroyed.
          window.localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, raw);
          this.error = { kind: "corrupt", message: `Gespeicherte Daten konnten nicht gelesen werden: ${parsed.error}` };
        }
      }
    } catch {
      this.error = { kind: "unavailable", message: "Der lokale Speicher dieses Browsers ist nicht verfügbar." };
    }
    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY || e.newValue == null) return;
      const parsed = parseDB(JSON.parse(e.newValue));
      if (parsed.ok) {
        this.db = parsed.db;
        this.emit();
      }
    });
  }

  getSnapshot = (): HedonistDB => {
    this.ensureLoaded();
    return this.db;
  };

  getServerSnapshot = (): HedonistDB => SERVER_SNAPSHOT;

  getError = (): StoreError => this.error;

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private emit() {
    this.listeners.forEach((l) => l());
  }

  /** Immutable update: the mutator receives a deep copy. */
  update(mutator: (draft: HedonistDB) => void): void {
    this.ensureLoaded();
    const draft = structuredClone(this.db);
    mutator(draft);
    this.replace(draft);
  }

  replace(next: HedonistDB): void {
    this.ensureLoaded();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      this.error = null;
    } catch (e) {
      const quota = e instanceof DOMException && e.name === "QuotaExceededError";
      this.error = quota
        ? { kind: "quota", message: "Der lokale Speicher ist voll. Bitte exportiere deine Daten." }
        : { kind: "unavailable", message: "Speichern im Browser ist fehlgeschlagen." };
      this.emit();
      throw e;
    }
    this.db = next;
    this.emit();
  }
}

const SERVER_SNAPSHOT = emptyDB();

export const store = new LocalStore();
