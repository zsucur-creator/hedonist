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
