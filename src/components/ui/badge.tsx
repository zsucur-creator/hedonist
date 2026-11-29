import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-medium leading-4 tracking-wide",
  {
    variants: {
      tone: {
        neutral: "bg-sunken text-muted",
        accent: "bg-accent-soft text-accent-ink",
        gold: "bg-gold-soft text-foreground",
        outline: "border border-line-strong text-muted",
        sample: "border border-dashed border-gold text-muted",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

export function Badge({ className, tone, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}

/** Shown on every record created from sample data. */
export function SampleBadge() {
  return (
    <Badge tone="sample" title="Beispieldaten – in den Einstellungen entfernbar">
      Beispiel
    </Badge>
  );
}
