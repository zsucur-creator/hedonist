"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useDB } from "@/lib/data/hooks";
import { COOKBOOK_MENU, GROUP_LABELS, MODULES, type ModuleDef, nestedCollections } from "@/lib/modules";
import { recipeCategories } from "@/lib/recipes/query";
import { cn } from "@/lib/utils";

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({ m, onNavigate, activeOverride }: { m: ModuleDef; onNavigate?: () => void; activeOverride?: boolean }) {
  const pathname = usePathname();
  const active = activeOverride ?? isActive(pathname, m.href);
  const Icon = m.icon;
  return (
    <Link
      href={m.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-md px-3 py-2 text-[14px] text-muted transition-colors hover:text-foreground",
        active && "bg-sunken text-foreground",
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-gold" aria-hidden />}
      <Icon className="size-[17px] shrink-0" strokeWidth={1.6} />
      <span className="flex-1">{m.label}</span>
      {m.status === "planned" && (
        <span className="text-[10px] tracking-wider text-muted/80" title={`Geplant für Phase ${m.phase}`}>
          P{m.phase}
        </span>
      )}
    </Link>
  );
}

/** Kochbuch section: Alle Rezepte → categories (agreed order) → Favoriten → Neues Rezept. */
function CookbookNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const db = useDB();
  const onList = pathname === "/recipes";
  const cat = params.get("cat");
  const coll = params.get("coll");
  const fav = params.get("fav") === "1";
  const live = db.recipes.filter((r) => !r.archivedAt);
  const count = (query: string) => {
    const q = new URLSearchParams(query);
    if (q.get("coll")) return live.filter((r) => r.collections.includes(q.get("coll")!)).length;
    const nested = nestedCollections(q.get("cat"));
    return live.filter((r) => recipeCategories(r).includes(q.get("cat")!) && !r.collections.some((c) => nested.includes(c))).length;
  };
  const mod = (k: string) => MODULES.find((m) => m.key === k)!;

  return (
    <div className="flex flex-col gap-0.5">
      <p className="eyebrow mb-1.5 px-3">{GROUP_LABELS.cookbook}</p>
      <NavItem m={mod("recipes")} onNavigate={onNavigate} activeOverride={onList && !cat && !coll && !fav} />
      <div className="my-0.5 ml-[1.35rem] flex flex-col border-l border-line pl-2">
        {COOKBOOK_MENU.map((e) => {
          const n = count(e.query);
          if (!e.always && n === 0) return null;
          const q = new URLSearchParams(e.query);
          const active = onList && (q.get("cat") ? cat === q.get("cat") : coll === q.get("coll"));
          return (
            <Link
              key={e.label}
              href={`/recipes?${e.query}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[13.5px] text-muted transition-colors hover:text-foreground",
                e.parent && "ml-3 text-[13px]",
                active && "bg-sunken text-foreground",
              )}
            >
              <span className="flex-1 truncate">{e.label}</span>
              <span className="text-[11px] tabular text-muted/80">{n || ""}</span>
            </Link>
          );
        })}
      </div>
      <NavItem m={mod("favorites")} onNavigate={onNavigate} activeOverride={onList && fav} />
      <NavItem m={mod("new-recipe")} onNavigate={onNavigate} activeOverride={pathname === "/recipes/edit" && !params.get("id")} />
    </div>
  );
}

/** Grouped module list used by the desktop sidebar and the mobile sheet. */
export function ModuleNav({ onNavigate }: { onNavigate?: () => void }) {
  const groups = (["main", "kitchen", "discover"] as const).map((g) => ({
    g,
    items: MODULES.filter((m) => m.group === g),
  }));
  return (
    <nav aria-label="Module" className="flex flex-col gap-6">
      {groups.map(({ g, items }) => (
        <div key={g} className="contents">
          <div className="flex flex-col gap-0.5">
            {GROUP_LABELS[g] && <p className="eyebrow mb-1.5 px-3">{GROUP_LABELS[g]}</p>}
            {items.map((m) => (
              <NavItem key={m.key} m={m} onNavigate={onNavigate} />
            ))}
          </div>
          {g === "main" && <CookbookNav onNavigate={onNavigate} />}
        </div>
      ))}
    </nav>
  );
}

export function SettingsNavItem({ onNavigate }: { onNavigate?: () => void }) {
  return <NavItem m={MODULES.find((m) => m.key === "settings")!} onNavigate={onNavigate} />;
}
