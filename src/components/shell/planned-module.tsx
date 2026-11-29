import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/section";
import { moduleByKey } from "@/lib/modules";

/**
 * Honest placeholder for modules that are not built yet.
 * Shows the planned scope instead of a simulated UI.
 */
export function PlannedModule({ moduleKey }: { moduleKey: string }) {
  const m = moduleByKey(moduleKey);
  const Icon = m.icon;
  return (
    <div className="animate-fade-up">
      <PageHeader eyebrow={m.description} title={m.label} />
      <div className="grid gap-10 rounded-lg border border-line bg-surface p-6 md:grid-cols-[1fr_1.4fr] md:p-10">
        <div>
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
            <Icon className="size-5" strokeWidth={1.6} />
          </span>
          <Badge tone="gold" className="mt-5">
            Geplant · Phase {m.phase}
          </Badge>
          <p className="display mt-3 text-3xl">Noch nicht verfügbar.</p>
          <p className="mt-3 text-[14px] leading-relaxed text-muted">
            Dieses Modul ist Teil der HEDONIST-Roadmap und wird in Phase {m.phase} als funktionierende Lösung umgesetzt, nicht
            als Attrappe. Bis dahin bleibt diese Seite bewusst leer.
          </p>
          <ButtonLink href="/" variant="outline" className="mt-6">
            Zurück zum Dashboard
          </ButtonLink>
        </div>
        <div>
          <p className="eyebrow mb-4">Geplanter Umfang</p>
          <ul className="flex flex-col divide-y divide-line border-y border-line">
            {m.scope.map((s) => (
              <li key={s} className="flex gap-3 py-3 text-[14px]">
                <Check className="mt-0.5 size-4 shrink-0 text-accent" strokeWidth={1.6} />
                {s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
