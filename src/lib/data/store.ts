/**
 * Client-side cache of the signed-in user's data, persisted in Supabase.
 * Reads come from this cache; every write goes to the database first and
 * then reloads, so the UI never shows unsaved state as saved.
 */
import { addSampleData } from "./sample";
import { deleteAll, deleteSample, insertDB, loadDB } from "./remote";
import { emptyDB, type HedonistDB } from "./types";

export type StoreState = {
  phase: "idle" | "loading" | "ready" | "error";
  busy: boolean;
  error: string | null;
  userId: string | null;
};

type Listener = () => void;

class CloudStore {
  private db: HedonistDB = emptyDB();
  private state: StoreState = { phase: "idle", busy: false, error: null, userId: null };
  private listeners = new Set<Listener>();
  private loadSeq = 0;

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.db;
  getServerSnapshot = () => SERVER_DB;
  getState = () => this.state;
  getServerState = () => SERVER_STATE;

  private emit() {
    this.listeners.forEach((l) => l());
  }
  private setState(patch: Partial<StoreState>) {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  async load(userId: string) {
    const seq = ++this.loadSeq;
    if (this.state.userId !== userId) this.db = emptyDB();
    this.setState({ phase: "loading", userId, error: null });
    try {
      const db = await loadDB(userId);
      if (seq !== this.loadSeq) return;
      this.db = db;
      this.setState({ phase: "ready" });
    } catch (e) {
      if (seq !== this.loadSeq) return;
      this.setState({ phase: "error", error: (e as Error).message });
    }
  }

  ensureLoaded(userId: string) {
    if (this.state.userId !== userId || this.state.phase === "idle") void this.load(userId);
  }

  private async mutate(fn: (userId: string) => Promise<void>) {
    const userId = this.state.userId;
    if (!userId) throw new Error("Nicht angemeldet");
    this.setState({ busy: true, error: null });
    try {
      await fn(userId);
    } catch (e) {
      this.setState({ error: (e as Error).message });
      throw e;
    } finally {
      await this.load(userId);
      this.setState({ busy: false });
    }
  }

  addSample() {
    return this.mutate(async (uid) => {
      const db = emptyDB();
      addSampleData(db);
      await insertDB(db, uid);
    });
  }
  removeSample() {
    return this.mutate((uid) => deleteSample(uid));
  }
  /** Replaces all data with an imported backup. */
  replaceAll(next: HedonistDB) {
    return this.mutate(async (uid) => {
      await deleteAll(uid);
      await insertDB(next, uid);
    });
  }
  /** Adds data (e.g. from the former browser-only storage) next to existing data. */
  append(next: HedonistDB) {
    return this.mutate((uid) => insertDB(next, uid));
  }
  reset() {
    return this.mutate((uid) => deleteAll(uid));
  }
}

const SERVER_DB = emptyDB();
const SERVER_STATE: StoreState = { phase: "idle", busy: false, error: null, userId: null };

export const store = new CloudStore();
