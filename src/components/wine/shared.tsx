"use client";

import { Star, Wine as WineIcon } from "lucide-react";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import type { MediaItem } from "@/lib/data/remote";
import type { Wine, WineStatus } from "@/lib/data/lists";
import { cn } from "@/lib/utils";

export const WINE_STATUS: Record<WineStatus, string> = { cellar: "Im Keller", drunk: "Getrunken", wishlist: "Wunschliste" };

export function wineTitle(w: Pick<Wine, "name" | "vintage">) {
  return `${w.name}${w.vintage ? ` ${w.vintage}` : ""}`;
}

export function wineOrigin(w: Wine) {
  return [w.appellation, w.region, w.country].filter(Boolean).join(" · ");
}

/** «Trinkreif», «Noch lagern», «Über dem Zenit» – only when a window is stored. */
export function drinkWindow(w: Wine, year: number): { text: string; tone: "ok" | "early" | "late" } | null {
  if (!w.drink_from && !w.drink_until) return null;
  const range = `${w.drink_from ?? "…"}–${w.drink_until ?? "…"}`;
  if (w.drink_from && year < w.drink_from) return { text: `Noch lagern · ${range}`, tone: "early" };
  if (w.drink_until && year > w.drink_until) return { text: `Trinkfenster vorbei · ${range}`, tone: "late" };
  return { text: `Trinkreif · ${range}`, tone: "ok" };
}

export function WineLabel({ wine, media, className }: { wine: Wine; media: MediaItem[]; className?: string }) {
  const own = media.filter((m) => m.entity === "wine" && m.entityId === wine.id);
  const label = own.find((m) => m.role === "cover") ?? own[0];
  if (label) return <RecipePhoto item={label} alt={`Etikett ${wine.name}`} className={className} />;
  return (
    <div className={cn("flex items-center justify-center bg-sunken text-line-strong", className)} aria-hidden>
      <WineIcon className="size-1/3" strokeWidth={1} />
    </div>
  );
}

export function StarRating({ value, onChange, size = "md" }: { value: number | null | undefined; onChange?: (n: number | null) => void; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "size-3.5" : "size-6";
  return (
    <div className="flex items-center gap-0.5" role={onChange ? "radiogroup" : undefined} aria-label="Persönliche Bewertung">
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} von 5`} onClick={() => onChange(value === n ? null : n)} className="p-0.5">
            <Star className={cn(cls, (value ?? 0) >= n ? "fill-gold text-gold" : "text-line-strong")} strokeWidth={1.4} />
          </button>
        ) : (
          <Star key={n} className={cn(cls, (value ?? 0) >= n ? "fill-gold text-gold" : "text-line-strong")} strokeWidth={1.4} />
        ),
      )}
    </div>
  );
}
