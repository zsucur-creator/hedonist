"use client";

import { ArrowLeft, Eye } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RecipeRow } from "@/components/dashboard/recipe-card";
import { InspirationPanel, MenusPanel } from "@/components/dashboard/side-panels";
import { StatsStrip } from "@/components/dashboard/stats";
import { Badge } from "@/components/ui/badge";
import { EmptyHint, PageHeader, SectionHeader } from "@/components/ui/section";
import { useMembers } from "@/lib/auth/admin";
import { loadDB } from "@/lib/data/remote";
import { computeStats } from "@/lib/data/selectors";
import type { HedonistDB } from "@/lib/data/types";
import { formatCHF, formatDate } from "@/lib/format";
import { RESTAURANT_STATUS } from "@/lib/labels";

/** Read-only view of a member's content for admins. RLS allows admins SELECT only. */
export function MemberView() {
  const id = useSearchParams().get("u") ?? "";
  const { isAdmin, members } = useMembers();
  const member = members.find((m) => m.id === id);
  const [db, setDb] = useState<HedonistDB | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAdmin || !id) return;
    let alive = true;
    loadDB(id)
      .then((d) => alive && setDb(d))
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [isAdmin, id]);

  if (!isAdmin) return <EmptyHint>Diese Ansicht ist nur für Administratoren.</EmptyHint>;

  const restaurantName = new Map(db?.restaurants.map((r) => [r.id, r.name]));

  return (
    <div className="animate-fade-up">
      <Link href="/settings#mitglieder" className="mb-6 inline-flex items-center gap-1.5 text-[13px] text-accent-ink hover:underline">
        <ArrowLeft className="size-3.5" /> Mitglieder
      </Link>
      <PageHeader eyebrow="Mitglied · nur lesen" title={member?.email ?? "Mitglied"} />
      <p className="-mt-6 mb-10 inline-flex items-center gap-2 rounded-md bg-sunken px-3 py-2 text-[12.5px] text-muted">
        <Eye className="size-3.5" /> Administrator-Ansicht. Inhalte können nicht verändert werden.
      </p>
      {error && <p className="text-[14px] text-danger">{error}</p>}
      {!db && !error && <p className="eyebrow animate-pulse">Wird geladen …</p>}
      {db && (
        <div className="flex flex-col gap-14">
          <StatsStrip stats={computeStats(db)} year={new Date().getFullYear()} />
          <div className="grid gap-14 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
            <div className="flex min-w-0 flex-col gap-14">
              <section>
                <SectionHeader title={`Rezepte (${db.recipes.length})`} />
                {db.recipes.length ? <ul className="divide-y divide-line">{db.recipes.map((r) => <RecipeRow key={r.id} recipe={r} />)}</ul> : <EmptyHint>Keine Rezepte.</EmptyHint>}
              </section>
              <section>
                <SectionHeader title={`Restaurantbesuche (${db.visits.length})`} />
                {db.visits.length ? (
                  <ul className="divide-y divide-line">
                    {[...db.visits].sort((a, b) => b.visitedOn.localeCompare(a.visitedOn)).map((v) => (
                      <li key={v.id} className="flex items-baseline gap-3 py-3 text-[14px]">
                        <span className="w-24 shrink-0 text-muted tabular">{formatDate(v.visitedOn)}</span>
                        <span className="flex-1 truncate">{restaurantName.get(v.restaurantId) ?? "–"}</span>
                        {v.spendChf !== undefined && <span className="text-muted tabular">{formatCHF(v.spendChf)}</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyHint>Keine Besuche.</EmptyHint>
                )}
              </section>
            </div>
            <aside className="flex min-w-0 flex-col gap-14">
              <section>
                <SectionHeader title={`Restaurants (${db.restaurants.length})`} />
                {db.restaurants.length ? (
                  <ul className="divide-y divide-line">
                    {db.restaurants.map((r) => (
                      <li key={r.id} className="flex items-baseline gap-3 py-3">
                        <span className="min-w-0 flex-1 truncate text-[14px]">
                          {r.name} <span className="text-muted">· {r.city}</span>
                        </span>
                        <Badge tone="outline">{RESTAURANT_STATUS[r.status]}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyHint>Keine Restaurants.</EmptyHint>
                )}
              </section>
              <MenusPanel menus={db.menus} />
              <InspirationPanel items={db.inspirations} />
            </aside>
          </div>
        </div>
      )}
    </div>
  );
}
