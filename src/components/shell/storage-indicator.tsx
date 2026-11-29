"use client";

import { Cloud, CloudOff, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useSession } from "@/lib/auth/session";
import { useStoreState } from "@/lib/data/hooks";
import { cn } from "@/lib/utils";

/** Account + sync status in the sidebar. */
export function StorageIndicator({ className }: { className?: string }) {
  const s = useStoreState();
  const session = useSession();
  const error = s.phase === "error" || s.error;
  const Icon = error ? CloudOff : s.phase === "loading" || s.busy ? LoaderCircle : Cloud;
  return (
    <Link
      href="/settings#konto"
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-[12px] leading-snug",
        error ? "border-danger/40 bg-danger-soft text-danger" : "border-line text-muted hover:bg-sunken",
        className,
      )}
    >
      <Icon className={cn("mt-0.5 size-3.5 shrink-0", (s.phase === "loading" || s.busy) && "animate-spin")} strokeWidth={1.6} />
      <span className="min-w-0">
        <span className="block truncate font-medium text-foreground">
          {session.status === "signedIn" ? session.email : "Konto"}
        </span>
        {error ? "Synchronisierung fehlgeschlagen" : s.busy ? "Wird gespeichert …" : s.phase === "loading" ? "Wird geladen …" : "Gespeichert in der Cloud (Zürich)"}
      </span>
    </Link>
  );
}
