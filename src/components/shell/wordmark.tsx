import Link from "next/link";
import { cn } from "@/lib/utils";

export function Wordmark({ className, withClaim = false }: { className?: string; withClaim?: boolean }) {
  return (
    <Link href="/" className={cn("group block", className)} aria-label="HEDONIST – zum Dashboard">
      <span className="font-serif text-[1.55rem] font-medium tracking-[0.28em] text-foreground">HEDONIST</span>
      {withClaim && (
        <span className="mt-1 block text-[10.5px] tracking-[0.14em] text-muted">
          Discover. Create. Cook. Experience.
        </span>
      )}
    </Link>
  );
}
