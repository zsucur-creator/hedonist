/**
 * Module registry: single source of truth for navigation and for the
 * honest status shown in the UI (implemented / planned per phase).
 */
import {
  BookOpen,
  ChefHat,
  Flame,
  Heart,
  LayoutGrid,
  Lightbulb,
  type LucideIcon,
  MapPin,
  Plus,
  Settings,
  ShoppingBasket,
  Snowflake,
  Sparkles,
  Wine,
} from "lucide-react";

export type ModuleStatus = "available" | "planned";

export interface ModuleDef {
  key: string;
  href: string;
  label: string;
  /** German subtitle, used in headers and placeholders. */
  description: string;
  icon: LucideIcon;
  group: "main" | "cookbook" | "kitchen" | "discover" | "system";
  status: ModuleStatus;
  phase: number;
  /** What the module will contain; shown on planned-module pages. */
  scope: string[];
}

export const MODULES: ModuleDef[] = [
  {
    key: "dashboard",
    href: "/",
    label: "Startseite",
    description: "Deine kulinarische Zentrale",
    icon: LayoutGrid,
    group: "main",
    status: "available",
    phase: 1,
    scope: [],
  },
  {
    key: "recipes",
    href: "/recipes",
    label: "Alle Rezepte",
    description: "Dein persönliches Kochbuch",
    icon: BookOpen,
    group: "cookbook",
    status: "available",
    phase: 2,
    scope: [],
  },
  {
    key: "favorites",
    href: "/recipes?fav=1",
    label: "Favoriten",
    description: "Deine Lieblingsrezepte",
    icon: Heart,
    group: "cookbook",
    status: "available",
    phase: 2,
    scope: [],
  },
  {
    key: "new-recipe",
    href: "/recipes/edit",
    label: "Neues Rezept",
    description: "Rezept erfassen",
    icon: Plus,
    group: "cookbook",
    status: "available",
    phase: 2,
    scope: [],
  },
  {
    key: "shopping",
    href: "/shopping",
    label: "Einkaufsliste",
    description: "Zutaten aus mehreren Rezepten",
    icon: ShoppingBasket,
    group: "kitchen",
    status: "available",
    phase: 2,
    scope: [],
  },
  {
    key: "stock",
    href: "/stock",
    label: "Vorräte",
    description: "Tiefkühlvorrat und Vorratssaucen",
    icon: Snowflake,
    group: "kitchen",
    status: "available",
    phase: 2,
    scope: [],
  },
  {
    key: "cooking",
    href: "/cooking",
    label: "Cooking Mode",
    description: "Interaktiver Sous-Chef am Herd",
    icon: Flame,
    group: "kitchen",
    status: "available",
    phase: 3,
    scope: [],
  },
  {
    key: "menus",
    href: "/menus",
    label: "Menu Studio",
    description: "Mehrgängige Menüs planen",
    icon: ChefHat,
    group: "kitchen",
    status: "planned",
    phase: 6,
    scope: [
      "Menüs aus Rezepten und Komponenten",
      "Konsolidierte Einkaufsliste",
      "Rezeptübergreifendes Mise en Place und Kitchen Timeline",
      "Getränkebegleitung und Serviceplanung",
    ],
  },
  {
    key: "wine",
    href: "/wine",
    label: "Meine Weinwelt",
    description: "Getrunken, im Keller, Wunschliste",
    icon: Wine,
    group: "discover",
    status: "available",
    phase: 4,
    scope: [
      "Weine mit Produzent, Jahrgang, Herkunft, Rebsorten und Trinkfenster",
      "Status: getrunken, im Keller, Wunschliste",
      "Mehrere Verkostungen pro Wein als eigene Erlebnisse",
      "Verknüpfung mit Rezepten und Restaurants",
      "Persönliche und externe Bewertungen getrennt, externe nur mit Quelle",
    ],
  },
  {
    key: "restaurants",
    href: "/restaurants",
    label: "Restaurants",
    description: "Restaurantführer, Wunschliste und Tagebuch",
    icon: MapPin,
    group: "discover",
    status: "planned",
    phase: 4,
    scope: [
      "Restaurantdatenbank mit Status (Wunschliste, reserviert, besucht …)",
      "Kartenansicht (MapLibre)",
      "Besuche mit Gängen, Getränken, Fotos und Ausgaben",
      "Persönliche Bewertung in neun Kategorien",
      "Auszeichnungen nur mit Quelle und Prüfdatum",
    ],
  },
  {
    key: "inspiration",
    href: "/inspiration",
    label: "Inspiration",
    description: "Dein kulinarisches Wissensarchiv",
    icon: Lightbulb,
    group: "discover",
    status: "planned",
    phase: 5,
    scope: [
      "Gerichte, Techniken, Kombinationen, Anrichteideen, Artikel, Bücher, Videos",
      "Verknüpfungen: Besuch → Inspiration → Rezept → Kochtest → finales Rezept",
    ],
  },
  {
    key: "ai",
    href: "/ai",
    label: "HEDONIST AI",
    description: "Executive Chef, Sous-Chef und Concierge",
    icon: Sparkles,
    group: "main",
    status: "planned",
    phase: 5,
    scope: [
      "Claude API, ausschliesslich serverseitig (kein Schlüssel im Browser)",
      "Kontext aus deinen Rezepten, Besuchen und Inspirationen",
      "Klare Kennzeichnung: gespeicherte Fakten · externe Quellen · KI-Empfehlung",
      "Vorschläge als prüfbare Rezeptversion, nie als stilles Überschreiben",
      "Monatliches Kostenlimit",
    ],
  },
  {
    key: "settings",
    href: "/settings",
    label: "Einstellungen",
    description: "Konto, Darstellung, Daten und Verbindungen",
    icon: Settings,
    group: "system",
    status: "available",
    phase: 1,
    scope: [],
  },
];

export const moduleByKey = (key: string) => {
  const m = MODULES.find((x) => x.key === key);
  if (!m) throw new Error(`Unknown module ${key}`);
  return m;
};

export const GROUP_LABELS: Record<ModuleDef["group"], string | null> = {
  main: null,
  cookbook: "Kochbuch",
  kitchen: "Küche",
  discover: "Entdecken",
  system: null,
};

/**
 * Recipe categories. Every recipe has exactly ONE category.
 * Order = order in the menu (agreed with the owner, 29.11.2026).
 */
export const CATEGORIES = [
  "Vorspeisen",
  "Suppen",
  "Salate",
  "Pasta",
  "Fleisch",
  "Fisch & Meeresfrüchte",
  "Beilagen",
  "Desserts",
  "Getränke",
  "Vorratssaucen",
] as const;

export interface CookbookMenuEntry {
  label: string;
  /** Query string for /recipes. */
  query: string;
  /** Shown even without recipes. */
  always: boolean;
  /** Collection shown as one entry inside this parent category (not repeated as single recipes). */
  parent?: string;
}

/**
 * Cookbook menu (sidebar and filter bar).
 * Special cases: the Bruschettas belong to «Vorspeisen», but appear there
 * only once, as the collection «Le Nove Bruschette» (sub-entry); recipes
 * with a stock sauce also appear under «Vorratssaucen».
 */
export const COOKBOOK_MENU: CookbookMenuEntry[] = [
  { label: "Vorspeisen", query: "cat=Vorspeisen", always: true },
  { label: "Le Nove Bruschette", query: "coll=Le+Nove+Bruschette", always: true, parent: "Vorspeisen" },
  { label: "Suppen", query: "cat=Suppen", always: true },
  { label: "Salate", query: "cat=Salate", always: true },
  { label: "Pasta", query: "cat=Pasta", always: true },
  { label: "Fleisch", query: "cat=Fleisch", always: true },
  { label: "Fisch & Meeresfrüchte", query: "cat=Fisch+%26+Meeresfr%C3%BCchte", always: true },
  { label: "Beilagen", query: "cat=Beilagen", always: false },
  { label: "Desserts", query: "cat=Desserts", always: false },
  { label: "Getränke", query: "cat=Getr%C3%A4nke", always: false },
  { label: "Vorratssaucen", query: "cat=Vorratssaucen", always: true },
];

/** Collections nested in a category: their recipes are shown once, as the collection. */
export function nestedCollections(category: string | null): string[] {
  if (!category) return [];
  return COOKBOOK_MENU.filter((e) => e.parent === category).map((e) => new URLSearchParams(e.query).get("coll")!);
}
