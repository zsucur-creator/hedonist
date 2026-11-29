/**
 * Quantity scaling and formatting.
 * New quantity = original × desired / original servings.
 * Originals are never modified; non-scalable items (Prise, «nach Geschmack»)
 * keep their amount. Temperatures and times are text and never scaled.
 */
import type { Ingredient } from "@/lib/data/types";

const nf = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 2 });

export function scaleFactor(originalServings: number, desired: number): number {
  if (!originalServings || originalServings <= 0) return 1;
  return desired / originalServings;
}

/** Sensible rounding per unit so scaled amounts stay practical. */
export function roundFor(value: number, unit?: string): number {
  if (!Number.isFinite(value)) return value;
  const u = (unit ?? "").toLowerCase();
  if (u === "g" || u === "ml") {
    if (value >= 100) return Math.round(value / 5) * 5;
    if (value >= 10) return Math.round(value);
    return Math.round(value * 10) / 10;
  }
  if (u === "kg" || u === "l") return Math.round(value * 100) / 100;
  if (u === "el" || u === "tl") return Math.round(value * 4) / 4; // quarter spoons
  // pieces, cloves, sprigs, fillets …
  return Math.round(value * 2) / 2;
}

const FRACTIONS: [number, string][] = [
  [0.25, "¼"],
  [0.5, "½"],
  [0.75, "¾"],
];

/** 1.5 → «1½» for spoons and pieces, «1.5» for metric units. */
export function formatAmount(value: number, unit?: string): string {
  const metric = ["g", "kg", "ml", "l"].includes((unit ?? "").toLowerCase());
  if (!metric) {
    const whole = Math.floor(value);
    const frac = value - whole;
    const f = FRACTIONS.find(([v]) => Math.abs(v - frac) < 0.01);
    if (f) return `${whole > 0 ? whole : ""}${f[1]}`;
  }
  return nf.format(value);
}

export interface ScaledIngredient {
  ingredient: Ingredient;
  quantity?: number;
  quantityMax?: number;
  /** Human-readable amount incl. unit, e.g. «100–150 ml», «1 Prise». */
  amountText: string;
  scaled: boolean;
}

export function scaleIngredient(ing: Ingredient, factor: number): ScaledIngredient {
  if (ing.quantity === undefined) return { ingredient: ing, amountText: "", scaled: false };
  const apply = ing.scalable && factor !== 1;
  const q = apply ? roundFor(ing.quantity * factor, ing.unit) : ing.quantity;
  const qm = ing.quantityMax === undefined ? undefined : apply ? roundFor(ing.quantityMax * factor, ing.unit) : ing.quantityMax;
  const amount = qm !== undefined ? `${formatAmount(q, ing.unit)}–${formatAmount(qm, ing.unit)}` : formatAmount(q, ing.unit);
  return {
    ingredient: ing,
    quantity: q,
    quantityMax: qm,
    amountText: ing.unit ? `${amount} ${ing.unit}` : amount,
    scaled: apply,
  };
}
