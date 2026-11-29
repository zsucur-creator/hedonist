/**
 * Validation for persisted data and JSON imports.
 * Items are validated for the fields the app relies on; unknown fields are
 * preserved so newer exports can be read by older versions without loss.
 */
import { z } from "zod";
import { SCHEMA_VERSION, type HedonistDB } from "./types";

const id = z.string().min(1);
const iso = z.string().min(1);
const base = { id, createdAt: iso.optional() };

const recipe = z.looseObject({
  ...base,
  title: z.string().min(1),
  status: z.enum(["idea", "development", "tested", "final"]),
  isFavorite: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  versions: z.array(z.looseObject({ id, versionNumber: z.number().int().positive(), servings: z.number().positive() })).default([]),
  updatedAt: iso,
});
const restaurant = z.looseObject({
  ...base,
  name: z.string().min(1),
  status: z.enum(["discovered", "wishlist", "visit_planned", "reserved", "visited", "favorite", "revisit"]),
  isFavorite: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  awards: z.array(z.looseObject({ id, guide: z.enum(["michelin", "gaultmillau", "other"]), award: z.string() })).default([]),
});
const visit = z.looseObject({ ...base, restaurantId: id, visitedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });
const inspiration = z.looseObject({ ...base, title: z.string().min(1), kind: z.string(), tags: z.array(z.string()).default([]) });
const menu = z.looseObject({ ...base, title: z.string().min(1), guests: z.number().int().positive(), courses: z.array(z.looseObject({ id })).default([]) });
const session = z.looseObject({ ...base, recipeId: id, versionId: id, servings: z.number().positive(), status: z.string() });
const link = z.looseObject({ ...base, fromType: z.string(), fromId: id, toType: z.string(), toId: id });
const equipment = z.looseObject({ id, name: z.string().min(1), quantity: z.number().int().positive().default(1) });

export const dbSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  profile: z.looseObject({ aiMonthlyBudgetChf: z.number().nonnegative().default(10) }).default({ aiMonthlyBudgetChf: 10 }),
  equipment: z.array(equipment).default([]),
  recipes: z.array(recipe).default([]),
  cookingSessions: z.array(session).default([]),
  restaurants: z.array(restaurant).default([]),
  visits: z.array(visit).default([]),
  inspirations: z.array(inspiration).default([]),
  links: z.array(link).default([]),
  menus: z.array(menu).default([]),
});

export type ParseResult = { ok: true; db: HedonistDB } | { ok: false; error: string };

export function parseDB(input: unknown): ParseResult {
  const r = dbSchema.safeParse(input);
  if (r.success) return { ok: true, db: r.data as unknown as HedonistDB };
  const first = r.error.issues[0];
  return { ok: false, error: `${first.path.join(".") || "Datei"}: ${first.message}` };
}
