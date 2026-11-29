"use client";

import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyHint, PageHeader } from "@/components/ui/section";
import { useMedia, useNow } from "@/lib/data/hooks";
import { useRecipeWines, useTastings, useWines, type WineStatus } from "@/lib/data/lists";
import { cn } from "@/lib/utils";
import { drinkWindow, StarRating, WINE_STATUS, WineLabel, wineOrigin, wineTitle } from "./shared";

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

export function WineList() {
  const list = useWines();
  const tastings = useTastings();
  const links = useRecipeWines();
  const media = useMedia();
  const now = useNow();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const status = params.get("status") as WineStatus | null;
  const q = params.get("q") ?? "";
  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const terms = fold(q).split(/\s+/).filter(Boolean);
  const filtered = list
    .filter((w) => !status || w.status === status)
    .filter((w) => {
      const hay = fold([w.producer, w.name, w.vintage, w.country, w.region, w.appellation, w.style, ...w.grapes].filter(Boolean).join(" "));
      return terms.every((t) => hay.includes(t));
    })
    .sort((a, b) => (a.producer ?? a.name).localeCompare(b.producer ?? b.name, "de-CH") || (a.vintage ?? 0) - (b.vintage ?? 0));
  const count = (s: WineStatus) => list.filter((w) => w.status === s).length;
  const bottles = list.filter((w) => w.status === "cellar").reduce((n, w) => n + (w.bottles ?? 0), 0);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Meine Weinwelt"
        title="Weine"
        intro={list.length ? `${count("cellar")} Weine im Keller (${bottles} Flaschen) · ${count("drunk")} getrunken · ${count("wishlist")} auf der Wunschliste` : "Getrunken, im Keller, Wunschliste – mit Verkostungen und passenden Rezepten."}
        actions={
          <ButtonLink href="/wine/edit">
            <Plus /> Wein hinzufügen
          </ButtonLink>
        }
      />
      <div className="mb-8 flex flex-col gap-4 border-b border-line pb-5">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.6} />
          <input
            type="search"
            value={q}
            onChange={(e) => set("q", e.target.value || null)}
            placeholder="Produzent, Wein, Region, Rebsorte …"
            className="h-11 w-full rounded-md border border-line-strong bg-surface pl-10 pr-3 text-[15px] placeholder:text-muted/70 focus-visible:border-foreground focus-visible:outline-none"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          {([null, "cellar", "drunk", "wishlist"] as const).map((s) => (
            <button
              key={s ?? "all"}
              type="button"
              onClick={() => set("status", s)}
              aria-pressed={status === s}
              className={cn("rounded-full border px-3.5 py-1.5 text-[13px]", status === s ? "border-foreground bg-inverse text-on-inverse" : "border-line-strong text-muted hover:text-foreground")}
            >
              {s ? `${WINE_STATUS[s]} (${count(s)})` : `Alle (${list.length})`}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyHint action={<ButtonLink href="/wine/edit" variant="outline">Ersten Wein erfassen</ButtonLink>}>
          {list.length ? "Keine Weine für diese Auswahl." : "Noch keine Weine erfasst."}
        </EmptyHint>
      ) : (
        <ul className="grid gap-x-8 gap-y-2 md:grid-cols-2">
          {filtered.map((w) => {
            const win = now ? drinkWindow(w, now.getFullYear()) : null;
            const nT = tastings.filter((t) => t.wine_id === w.id).length;
            const nR = links.filter((l) => l.wine_id === w.id).length;
            return (
              <li key={w.id}>
                <Link href={`/wine/${w.id}`} className="flex gap-4 border-b border-line py-4 hover:bg-sunken/50">
                  <WineLabel wine={w} media={media} className="h-24 w-[4.5rem] shrink-0 rounded-sm" />
                  <div className="min-w-0 flex-1">
                    <p className="eyebrow truncate">{w.producer ?? "Produzent offen"}</p>
                    <p className="display mt-0.5 text-[1.35rem] leading-tight">{wineTitle(w)}</p>
                    <p className="mt-1 truncate text-[12.5px] text-muted">{[wineOrigin(w), w.grapes.join(", ")].filter(Boolean).join(" · ")}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Badge tone={w.status === "cellar" ? "accent" : w.status === "wishlist" ? "gold" : "neutral"}>
                        {WINE_STATUS[w.status]}
                        {w.status === "cellar" && w.bottles ? ` · ${w.bottles} Fl.` : ""}
                      </Badge>
                      {win && <Badge tone={win.tone === "ok" ? "outline" : "neutral"}>{win.text}</Badge>}
                      {w.personal_rating ? <StarRating value={w.personal_rating} size="sm" /> : null}
                      {nT > 0 && <span className="text-[12px] text-muted">{nT} {nT === 1 ? "Verkostung" : "Verkostungen"}</span>}
                      {nR > 0 && <span className="text-[12px] text-muted">· {nR} {nR === 1 ? "Rezept" : "Rezepte"}</span>}
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
