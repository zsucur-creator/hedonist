import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-md border border-line-strong bg-surface px-3.5 text-[15px] placeholder:text-muted/70 focus-visible:border-foreground focus-visible:outline-none",
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-muted">{hint}</span>}
    </label>
  );
}

export function FormMessage({ tone = "error", children }: { tone?: "error" | "ok"; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={cn("rounded-md px-3 py-2 text-[13px]", tone === "error" ? "bg-danger-soft text-danger" : "bg-accent-soft text-accent-ink")}>
      {children}
    </p>
  );
}
