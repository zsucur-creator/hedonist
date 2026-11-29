import type { Stats } from "@/lib/data/selectors";
import { formatCHF } from "@/lib/format";

export function StatsStrip({ stats, year }: { stats: Stats; year: number }) {
  const items = [
    { label: "Rezepte", value: String(stats.recipes), hint: `${stats.byStatus.final} freigegeben${stats.byStatus.tested ? ` · ${stats.byStatus.tested} getestet` : ""}` },
    { label: "Entwürfe", value: String(stats.byStatus.development + stats.byStatus.idea), hint: stats.byStatus.idea ? `davon ${stats.byStatus.idea} ${stats.byStatus.idea === 1 ? "Idee" : "Ideen"}` : "noch nicht freigegeben" },
    { label: "Gekocht", value: String(stats.cookedSessions), hint: stats.cookedSessions === 1 ? "Kochsession" : "Kochsessions" },
    { label: "Restaurants", value: String(stats.restaurantsVisited), hint: `${stats.wishlist} auf der Wunschliste` },
    { label: `Besuche ${year}`, value: String(stats.visitsThisYear), hint: stats.spendThisYearChf ? formatCHF(stats.spendThisYearChf) : "–" },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-6 border-y border-line py-6 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="eyebrow">{i.label}</dt>
          <dd className="display mt-2 text-4xl tabular">{i.value}</dd>
          <dd className="mt-1 truncate text-[12px] text-muted tabular">{i.hint}</dd>
        </div>
      ))}
    </dl>
  );
}
