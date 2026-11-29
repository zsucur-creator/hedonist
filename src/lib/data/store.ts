/**
 * Client-side cache of the signed-in user's data, persisted in Supabase.
 * Reads come from this cache; every write goes to the database first and
 * then reloads, so the UI never shows unsaved state as saved.
 */
import { addSampleData } from "./sample";
import {
  createRecipe,
  deleteAll,
  deletePhoto,
  deleteRecipe,
  deleteSample,
  insertDB,
  loadDB,
  loadMedia,
  type MediaItem,
  restoreVersion,
  saveNewVersion,
  setCoverPhoto,
  updateRecipeMeta,
  uploadRecipePhoto,
} from "./remote";
import { emptyDB, type HedonistDB, type Recipe, type RecipeVersion } from "./types";

export type StoreState = {
  phase: "idle" | "loading" | "ready" | "error";
  busy: boolean;
  error: string | null;
  userId: string | null;
};

type Listener = () => void;

class CloudStore {
  private db: HedonistDB = emptyDB();
  private media: MediaItem[] = [];
  private state: StoreState = { phase: "idle", busy: false, error: null, userId: null };
  private listeners = new Set<Listener>();
  private loadSeq = 0;

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = () => this.db;
  getMedia = () => this.media;
  getServerMedia = () => SERVER_MEDIA;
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
      const [db, media] = await Promise.all([loadDB(userId), loadMedia(userId).catch(() => [] as MediaItem[])]);
      if (seq !== this.loadSeq) return;
      this.db = db;
      this.media = media;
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

  // ---------- Recipes ----------
  createRecipe(recipe: Recipe) {
    return this.mutate((uid) => createRecipe(recipe, uid));
  }
  /** Saves edited content as a new version (the old one stays in the history). */
  saveVersion(recipe: Recipe, version: RecipeVersion) {
    return this.mutate((uid) => saveNewVersion(recipe, version, uid));
  }
  restoreVersion(recipe: Recipe, versionId: string) {
    return this.mutate((uid) => restoreVersion(recipe, versionId, uid));
  }
  deleteRecipe(id: string) {
    return this.mutate((uid) => deleteRecipe(id, uid));
  }
  /** Optimistic update of recipe-level fields (favourite, rating, notes, status). */
  async patchRecipe(recipe: Recipe) {
    const userId = this.state.userId;
    if (!userId) throw new Error("Nicht angemeldet");
    const previous = this.db;
    this.db = { ...this.db, recipes: this.db.recipes.map((r) => (r.id === recipe.id ? recipe : r)) };
    this.emit();
    try {
      await updateRecipeMeta(recipe, userId);
    } catch (e) {
      this.db = previous;
      this.setState({ error: (e as Error).message });
      throw e;
    }
  }

  // ---------- Photos ----------
  uploadPhotos(files: File[], recipeId: string, asCover: boolean) {
    return this.mutate(async (uid) => {
      let pos = this.media.filter((m) => m.entityId === recipeId).length;
      for (const [i, f] of files.entries()) {
        await uploadRecipePhoto(f, recipeId, uid, asCover && i === 0 ? "cover" : "gallery", pos++);
      }
    });
  }
  /** Wine label photo (replaces the previous label as cover). */
  uploadWineLabel(file: File, wineId: string) {
    return this.mutate((uid) => uploadRecipePhoto(file, wineId, uid, "cover", 0, "wine"));
  }
  setCover(mediaId: string, recipeId: string) {
    return this.mutate((uid) => setCoverPhoto(mediaId, recipeId, uid));
  }
  deletePhoto(item: MediaItem) {
    return this.mutate((uid) => deletePhoto(item, uid));
  }
}

const SERVER_DB = emptyDB();
const SERVER_MEDIA: MediaItem[] = [];
const SERVER_STATE: StoreState = { phase: "idle", busy: false, error: null, userId: null };

export const store = new CloudStore();
