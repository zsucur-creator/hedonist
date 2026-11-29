/**
 * Module registry: single source of truth for navigation and for the
 * honest status shown in the UI (implemented / planned per phase).
 */
import {
  BookOpen,
  ChefHat,
  Flame,
  LayoutGrid,
  Lightbulb,
  type LucideIcon,
  MapPin,
  NotebookPen,
  Settings,
  Sparkles,
} from "lucide-react";

export type ModuleStatus = "available" | "planned";

export interface ModuleDef {
  key: string;
  href: string;
  label: string;
  /** German subtitle, used in headers and placeholders. */
  description: string;
  icon: LucideIcon;
  group: "main" | "kitchen" | "discover" | "system";
  status: ModuleStatus;
  phase: number;
  /** What the module will contain; shown on planned-module pages. */
  scope: string[];
}

export const MODULES: ModuleDef[] = [
  {
    key: "dashboard",
    href: "/",
    label: "Dashboard",
    description: "Deine kulinarische Zentrale",
    icon: LayoutGrid,
    group: "main",
    status: "available",
    phase: 1,
    scope: [],
  },
  {
    key: "studio",
    href: "/studio",
    label: "Recipe Studio",
    description: "Rezepte entwickeln, verfeinern und versionieren",
    icon: NotebookPen,
    group: "kitchen",
    status: "planned",
    phase: 2,
    scope: [
      "Rezepteditor mit Komponenten (Sauce, Püree, Garnitur, Crunch …)",
      "Zutaten mit Mengen, Einheiten, Vorbereitung und Alternativen",
      "Zubereitungsschritte mit Temperatur, Technik, Geräten, Abhängigkeiten und Timern",
      "Automatische Mengenberechnung",
      "Versionen mit Änderungsverlauf, Testnotizen und Bewertungen",
    ],
  },
  {
    key: "cookbook",
    href: "/cookbook",
    label: "Cookbook",
    description: "Deine persönliche Rezeptbibliothek",
    icon: BookOpen,
    group: "kitchen",
    status: "planned",
    phase: 2,
    scope: [
      "Karten- und Listenansicht",
      "Volltextsuche, Filter, Kategorien, Tags und Sortierung",
      "Favoriten, Duplizieren und Archivieren",
      "Import aus Text und Export",
    ],
  },
  {
    key: "cooking",
    href: "/cooking",
    label: "Cooking Mode",
    description: "Interaktiver Sous-Chef am Herd",
    icon: Flame,
    group: "kitchen",
    status: "planned",
    phase: 3,
    scope: [
      "Personenanzahl und Servierzeitpunkt festlegen",
      "Intelligentes Mise en Place mit Abhängigkeiten",
      "Schritt-für-Schritt-Ansicht für Tablet und Smartphone",
      "Mehrere parallele Timer, gespeicherter Kochfortschritt",
      "Bewertung und Notizen nach dem Kochen, neue Version daraus",
    ],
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
    key: "restaurants",
    href: "/restaurants",
    label: "Restaurant Collection",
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
    label: "Culinary Inspiration",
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
      "Kontext aus deinen freigegebenen Rezepten, Besuchen und Inspirationen",
      "Klare Kennzeichnung: gespeicherte Fakten · externe Quellen · KI-Empfehlung",
      "Vorschläge als prüfbare Rezeptversion, nie als stilles Überschreiben",
      "Monatliches Kostenlimit",
    ],
  },
  {
    key: "settings",
    href: "/settings",
    label: "Settings",
    description: "Darstellung, Daten und Verbindungen",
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
  kitchen: "Küche",
  discover: "Entdecken",
  system: null,
};
