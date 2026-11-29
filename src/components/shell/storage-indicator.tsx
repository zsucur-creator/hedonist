"use client";

import { HardDrive } from "lucide-react";
import Link from "next/link";
import { useStoreError } from "@/lib/data/hooks";
import { cn } from "@/lib/utils";

/** Persistent, honest hint that data currently lives only in this browser. */
export function StorageIndicator({ className }: { className?: string }) {
  const error = useStoreError();
  return (
    <Link
      href="/settings#daten"
      className={cn(
        "flex items-start gap-2.5 rounded-md border px-3 py-2.5 text-[12px] leading-snug",
        error ? "border-danger/40 bg-danger-soft text-danger" : "border-line text-muted hover:bg-sunken",
        className,
      )}
    >
      <HardDrive className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.6} />
      <span>
        <span className="block font-medium text-foreground">{error ? "Speicherproblem" : "Lokaler Modus"}</span>
        {error ? error.message : "Daten nur in diesem Browser. Cloud-Sync folgt mit Supabase."}
      </span>
    </Link>
  );
}
