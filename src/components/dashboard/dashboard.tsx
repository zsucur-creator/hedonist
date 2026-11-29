"use client";

import { ArrowUpRight, NotebookPen, UserPlus } from "lucide-react";
import { DailySuggestion } from "@/components/ai/daily-suggestion";
import { QuickPhoto } from "@/components/ai/hedonist-ki";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyHint, SectionHeader } from "@/components/ui/section";
import { useMembers } from "@/lib/auth/admin";
import { useDB, useMedia, useNow, useStoreState } from "@/lib/data/hooks";
import {
  computeStats,
  favoriteRecipes,
  isEmpty,
  recentInspirations,
  recentRecipes,
  recipesInDevelopment,
  restaurantWishlist,
  savedRestaurants,
  upcomingMenus,
} from "@/lib/data/selectors";
import { store } from "@/lib/data/store";
import { formatLongDate, greeting } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RecipeCard, RecipeRow } from "./recipe-card";
import { InspirationPanel, MenusPanel, RestaurantsPanel } from "./side-panels";
import { StatsStrip } from "./stats";

function QuickAction({ href, icon: Icon, title, hint }: { href: string; icon: typeof NotebookPen; title: string; hint: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-4 rounded-lg border border-line bg-surface px-5 py-4 transition-colors hover:border-line-strong hover:bg-sunken"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
        <Icon className="size-[18px]" strokeWidth={1.6} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium">{title}</span>
        <span className="block truncate text-[12.5px] text-muted">{hint}</span>
      </span>
      <ArrowUpRight className="size-4 text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </Link>
  );
}

function Onboarding() {
  const { busy, error } = useStoreState();
  return (
    <section className="animate-fade-up rounded-lg border border-line bg-surface p-6 md:p-10">
      <p className="eyebrow">Erste Schritte</p>
      <h2 className="display mt-2 text-3xl md:text-4xl">Dein HEDONIST ist noch leer.</h2>
      <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-muted">
        Hier erscheinen bald deine Rezeptentwicklungen, Lieblingsgerichte, geplanten Menüs und Restaurants. Um die Oberfläche
        schon jetzt zu erkunden, kannst du fiktive Beispieldaten laden. Sie sind überall als «Beispiel» markiert und lassen
        sich in den Einstellungen mit einem Klick wieder entfernen.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void store.addSample().catch(() => {})}>
          {busy ? "Wird geladen …" : "Beispieldaten laden"}
        </Button>
        <ButtonLink href="/settings#daten" variant="outline">
          Backup importieren
        </ButtonLink>
      </div>
      {error && <p className="mt-4 text-[13px] text-danger">{error}</p>}
    </section>
  );
}

function AccessRequestsBanner() {
  const { pending } = useMembers();
  if (!pending.length) return null;
  return (
    <Link
      href="/settings#mitglieder"
      className="flex items-center gap-4 rounded-lg border border-gold/60 bg-gold-soft/50 px-5 py-4 transition-colors hover:bg-gold-soft"
    >
      <UserPlus className="size-5 shrink-0 text-foreground" strokeWidth={1.6} />
      <span className="flex-1 text-[14.5px]">
        {pending.length === 1 ? "1 Person wartet" : `${pending.length} Personen warten`} auf deine Freigabe.
      </span>
      <ArrowUpRight className="size-4 text-muted" />
    </Link>
  );
}

export function Dashboard() {
  const db = useDB();
  const media = useMedia();
  const now = useNow();
  const { phase } = useStoreState();

  const recent = recentRecipes(db);
  const favorites = favoriteRecipes(db);
  const development = recipesInDevelopment(db);

  return (
    <div className="flex flex-col gap-14 md:gap-16">
      <header className={cn("transition-opacity duration-500", now ? "opacity-100" : "opacity-0")}>
        <p className="eyebrow">{now ? formatLongDate(now) : " "}</p>
        <h1 className="display mt-3 text-[2.75rem] md:text-7xl">{now ? `${greeting(now)}.` : " "}</h1>
        <p className="mt-3 font-serif text-xl italic text-muted md:text-2xl">Discover. Create. Cook. Experience.</p>

        <div className="mt-8 grid gap-4 lg:max-w-3xl">
          <QuickPhoto />
          <DailySuggestion />
          <QuickAction href="/recipes/edit" icon={NotebookPen} title="Neues Rezept" hint="Von Hand ins Kochbuch eintragen" />
        </div>
      </header>

      <AccessRequestsBanner />

      {!now || phase === "idle" || (phase === "loading" && isEmpty(db)) ? (
        <p className="eyebrow animate-pulse">Daten werden geladen …</p>
      ) : phase === "error" && isEmpty(db) ? (
        <p className="text-[14px] text-danger">Deine Daten konnten nicht geladen werden. Bitte lade die Seite neu.</p>
      ) : isEmpty(db) ? (
        <Onboarding />
      ) : (
        <>
          <StatsStrip stats={computeStats(db, now)} year={now.getFullYear()} />

          <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12 xl:gap-16">
            <div className="flex min-w-0 flex-col gap-14">
              <section>
                <SectionHeader eyebrow="Kochbuch" title="Zuletzt bearbeitet" href="/recipes?sort=updated" linkLabel="Alle Rezepte" />
                {recent.length === 0 ? (
                  <EmptyHint>Noch keine Rezepte.</EmptyHint>
                ) : (
                  <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                    {recent.slice(0, 3).map((r) => (
                      <RecipeCard key={r.id} recipe={r} media={media} />
                    ))}
                  </div>
                )}
              </section>

              <section>
                <SectionHeader eyebrow="Werkstatt" title="Entwürfe" href="/recipes?status=development" />
                {development.length === 0 ? (
                  <EmptyHint>Keine Rezepte in Entwicklung.</EmptyHint>
                ) : (
                  <ul className="divide-y divide-line">{development.map((r) => <RecipeRow key={r.id} recipe={r} />)}</ul>
                )}
              </section>

              <section>
                <SectionHeader eyebrow="Kochbuch" title="Lieblingsrezepte" href="/recipes?fav=1" />
                {favorites.length === 0 ? (
                  <EmptyHint>Markiere Rezepte als Favorit, um sie hier zu sehen.</EmptyHint>
                ) : (
                  <ul className="divide-y divide-line">{favorites.map((r) => <RecipeRow key={r.id} recipe={r} />)}</ul>
                )}
              </section>
            </div>

            <aside className="flex min-w-0 flex-col gap-14">
              <MenusPanel menus={upcomingMenus(db, now)} />
              <RestaurantsPanel wishlist={restaurantWishlist(db)} saved={savedRestaurants(db)} />
              <InspirationPanel items={recentInspirations(db, 3)} />
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
