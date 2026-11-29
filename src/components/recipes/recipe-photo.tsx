/* eslint-disable @next/next/no-img-element -- signed Storage URLs; next/image would proxy private photos */
import { ImageOff } from "lucide-react";
import type { MediaItem } from "@/lib/data/remote";
import { cn } from "@/lib/utils";

export function coverFor(media: MediaItem[], recipeId: string): MediaItem | undefined {
  const own = media.filter((m) => m.entity === "recipe" && m.entityId === recipeId);
  return own.find((m) => m.role === "cover") ?? own[0];
}

/** Original dish photo, or an honest placeholder («Foto offen»). */
export function RecipePhoto({ item, alt, className, label, eager }: { item?: MediaItem; alt: string; className?: string; label?: string; eager?: boolean }) {
  if (item?.url) {
    return <img src={item.url} alt={alt} loading={eager ? "eager" : "lazy"} className={cn("h-full w-full bg-sunken object-cover", className)} />;
  }
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-sunken", className)}>
      <div className="aspect-square w-[42%] rounded-full border border-line-strong" aria-hidden />
      <div className="absolute aspect-square w-[27%] rounded-full border border-line" aria-hidden />
      <span className="absolute bottom-3 left-4 inline-flex items-center gap-1.5 text-[11px] tracking-wide text-muted">
        <ImageOff className="size-3" strokeWidth={1.6} /> {label ?? "Foto offen"}
      </span>
    </div>
  );
}
