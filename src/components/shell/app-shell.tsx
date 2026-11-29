"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { moduleByKey } from "@/lib/modules";
import { cn } from "@/lib/utils";
import { KiAssistant } from "@/components/ai/ki-assistant";
import { AuthGate } from "./auth-gate";
import { isActive, ModuleNav, SettingsNavItem } from "./nav";
import { StorageIndicator } from "./storage-indicator";
import { ThemeSwitch } from "./theme";
import { Wordmark } from "./wordmark";

const MOBILE_TABS = ["dashboard", "recipes", "shopping", "cooking"].map(moduleByKey);
const SHORT: Record<string, string> = { dashboard: "Start", recipes: "Rezepte", shopping: "Einkauf", cooking: "Kochen" };

export function AppShell({ children }: { children: ReactNode }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (sheetOpen && !d.open) d.showModal();
    if (!sheetOpen && d.open) d.close();
  }, [sheetOpen]);

  const moreActive = !MOBILE_TABS.some((m) => isActive(pathname, m.href));

  return (
    <AuthGate>
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr] print:block">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface focus:p-2">
        Zum Inhalt springen
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-4 py-7 lg:flex print:hidden">
        <Wordmark withClaim className="px-3" />
        <div className="mt-10 flex-1 overflow-y-auto">
          <ModuleNav />
        </div>
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <SettingsNavItem />
          <StorageIndicator />
          <ThemeSwitch compact />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-background/92 px-4 backdrop-blur lg:hidden print:hidden">
        <Wordmark />
        <button
          onClick={() => setSheetOpen(true)}
          className="-mr-2 inline-flex size-11 items-center justify-center rounded-md"
          aria-label="Navigation öffnen"
        >
          <Menu className="size-5" strokeWidth={1.6} />
        </button>
      </header>

      <main id="main" className="min-w-0 px-5 pb-28 pt-8 md:px-10 md:pt-12 lg:px-14 lg:pb-20 xl:px-20 print:p-0">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </main>

      {/* Mobile bottom tabs */}
      <nav
        aria-label="Schnellnavigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden print:hidden"
      >
        {MOBILE_TABS.map((m) => {
          const active = isActive(pathname, m.href);
          const Icon = m.icon;
          return (
            <Link
              key={m.key}
              href={m.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] text-muted", active && "text-foreground")}
            >
              <Icon className="size-5" strokeWidth={active ? 1.9 : 1.5} />
              {SHORT[m.key] ?? m.label}
            </Link>
          );
        })}
        <button
          onClick={() => setSheetOpen(true)}
          className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] text-muted", moreActive && "text-foreground")}
        >
          <Menu className="size-5" strokeWidth={1.5} />
          Mehr
        </button>
      </nav>

      <KiAssistant />

      {/* Mobile navigation sheet */}
      <dialog
        ref={dialog}
        onClose={() => setSheetOpen(false)}
        onClick={(e) => e.target === dialog.current && setSheetOpen(false)}
        className="m-0 ml-auto h-dvh max-h-none w-[min(340px,88vw)] max-w-none overflow-y-auto overscroll-contain bg-background p-0 text-foreground backdrop:bg-black/35 lg:hidden"
      >
        <div className="flex min-h-full flex-col px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5">
          <div className="mb-6 flex items-center justify-between px-3">
            <Wordmark withClaim />
            <button onClick={() => setSheetOpen(false)} className="inline-flex size-11 items-center justify-center" aria-label="Navigation schliessen">
              <X className="size-5" strokeWidth={1.6} />
            </button>
          </div>
          <div className="flex-1">
            <ModuleNav onNavigate={() => setSheetOpen(false)} />
          </div>
          <div className="mt-6 flex flex-col gap-3 border-t border-line pt-4">
            <SettingsNavItem onNavigate={() => setSheetOpen(false)} />
            <StorageIndicator />
            <ThemeSwitch />
          </div>
        </div>
      </dialog>
    </div>
    </AuthGate>
  );
}
