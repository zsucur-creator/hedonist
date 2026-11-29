/**
 * HEDONIST domain model.
 * Mirrors supabase/migrations/*_foundation.sql (snake_case → camelCase).
 * Recipes are stored as nested documents here; the Supabase adapter maps
 * them to the relational tables (recipes → recipe_versions →
 * recipe_components → recipe_ingredients / recipe_steps).
 */

export type ID = string;
export type ISODateTime = string; // 2026-11-29T17:30:00.000Z
export type ISODate = string; // 2026-11-29

/** Marks records created by «Beispieldaten laden». They can be removed in one step. */
export interface Provenance {
  sample?: boolean;
}

// ---------- Recipes ------------------------------------------------------

export type RecipeStatus = "idea" | "development" | "tested" | "final";
export type VersionOrigin = "manual" | "ai_proposal" | "import" | "cooking_feedback" | "duplicate";
export type VersionState = "draft" | "proposal" | "active" | "superseded" | "rejected";
export type ComponentKind =
  | "main"
  | "sauce"
  | "puree"
  | "vegetable"
  | "garnish"
  | "crunch"
  | "oil_emulsion"
  | "other";
export type HeatLevel = "none" | "low" | "medium_low" | "medium" | "medium_high" | "high";

export interface IngredientAlternative {
  name: string;
  quantity?: number;
  unit?: string;
  note?: string;
}

export interface Ingredient {
  id: ID;
  name: string;
  quantity?: number;
  /** Upper bound for ranges such as «100–150 ml». */
  quantityMax?: number;
  unit?: string;
  preparation?: string;
  isOptional?: boolean;
  /** false for amounts that should not scale linearly (e.g. «1 Prise Salz»). */
  scalable: boolean;
  alternatives: IngredientAlternative[];
  /** Verbatim source line (import), never modified. */
  originalText?: string;
}

export interface StepIngredientRef {
  ingredientId: ID;
  quantityOverride?: number;
}

export interface RecipeStep {
  id: ID;
  title: string;
  description?: string;
  durationMinutes?: number;
  /** Passive steps (resting, chilling, braising) free the cook for parallel work. */
  isPassive?: boolean;
  temperatureC?: number;
  heatLevel?: HeatLevel;
  technique?: string;
  equipment: string[];
  dependsOn: ID[];
  timerSeconds?: number;
  ingredients: StepIngredientRef[];
  qualityMarkers?: string;
  criticalControlPoints?: string;
  commonMistakes?: string;
  fixes?: string;
  chefNote?: string;
}

export interface RecipeComponent {
  id: ID;
  name: string;
  kind: ComponentKind;
  prepMinutes?: number;
  cookMinutes?: number;
  restMinutes?: number;
  notes?: string;
  ingredients: Ingredient[];
  steps: RecipeStep[];
}

/** Larger batch of a sauce for stock (Vorratssauce). */
export interface StockBatch {
  servings: number;
  ingredients: { name: string; quantity?: number; unit?: string; originalText?: string }[];
  note?: string;
}

export interface RecipeVersion {
  id: ID;
  versionNumber: number;
  label?: string;
  origin: VersionOrigin;
  state: VersionState;
  parentVersionId?: ID;
  changeSummary?: string;
  servings: number;
  prepMinutes?: number;
  cookMinutes?: number;
  restMinutes?: number;
  testNotes?: string;
  rating?: number;
  /** Verbatim time statement, e.g. «15 Minuten + mindestens 4 Stunden Gefrierzeit». */
  totalTimeText?: string;
  plating?: string;
  tips?: string;
  winePairing?: string;
  makeAhead?: string;
  storage?: string;
  freezing?: string;
  stockBatch?: StockBatch;
  components: RecipeComponent[];
  createdAt: ISODateTime;
}

export interface Recipe extends Provenance {
  id: ID;
  title: string;
  description?: string;
  category?: string;
  cuisine?: string;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  status: RecipeStatus;
  isFavorite: boolean;
  personalRating?: number;
  source?: string;
  inspirationNote?: string;
  tags: string[];
  currentVersionId?: ID;
  versions: RecipeVersion[];
  coverMediaId?: ID;
  originalTitle?: string;
  subcategory?: string;
  collections: string[];
  servingsUnit: "persons" | "pieces";
  /** Label for pieces, e.g. «Bruschettas». */
  servingsLabel?: string;
  /** Restaurant dish reconstructed from photos/taste memory. */
  isReconstruction: boolean;
  reconstructionNote?: string;
  restaurantName?: string;
  place?: string;
  memoryDate?: ISODate;
  memories?: string;
  personalNotes?: string;
  sources: string[];
  /** Fields explicitly marked as «offen» (not invented). */
  openFields: string[];
  /** Untouched source text from the import. */
  originalPages?: unknown;
  archivedAt?: ISODateTime;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

// ---------- Cooking ------------------------------------------------------

export type CookingStatus = "planning" | "mise_en_place" | "cooking" | "paused" | "finished" | "abandoned";

export interface CookingSession extends Provenance {
  id: ID;
  recipeId: ID;
  versionId: ID;
  servings: number;
  targetServeAt?: ISODateTime;
  status: CookingStatus;
  currentStepId?: ID;
  completedStepIds: ID[];
  startedAt?: ISODateTime;
  finishedAt?: ISODateTime;
  rating?: number;
  tasteNotes?: string;
  textureNotes?: string;
  issues?: string;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

// ---------- Restaurants ----------------------------------------------------

export type RestaurantStatus =
  | "discovered"
  | "wishlist"
  | "visit_planned"
  | "reserved"
  | "visited"
  | "favorite"
  | "revisit";

export interface RestaurantAward {
  id: ID;
  guide: "michelin" | "gaultmillau" | "other";
  award: string;
  year?: number;
  /** Required by the UI: awards are never shown without a source. */
  sourceUrl?: string;
  verifiedOn?: ISODate;
  note?: string;
}

export interface Restaurant extends Provenance {
  id: ID;
  name: string;
  address?: string;
  postalCode?: string;
  city?: string;
  region?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
  website?: string;
  reservationUrl?: string;
  phone?: string;
  email?: string;
  chef?: string;
  cuisine?: string;
  priceLevel?: 1 | 2 | 3 | 4;
  status: RestaurantStatus;
  isFavorite: boolean;
  notes?: string;
  tags: string[];
  awards: RestaurantAward[];
  infoSource?: string;
  infoCheckedOn?: ISODate;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface VisitRatings {
  taste?: number;
  creativity?: number;
  productQuality?: number;
  craftsmanship?: number;
  presentation?: number;
  service?: number;
  ambience?: number;
  value?: number;
  overall?: number;
}

export interface VisitCourse {
  id: ID;
  name: string;
  description?: string;
  notes?: string;
  rating?: number;
}

export interface RestaurantVisit extends Provenance {
  id: ID;
  restaurantId: ID;
  visitedOn: ISODate;
  occasion?: string;
  companions?: string;
  menuName?: string;
  drinks?: string;
  winePairing: boolean;
  spendChf?: number;
  impressions?: string;
  courses: VisitCourse[];
  ratings: VisitRatings;
  createdAt: ISODateTime;
}

// ---------- Inspiration, links, menus -----------------------------------

export type InspirationKind =
  | "dish"
  | "restaurant_dish"
  | "photo"
  | "flavor_pairing"
  | "technique"
  | "plating"
  | "ingredient"
  | "texture"
  | "sauce"
  | "fermentation"
  | "article"
  | "book"
  | "video"
  | "idea";

export interface Inspiration extends Provenance {
  id: ID;
  kind: InspirationKind;
  title: string;
  body?: string;
  sourceUrl?: string;
  sourceLabel?: string;
  tags: string[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type EntityType = "recipe" | "recipe_version" | "restaurant" | "visit" | "visit_course" | "inspiration" | "menu" | "wine";

export interface EntityLink extends Provenance {
  id: ID;
  fromType: EntityType;
  fromId: ID;
  toType: EntityType;
  toId: ID;
  relation: string;
  note?: string;
  createdAt: ISODateTime;
}

export type MenuStatus = "draft" | "planned" | "done";

export interface MenuCourse {
  id: ID;
  title: string;
  recipeId?: ID;
  versionId?: ID;
  serveOffsetMinutes?: number;
  beverage?: string;
  notes?: string;
}

export interface Menu extends Provenance {
  id: ID;
  title: string;
  occasion?: string;
  guests: number;
  eventAt?: ISODateTime;
  season?: string;
  status: MenuStatus;
  drinksNotes?: string;
  notes?: string;
  courses: MenuCourse[];
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface KitchenEquipment {
  id: ID;
  name: string;
  category?: string;
  quantity: number;
  notes?: string;
}

export interface Profile {
  displayName?: string;
  aiMonthlyBudgetChf: number;
}

// ---------- Whole database (local mode / export format) ---------------

export const SCHEMA_VERSION = 1 as const;

export interface HedonistDB {
  schemaVersion: typeof SCHEMA_VERSION;
  profile: Profile;
  equipment: KitchenEquipment[];
  recipes: Recipe[];
  cookingSessions: CookingSession[];
  restaurants: Restaurant[];
  visits: RestaurantVisit[];
  inspirations: Inspiration[];
  links: EntityLink[];
  menus: Menu[];
}

export type CollectionKey = Exclude<keyof HedonistDB, "schemaVersion" | "profile">;

export function emptyDB(): HedonistDB {
  return {
    schemaVersion: SCHEMA_VERSION,
    profile: { aiMonthlyBudgetChf: 10 },
    equipment: [],
    recipes: [],
    cookingSessions: [],
    restaurants: [],
    visits: [],
    inspirations: [],
    links: [],
    menus: [],
  };
}
