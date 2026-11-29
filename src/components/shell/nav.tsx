"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GROUP_LABELS, MODULES, type ModuleDef } from "@/lib/modules";
import { cn } from "@/lib/utils";

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({ m, onNavigate }: { m: ModuleDef; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = isActive(pathname, m.href);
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

/** Grouped module list used by the desktop sidebar and the mobile sheet. */
export function ModuleNav({ onNavigate }: { onNavigate?: () => void }) {
  const groups = (["main", "cookbook", "kitchen", "discover"] as const).map((g) => ({
    g,
    items: MODULES.filter((m) => m.group === g),
  }));
  return (
    <nav aria-label="Module" className="flex flex-col gap-6">
      {groups.map(({ g, items }) => (
        <div key={g} className="flex flex-col gap-0.5">
          {GROUP_LABELS[g] && <p className="eyebrow mb-1.5 px-3">{GROUP_LABELS[g]}</p>}
          {items.map((m) => (
            <NavItem key={m.key} m={m} onNavigate={onNavigate} />
          ))}
        </div>
      ))}
    </nav>
  );
}

export function SettingsNavItem({ onNavigate }: { onNavigate?: () => void }) {
  return <NavItem m={MODULES.find((m) => m.key === "settings")!} onNavigate={onNavigate} />;
}
