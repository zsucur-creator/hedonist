# HEDONIST – Personal Culinary Operating System

*Discover. Create. Cook. Experience.*

Persönliche Web-App für Rezeptentwicklung, Kochen, Restaurants und kulinarische Inspiration.

## Status (Version 0.1 – Phase 1 «Foundation»)

| Bereich | Status | Hinweis |
|---|---|---|
| Designsystem (Farben, Typografie, Light/Dark, Komponenten) | **implementiert** | `src/app/globals.css`, `src/components/ui` |
| Navigation (Sidebar Desktop, Tab-Bar + Menü Mobile) | **implementiert** | `src/components/shell` |
| Dashboard | **implementiert** | liest echte, gespeicherte Daten |
| Settings (Darstellung, Backup Export/Import, Beispieldaten, Reset) | **implementiert** | |
| Datenbankschema Supabase/PostgreSQL inkl. Row Level Security | **implementiert, getestet** | `supabase/migrations`, Tests in `supabase/tests` |
| Datenspeicherung | **Prototyp: lokaler Modus** | Daten nur im Browser (localStorage), überall als «Lokaler Modus» gekennzeichnet |
| Login, Cloud-Sync, Bilder | geplant | sobald ein Supabase-Projekt verbunden ist |
| Recipe Studio, Cookbook | geplant – Phase 2 | |
| Cooking Mode | geplant – Phase 3 | |
| Restaurant Collection, Karte | geplant – Phase 4 | |
| HEDONIST AI, Inspiration | geplant – Phase 5 | |
| Menu Studio, Einkaufsliste, Bild/Sprache, PWA offline | geplant – Phase 6 | |

Geplante Module zeigen eine ehrliche Platzhalterseite mit dem geplanten Umfang. Es gibt keine simulierten Funktionen.
Beispieldaten sind fiktiv, als «Beispiel» markiert und mit einem Klick entfernbar. Beispielrestaurants tragen bewusst keine Auszeichnungen.

## Entwicklung

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Unit-Tests (Formatierung, Selektoren, Backup)
npm run typecheck
npm run lint
npm run build
```

Datenbanktests (benötigen ein lokales PostgreSQL ≥ 15):

```bash
PGHOST=... PGPORT=... PGUSER=postgres npm run test:db
```

`supabase/tests/supabase_shim.sql` bildet `auth.uid()`, Rollen und Storage minimal nach; die Tests prüfen, dass Nutzer B keine Daten von Nutzer A lesen, ändern oder an dessen Datensätze anhängen kann, dass anonyme Zugriffe nichts sehen, und dass Löschungen kaskadieren.

## Architektur

- **Next.js 16 (App Router, Cache Components)**, React 19, TypeScript, Tailwind CSS 4.
- **UI-Komponenten** im shadcn/ui-Stil (cva + tailwind-merge), bewusst ohne zusätzliche Laufzeitabhängigkeiten. Icons: lucide-react.
- **Schriften:** Cormorant Garamond (redaktionelle Überschriften), Instrument Sans (funktionale Inhalte), selbst gehostet via `next/font`.
- **Daten:** Domänenmodell in `src/lib/data/types.ts` spiegelt das SQL-Schema. Der lokale Store (`store.ts`) ist ein externer Store für `useSyncExternalStore`; Validierung mit zod (`schema.ts`).
- **Module** sind zentral in `src/lib/modules.ts` registriert (Navigation, Phase, Status).
- **Lokalisierung:** `src/lib/format.ts` – de-CH, CHF, °C, 24 h, TT.MM.JJJJ, immer Europe/Zurich (unabhängig von der Gerätezeitzone).

### Datenmodell (Kurzfassung)

`recipes` → `recipe_versions` (vollständige Snapshots; Status *draft / proposal / active / superseded / rejected*) → `recipe_components` → `recipe_ingredients`, `recipe_steps` (+ `step_ingredients`).
KI-Vorschläge werden als Version mit Status `proposal` gespeichert und ersetzen die aktive Version nur nach expliziter Zustimmung (max. eine aktive Version pro Rezept, per Index erzwungen).

Weitere Tabellen: `cooking_sessions`, `restaurants`, `restaurant_awards` (immer mit Quelle und Prüfdatum), `restaurant_visits`, `visit_courses`, `visit_ratings`, `inspirations`, `entity_links` (Besuch → Inspiration → Rezept …), `menus`, `menu_courses`, `media`, `kitchen_equipment`, `ai_conversations`, `ai_messages`, `ai_usage` (nur serverseitig beschreibbar, für das Kostenlimit).

## Entscheidungen (Phase 1)

1. **Lokaler Modus statt Attrappe:** Ohne Supabase-Zugang speichert die App echt im Browser, mit Export/Import als Backup. Der Wechsel auf Supabase ändert die Datenschicht, nicht die UI.
2. **Composite Foreign Keys `(parent_id, user_id)`** in allen Untertabellen: Datensätze können nie an fremde Elterndatensätze gehängt werden, auch nicht bei Fehlern in der App.
3. **Kontrast:** Olive (#747C60) erreicht auf Ivory nur 3,9:1. Für kleinen Text wird ein abgeleitetes Olive (#5C634B, 5,6:1) verwendet. Muted Gold ist im Light Mode nur dekorativ.
4. **Zeitabhängige Inhalte** (Begrüssung, Datum) werden nur im Browser berechnet (`useNow`), nie ins statische HTML eingebacken.
5. **Theme ohne Flackern** per Inline-Script vor dem ersten Rendern.

## Backup-Konzept

- Jetzt: manueller JSON-Export/-Import in Settings (validiert, ersetzt erst nach Bestätigung). Unlesbare gespeicherte Daten werden nicht gelöscht, sondern unter einem separaten Schlüssel aufbewahrt.
- Mit Supabase: tägliche Datenbank-Backups (Supabase, je nach Plan), zusätzlich Export aus der App.

## Risiken, Kosten, Einschränkungen

- **Lokaler Modus:** kein Sync, Datenverlust beim Löschen der Browserdaten, Speichergrenze ca. 5 MB (Bilder daher erst mit Supabase Storage).
- **Supabase:** Gratis-Tier reicht für eine Person; Projekte pausieren nach Inaktivität. Pro-Plan ca. USD 25/Monat.
- **Claude API:** Kosten pro Nutzung; geplant sind ein monatliches Budget (`profiles.ai_monthly_budget_chf`) und Protokollierung in `ai_usage`. Schlüssel nur serverseitig.
- **Vercel:** Hobby-Plan reicht für den persönlichen Gebrauch.
