"use client";

/**
 * Shopping list and freezer/pantry stock: small flat tables with direct
 * Supabase CRUD and a shared in-memory cache per table.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useSyncExternalStore } from "react";
import { useSession } from "@/lib/auth/session";
import { supabase } from "@/lib/supabase/client";

const sb = () => supabase() as unknown as SupabaseClient;

export interface ShoppingItem {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  note: string | null;
  sources: { recipeId: string; title: string; servings: number }[];
  checked: boolean;
  position: number;
  created_at: string;
}

export interface StockItem {
  id: string;
  name: string;
  recipe_id: string | null;
  quantity: number | null;
  unit: string | null;
  portions: number | null;
  location: string;
  frozen_on: string | null;
  use_by: string | null;
  vacuum: boolean;
  notes: string | null;
  consumed_at: string | null;
  created_at: string;
}

type Row = { id: string };

class TableCache<T extends Row> {
  items: T[] = [];
  loaded = false;
  error: string | null = null;
  private listeners = new Set<() => void>();
  private userId: string | null = null;
  constructor(
    private table: string,
    private order: string,
  ) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  snapshot = () => this.items;
  private emit() {
    this.items = [...this.items];
    this.listeners.forEach((l) => l());
  }

  async load(userId: string) {
    this.userId = userId;
    const { data, error } = await sb().from(this.table).select("*").eq("user_id", userId).order(this.order);
    if (error) this.error = error.message;
    else {
      this.items = (data ?? []) as T[];
      this.loaded = true;
      this.error = null;
    }
    this.emit();
  }
  ensure(userId: string) {
    if (!this.loaded || this.userId !== userId) void this.load(userId);
  }
  private uid() {
    if (!this.userId) throw new Error("Nicht angemeldet");
    return this.userId;
  }

  async insert(rows: Partial<T>[]) {
    const uid = this.uid();
    const { data, error } = await sb()
      .from(this.table)
      .insert(rows.map((r) => ({ ...r, user_id: uid })))
      .select("*");
    if (error) throw new Error(error.message);
    this.items.push(...((data ?? []) as T[]));
    this.emit();
  }
  async update(id: string, patch: Partial<T>) {
    const prev = this.items;
    this.items = this.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    this.emit();
    const { error } = await sb().from(this.table).update(patch as Record<string, unknown>).eq("id", id).eq("user_id", this.uid());
    if (error) {
      this.items = prev;
      this.emit();
      throw new Error(error.message);
    }
  }
  async remove(ids: string[]) {
    if (!ids.length) return;
    const { error } = await sb().from(this.table).delete().in("id", ids).eq("user_id", this.uid());
    if (error) throw new Error(error.message);
    this.items = this.items.filter((i) => !ids.includes(i.id));
    this.emit();
  }
}

export const shopping = new TableCache<ShoppingItem>("shopping_items", "position");
export const stock = new TableCache<StockItem>("stock_items", "created_at");

const EMPTY: never[] = [];

function useTable<T extends Row>(cache: TableCache<T>): T[] {
  const session = useSession();
  useEffect(() => {
    if (session.status === "signedIn") cache.ensure(session.userId);
  }, [session, cache]);
  return useSyncExternalStore(cache.subscribe, cache.snapshot, () => EMPTY as unknown as T[]);
}

export const useShopping = () => useTable(shopping);
export const useStock = () => useTable(stock);

/** Make sure the cache is loaded before writing from other pages (e.g. «Zur Einkaufsliste»). */
export async function ensureLoaded<T extends Row>(cache: TableCache<T>, userId: string) {
  if (!cache.loaded) await cache.load(userId);
}

// ---------------------------------------------------------------------------
// Wine world
// ---------------------------------------------------------------------------

export type WineStatus = "drunk" | "cellar" | "wishlist";

export interface ExternalRating {
  source: string;
  score: string;
  url?: string;
  checked_on?: string;
}

export interface Wine {
  id: string;
  producer: string | null;
  name: string;
  vintage: number | null;
  country: string | null;
  region: string | null;
  appellation: string | null;
  grapes: string[];
  style: string | null;
  status: WineStatus;
  bottles: number | null;
  price: number | null;
  currency: string | null;
  drink_from: number | null;
  drink_until: number | null;
  personal_rating: number | null;
  external_ratings: ExternalRating[];
  notes: string | null;
  memory: string | null;
  label_media_id: string | null;
  /** Web research by HEDONIST KI (description, prices, sources). */
  research: WineResearch | null;
  created_at: string;
  updated_at: string;
}

export interface WineResearch {
  description?: string;
  food_pairing?: string | null;
  prices?: { amount: number; currency: string; seller: string; url: string; note: string | null }[];
  sources?: { title: string; url: string }[];
  uncertainties?: string;
  researched_at?: string;
}

export interface WineTasting {
  id: string;
  wine_id: string;
  tasted_on: string | null;
  place: string | null;
  restaurant_id: string | null;
  dish: string | null;
  recipe_id: string | null;
  tasting_notes: string | null;
  personal_rating: number | null;
  memory: string | null;
  created_at: string;
}

export interface RecipeWine {
  id: string; // synthetic: `${recipe_id}:${wine_id}`
  recipe_id: string;
  wine_id: string;
  note: string | null;
}

export const wines = new TableCache<Wine>("wines", "created_at");
export const tastings = new TableCache<WineTasting>("wine_tastings", "tasted_on");

/** recipe_wines has a composite key; small dedicated cache. */
class RecipeWineCache {
  items: RecipeWine[] = [];
  loaded = false;
  private userId: string | null = null;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  snapshot = () => this.items;
  private emit() {
    this.items = [...this.items];
    this.listeners.forEach((l) => l());
  }
  async load(userId: string) {
    this.userId = userId;
    const { data, error } = await sb().from("recipe_wines").select("*").eq("user_id", userId);
    if (!error) {
      this.items = ((data ?? []) as Omit<RecipeWine, "id">[]).map((r) => ({ ...r, id: `${r.recipe_id}:${r.wine_id}` }));
      this.loaded = true;
    }
    this.emit();
  }
  ensure(userId: string) {
    if (!this.loaded || this.userId !== userId) void this.load(userId);
  }
  async link(recipeId: string, wineId: string, note?: string) {
    if (!this.userId) throw new Error("Nicht angemeldet");
    if (this.items.some((i) => i.recipe_id === recipeId && i.wine_id === wineId)) return;
    const { error } = await sb().from("recipe_wines").insert({ recipe_id: recipeId, wine_id: wineId, note: note ?? null, user_id: this.userId });
    if (error) throw new Error(error.message);
    this.items.push({ id: `${recipeId}:${wineId}`, recipe_id: recipeId, wine_id: wineId, note: note ?? null });
    this.emit();
  }
  async unlink(recipeId: string, wineId: string) {
    if (!this.userId) throw new Error("Nicht angemeldet");
    const { error } = await sb().from("recipe_wines").delete().eq("recipe_id", recipeId).eq("wine_id", wineId).eq("user_id", this.userId);
    if (error) throw new Error(error.message);
    this.items = this.items.filter((i) => !(i.recipe_id === recipeId && i.wine_id === wineId));
    this.emit();
  }
}
export const recipeWines = new RecipeWineCache();

export const useWines = () => useTable(wines);
export const useTastings = () => useTable(tastings);
export function useRecipeWines(): RecipeWine[] {
  const session = useSession();
  useEffect(() => {
    if (session.status === "signedIn") recipeWines.ensure(session.userId);
  }, [session]);
  return useSyncExternalStore(recipeWines.subscribe, recipeWines.snapshot, () => EMPTY as unknown as RecipeWine[]);
}
