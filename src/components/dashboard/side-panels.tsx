"use client";

import { CalendarDays, Users } from "lucide-react";
import { useState } from "react";
import { Badge, SampleBadge } from "@/components/ui/badge";
import { EmptyHint, SectionHeader } from "@/components/ui/section";
import type { Inspiration, Menu, Restaurant } from "@/lib/data/types";
import { formatDate, formatTime } from "@/lib/format";
import { INSPIRATION_KIND, MENU_STATUS, priceLevel, RESTAURANT_STATUS } from "@/lib/labels";
import { cn } from "@/lib/utils";

export function MenusPanel({ menus }: { menus: Menu[] }) {
  return (
    <section>
      <SectionHeader eyebrow="Menu Studio" title="Geplante Menüs" href="/menus" />
      {menus.length === 0 ? (
        <EmptyHint>Noch keine Menüs geplant.</EmptyHint>
      ) : (
        <ul className="flex flex-col gap-3">
          {menus.map((m) => (
            <li key={m.id} className="rounded-md border border-line bg-surface p-4">
              <div className="flex items-center gap-2">
                <Badge tone="gold">{MENU_STATUS[m.status]}</Badge>
                {m.sample && <SampleBadge />}
              </div>
              <p className="display mt-2 text-xl">{m.title}</p>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted tabular">
                {m.eventAt && (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-3.5" strokeWidth={1.6} />
                    {formatDate(m.eventAt)}, {formatTime(m.eventAt)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Users className="size-3.5" strokeWidth={1.6} />
                  {m.guests} Gäste
                </span>
                <span>{m.courses.length} Gänge</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RestaurantRow({ r }: { r: Restaurant }) {
  return (
    <li className="flex items-baseline gap-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{r.name}</p>
        <p className="truncate text-[12.5px] text-muted">
          {[r.city, r.cuisine, priceLevel(r.priceLevel)].filter(Boolean).join(" · ")}
        </p>
      </div>
      {r.sample && <SampleBadge />}
      <Badge tone={r.status === "reserved" ? "accent" : "outline"}>{RESTAURANT_STATUS[r.status]}</Badge>
    </li>
  );
}

export function RestaurantsPanel({ wishlist, saved }: { wishlist: Restaurant[]; saved: Restaurant[] }) {
  const [tab, setTab] = useState<"wish" | "saved">("wish");
  const list = tab === "wish" ? wishlist : saved;
  return (
    <section>
      <SectionHeader eyebrow="Restaurant Collection" title="Restaurants" href="/restaurants" />
      <div role="tablist" className="mb-1 flex gap-5 text-[13px]">
        {(
          [
            ["wish", "Wunschliste", wishlist.length],
            ["saved", "Favoriten & besucht", saved.length],
          ] as const
        ).map(([k, label, n]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px border-b pb-1.5 text-muted transition-colors",
              tab === k ? "border-foreground text-foreground" : "border-transparent hover:text-foreground",
            )}
          >
            {label} <span className="tabular">({n})</span>
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <div className="mt-3">
          <EmptyHint>{tab === "wish" ? "Deine Wunschliste ist leer." : "Noch keine besuchten Restaurants."}</EmptyHint>
        </div>
      ) : (
        <ul className="divide-y divide-line">{list.map((r) => <RestaurantRow key={r.id} r={r} />)}</ul>
      )}
    </section>
  );
}

export function InspirationPanel({ items }: { items: Inspiration[] }) {
  return (
    <section>
      <SectionHeader eyebrow="Culinary Inspiration" title="Inspiration" href="/inspiration" />
      {items.length === 0 ? (
        <EmptyHint>Halte hier Gerichte, Techniken und Kombinationen fest.</EmptyHint>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((i) => (
            <li key={i.id} className="border-l-2 border-gold/70 pl-4">
              <p className="eyebrow flex items-center gap-2">
                {INSPIRATION_KIND[i.kind]} {i.sample && <SampleBadge />}
              </p>
              <p className="display mt-1 text-lg leading-snug">{i.title}</p>
              {i.body && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{i.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
