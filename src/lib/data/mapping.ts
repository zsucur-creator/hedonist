/**
 * Pure mapping between the nested app model (HedonistDB) and the
 * relational Supabase tables. No I/O here – fully unit-tested.
 */
import type { Database } from "@/lib/supabase/database.types";
import {
  emptyDB,
  type HedonistDB,
  type Recipe,
  type RecipeVersion,
  type RestaurantVisit,
  SCHEMA_VERSION,
} from "./types";

type T = Database["public"]["Tables"];
type Row<K extends keyof T> = T[K]["Row"];
type Ins<K extends keyof T> = T[K]["Insert"];

/** Tables in insert order (parents before children). */
export const TABLE_ORDER = [
  "kitchen_equipment",
  "recipes",
  "recipe_versions",
  "recipe_components",
  "recipe_ingredients",
  "recipe_steps",
  "step_ingredients",
  "cooking_sessions",
  "restaurants",
  "restaurant_awards",
  "restaurant_visits",
  "visit_courses",
  "visit_ratings",
  "inspirations",
  "entity_links",
  "menus",
  "menu_courses",
] as const;
export type DataTable = (typeof TABLE_ORDER)[number];

export type RowSet = { [K in DataTable]: Ins<K>[] };
export type LoadedRows = { [K in DataTable]: Row<K>[] };

const u = <V>(v: V | null | undefined): V | undefined => (v === null ? undefined : v);
const n = <V>(v: V | undefined): V | null => (v === undefined ? null : v);

// ---------------------------------------------------------------------------
// App model → rows
// ---------------------------------------------------------------------------

export function dbToRows(db: HedonistDB, userId: string): RowSet {
  const rows: RowSet = Object.fromEntries(TABLE_ORDER.map((t) => [t, []])) as unknown as RowSet;
  const user_id = userId;

  for (const e of db.equipment) {
    rows.kitchen_equipment.push({ id: e.id, user_id, name: e.name, category: n(e.category), quantity: e.quantity, notes: n(e.notes) });
  }

  for (const r of db.recipes) {
    rows.recipes.push({
      id: r.id,
      user_id,
      title: r.title,
      description: n(r.description),
      category: n(r.category),
      cuisine: n(r.cuisine),
      difficulty: n(r.difficulty),
      status: r.status,
      is_favorite: r.isFavorite,
      personal_rating: n(r.personalRating),
      source: n(r.source),
      inspiration_note: n(r.inspirationNote),
      tags: r.tags,
      original_title: n(r.originalTitle),
      subcategory: n(r.subcategory),
      collections: r.collections,
      servings_unit: r.servingsUnit,
      servings_label: n(r.servingsLabel),
      is_reconstruction: r.isReconstruction,
      reconstruction_note: n(r.reconstructionNote),
      restaurant_name: n(r.restaurantName),
      place: n(r.place),
      memory_date: n(r.memoryDate),
      memories: n(r.memories),
      personal_notes: n(r.personalNotes),
      sources: r.sources,
      open_fields: r.openFields,
      original_pages: (r.originalPages ?? null) as Ins<"recipes">["original_pages"],
      cover_media_id: n(r.coverMediaId),
      // set after versions exist (see remote.ts)
      current_version_id: null,
      archived_at: n(r.archivedAt),
      created_at: r.createdAt,
      updated_at: r.updatedAt,
      is_sample: !!r.sample,
    });
    for (const v of r.versions) {
      rows.recipe_versions.push({
        id: v.id,
        recipe_id: r.id,
        user_id,
        version_number: v.versionNumber,
        label: n(v.label),
        origin: v.origin,
        state: v.state,
        parent_version_id: n(v.parentVersionId),
        change_summary: n(v.changeSummary),
        servings: v.servings,
        prep_minutes: n(v.prepMinutes),
        cook_minutes: n(v.cookMinutes),
        rest_minutes: n(v.restMinutes),
        test_notes: n(v.testNotes),
        rating: n(v.rating),
        total_time_text: n(v.totalTimeText),
        plating: n(v.plating),
        tips: n(v.tips),
        wine_pairing: n(v.winePairing),
        make_ahead: n(v.makeAhead),
        storage: n(v.storage),
        freezing: n(v.freezing),
        stock_batch: (v.stockBatch ?? null) as Ins<"recipe_versions">["stock_batch"],
        created_at: v.createdAt,
      });
      v.components.forEach((c, ci) => {
        rows.recipe_components.push({
          id: c.id,
          version_id: v.id,
          user_id,
          position: ci,
          name: c.name,
          kind: c.kind,
          prep_minutes: n(c.prepMinutes),
          cook_minutes: n(c.cookMinutes),
          rest_minutes: n(c.restMinutes),
          notes: n(c.notes),
        });
        c.ingredients.forEach((i, ii) =>
          rows.recipe_ingredients.push({
            id: i.id,
            component_id: c.id,
            user_id,
            position: ii,
            name: i.name,
            quantity: n(i.quantity),
            quantity_max: n(i.quantityMax),
            original_text: n(i.originalText),
            unit: n(i.unit),
            preparation: n(i.preparation),
            is_optional: !!i.isOptional,
            scalable: i.scalable,
            alternatives: i.alternatives as unknown as Ins<"recipe_ingredients">["alternatives"],
          }),
        );
        c.steps.forEach((s, si) => {
          rows.recipe_steps.push({
            id: s.id,
            component_id: c.id,
            user_id,
            position: si,
            title: s.title,
            description: n(s.description),
            duration_minutes: n(s.durationMinutes),
            is_passive: !!s.isPassive,
            temperature_c: n(s.temperatureC),
            heat_level: n(s.heatLevel),
            technique: n(s.technique),
            equipment: s.equipment,
            depends_on: s.dependsOn,
            timer_seconds: n(s.timerSeconds),
            quality_markers: n(s.qualityMarkers),
            critical_control_points: n(s.criticalControlPoints),
            common_mistakes: n(s.commonMistakes),
            fixes: n(s.fixes),
            chef_note: n(s.chefNote),
          });
          for (const ref of s.ingredients) {
            rows.step_ingredients.push({ step_id: s.id, ingredient_id: ref.ingredientId, user_id, quantity_override: n(ref.quantityOverride) });
          }
        });
      });
    }
  }

  for (const s of db.cookingSessions) {
    rows.cooking_sessions.push({
      id: s.id,
      user_id,
      recipe_id: s.recipeId,
      version_id: s.versionId,
      servings: s.servings,
      target_serve_at: n(s.targetServeAt),
      status: s.status,
      current_step_id: n(s.currentStepId),
      completed_step_ids: s.completedStepIds,
      started_at: n(s.startedAt),
      finished_at: n(s.finishedAt),
      rating: n(s.rating),
      taste_notes: n(s.tasteNotes),
      texture_notes: n(s.textureNotes),
      issues: n(s.issues),
      created_at: s.createdAt,
      updated_at: s.updatedAt,
      is_sample: !!s.sample,
    });
  }

  for (const r of db.restaurants) {
    rows.restaurants.push({
      id: r.id,
      user_id,
      name: r.name,
      address: n(r.address),
      postal_code: n(r.postalCode),
      city: n(r.city),
      region: n(r.region),
      country_code: n(r.countryCode),
      latitude: n(r.latitude),
      longitude: n(r.longitude),
      website: n(r.website),
      reservation_url: n(r.reservationUrl),
      phone: n(r.phone),
      email: n(r.email),
      chef: n(r.chef),
      cuisine: n(r.cuisine),
      price_level: n(r.priceLevel),
      status: r.status,
      is_favorite: r.isFavorite,
      notes: n(r.notes),
      tags: r.tags,
      info_source: n(r.infoSource),
      info_checked_on: n(r.infoCheckedOn),
      created_at: r.createdAt,
      updated_at: r.updatedAt,
      is_sample: !!r.sample,
    });
    for (const a of r.awards) {
      rows.restaurant_awards.push({
        id: a.id,
        restaurant_id: r.id,
        user_id,
        guide: a.guide,
        award: a.award,
        year: n(a.year),
        source_url: n(a.sourceUrl),
        verified_on: n(a.verifiedOn),
        note: n(a.note),
      });
    }
  }

  for (const v of db.visits) {
    rows.restaurant_visits.push({
      id: v.id,
      restaurant_id: v.restaurantId,
      user_id,
      visited_on: v.visitedOn,
      occasion: n(v.occasion),
      companions: n(v.companions),
      menu_name: n(v.menuName),
      drinks: n(v.drinks),
      wine_pairing: v.winePairing,
      spend_chf: n(v.spendChf),
      impressions: n(v.impressions),
      created_at: v.createdAt,
      is_sample: !!v.sample,
    });
    v.courses.forEach((c, i) =>
      rows.visit_courses.push({ id: c.id, visit_id: v.id, user_id, position: i, name: c.name, description: n(c.description), notes: n(c.notes), rating: n(c.rating) }),
    );
    const r = v.ratings;
    if (Object.values(r).some((x) => x !== undefined)) {
      rows.visit_ratings.push({
        visit_id: v.id,
        user_id,
        taste: n(r.taste),
        creativity: n(r.creativity),
        product_quality: n(r.productQuality),
        craftsmanship: n(r.craftsmanship),
        presentation: n(r.presentation),
        service: n(r.service),
        ambience: n(r.ambience),
        value: n(r.value),
        overall: n(r.overall),
      });
    }
  }

  for (const i of db.inspirations) {
    rows.inspirations.push({
      id: i.id,
      user_id,
      kind: i.kind,
      title: i.title,
      body: n(i.body),
      source_url: n(i.sourceUrl),
      source_label: n(i.sourceLabel),
      tags: i.tags,
      created_at: i.createdAt,
      updated_at: i.updatedAt,
      is_sample: !!i.sample,
    });
  }

  for (const l of db.links) {
    rows.entity_links.push({
      id: l.id,
      user_id,
      from_type: l.fromType,
      from_id: l.fromId,
      to_type: l.toType,
      to_id: l.toId,
      relation: l.relation,
      note: n(l.note),
      created_at: l.createdAt,
      is_sample: !!l.sample,
    });
  }

  for (const m of db.menus) {
    rows.menus.push({
      id: m.id,
      user_id,
      title: m.title,
      occasion: n(m.occasion),
      guests: m.guests,
      event_at: n(m.eventAt),
      season: n(m.season),
      status: m.status,
      drinks_notes: n(m.drinksNotes),
      notes: n(m.notes),
      created_at: m.createdAt,
      updated_at: m.updatedAt,
      is_sample: !!m.sample,
    });
    m.courses.forEach((c, i) =>
      rows.menu_courses.push({
        id: c.id,
        menu_id: m.id,
        user_id,
        position: i,
        title: c.title,
        recipe_id: n(c.recipeId),
        version_id: n(c.versionId),
        serve_offset_minutes: n(c.serveOffsetMinutes),
        beverage: n(c.beverage),
        notes: n(c.notes),
      }),
    );
  }

  return rows;
}

/** current_version_id per recipe, applied after versions were inserted. */
export function currentVersions(db: HedonistDB): { id: string; current_version_id: string }[] {
  return db.recipes.filter((r) => r.currentVersionId).map((r) => ({ id: r.id, current_version_id: r.currentVersionId! }));
}

// ---------------------------------------------------------------------------
// Rows → app model
// ---------------------------------------------------------------------------

function groupBy<R, K extends string>(rows: R[], key: (r: R) => K): Map<K, R[]> {
  const m = new Map<K, R[]>();
  for (const r of rows) {
    const k = key(r);
    const list = m.get(k);
    if (list) list.push(r);
    else m.set(k, [r]);
  }
  return m;
}
const byPos = <R extends { position: number }>(a: R, b: R) => a.position - b.position;

export function rowsToDB(rows: LoadedRows, profile?: { aiMonthlyBudgetChf: number; displayName?: string }): HedonistDB {
  const db = emptyDB();
  db.schemaVersion = SCHEMA_VERSION;
  if (profile) db.profile = profile;

  db.equipment = rows.kitchen_equipment.map((e) => ({ id: e.id, name: e.name, category: u(e.category), quantity: e.quantity, notes: u(e.notes) }));

  const stepIngs = groupBy(rows.step_ingredients, (s) => s.step_id);
  const ingsByComp = groupBy(rows.recipe_ingredients, (i) => i.component_id);
  const stepsByComp = groupBy(rows.recipe_steps, (s) => s.component_id);
  const compsByVersion = groupBy(rows.recipe_components, (c) => c.version_id);
  const versionsByRecipe = groupBy(rows.recipe_versions, (v) => v.recipe_id);

  db.recipes = rows.recipes.map((r): Recipe => ({
    id: r.id,
    title: r.title,
    description: u(r.description),
    category: u(r.category),
    cuisine: u(r.cuisine),
    difficulty: u(r.difficulty) as Recipe["difficulty"],
    status: r.status,
    isFavorite: r.is_favorite,
    personalRating: u(r.personal_rating),
    source: u(r.source),
    inspirationNote: u(r.inspiration_note),
    tags: r.tags,
    currentVersionId: u(r.current_version_id),
    coverMediaId: u(r.cover_media_id),
    originalTitle: u(r.original_title),
    subcategory: u(r.subcategory),
    collections: r.collections ?? [],
    servingsUnit: r.servings_unit ?? "persons",
    servingsLabel: u(r.servings_label),
    isReconstruction: r.is_reconstruction ?? false,
    reconstructionNote: u(r.reconstruction_note),
    restaurantName: u(r.restaurant_name),
    place: u(r.place),
    memoryDate: u(r.memory_date),
    memories: u(r.memories),
    personalNotes: u(r.personal_notes),
    sources: r.sources ?? [],
    openFields: r.open_fields ?? [],
    originalPages: u(r.original_pages),
    archivedAt: u(r.archived_at),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    sample: r.is_sample || undefined,
    versions: (versionsByRecipe.get(r.id) ?? [])
      .sort((a, b) => a.version_number - b.version_number)
      .map((v): RecipeVersion => ({
        id: v.id,
        versionNumber: v.version_number,
        label: u(v.label),
        origin: v.origin,
        state: v.state,
        parentVersionId: u(v.parent_version_id),
        changeSummary: u(v.change_summary),
        servings: v.servings,
        prepMinutes: u(v.prep_minutes),
        cookMinutes: u(v.cook_minutes),
        restMinutes: u(v.rest_minutes),
        testNotes: u(v.test_notes),
        rating: u(v.rating),
        totalTimeText: u(v.total_time_text),
        plating: u(v.plating),
        tips: u(v.tips),
        winePairing: u(v.wine_pairing),
        makeAhead: u(v.make_ahead),
        storage: u(v.storage),
        freezing: u(v.freezing),
        stockBatch: u(v.stock_batch) as RecipeVersion["stockBatch"],
        createdAt: v.created_at,
        components: (compsByVersion.get(v.id) ?? []).sort(byPos).map((c) => ({
          id: c.id,
          name: c.name,
          kind: c.kind,
          prepMinutes: u(c.prep_minutes),
          cookMinutes: u(c.cook_minutes),
          restMinutes: u(c.rest_minutes),
          notes: u(c.notes),
          ingredients: (ingsByComp.get(c.id) ?? []).sort(byPos).map((i) => ({
            id: i.id,
            name: i.name,
            quantity: u(i.quantity),
            quantityMax: u(i.quantity_max),
            originalText: u(i.original_text),
            unit: u(i.unit),
            preparation: u(i.preparation),
            isOptional: i.is_optional || undefined,
            scalable: i.scalable,
            alternatives: (i.alternatives ?? []) as unknown as Recipe["versions"][number]["components"][number]["ingredients"][number]["alternatives"],
          })),
          steps: (stepsByComp.get(c.id) ?? []).sort(byPos).map((s) => ({
            id: s.id,
            title: s.title,
            description: u(s.description),
            durationMinutes: u(s.duration_minutes),
            isPassive: s.is_passive || undefined,
            temperatureC: u(s.temperature_c),
            heatLevel: u(s.heat_level),
            technique: u(s.technique),
            equipment: s.equipment,
            dependsOn: s.depends_on,
            timerSeconds: u(s.timer_seconds),
            qualityMarkers: u(s.quality_markers),
            criticalControlPoints: u(s.critical_control_points),
            commonMistakes: u(s.common_mistakes),
            fixes: u(s.fixes),
            chefNote: u(s.chef_note),
            ingredients: (stepIngs.get(s.id) ?? []).map((x) => ({ ingredientId: x.ingredient_id, quantityOverride: u(x.quantity_override) })),
          })),
        })),
      })),
  }));

  db.cookingSessions = rows.cooking_sessions.map((s) => ({
    id: s.id,
    recipeId: s.recipe_id,
    versionId: s.version_id,
    servings: s.servings,
    targetServeAt: u(s.target_serve_at),
    status: s.status,
    currentStepId: u(s.current_step_id),
    completedStepIds: s.completed_step_ids,
    startedAt: u(s.started_at),
    finishedAt: u(s.finished_at),
    rating: u(s.rating),
    tasteNotes: u(s.taste_notes),
    textureNotes: u(s.texture_notes),
    issues: u(s.issues),
    createdAt: s.created_at,
    updatedAt: s.updated_at,
    sample: s.is_sample || undefined,
  }));

  const awards = groupBy(rows.restaurant_awards, (a) => a.restaurant_id);
  db.restaurants = rows.restaurants.map((r) => ({
    id: r.id,
    name: r.name,
    address: u(r.address),
    postalCode: u(r.postal_code),
    city: u(r.city),
    region: u(r.region),
    countryCode: u(r.country_code),
    latitude: u(r.latitude),
    longitude: u(r.longitude),
    website: u(r.website),
    reservationUrl: u(r.reservation_url),
    phone: u(r.phone),
    email: u(r.email),
    chef: u(r.chef),
    cuisine: u(r.cuisine),
    priceLevel: u(r.price_level) as 1 | 2 | 3 | 4 | undefined,
    status: r.status,
    isFavorite: r.is_favorite,
    notes: u(r.notes),
    tags: r.tags,
    infoSource: u(r.info_source),
    infoCheckedOn: u(r.info_checked_on),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    sample: r.is_sample || undefined,
    awards: (awards.get(r.id) ?? []).map((a) => ({
      id: a.id,
      guide: a.guide,
      award: a.award,
      year: u(a.year),
      sourceUrl: u(a.source_url),
      verifiedOn: u(a.verified_on),
      note: u(a.note),
    })),
  }));

  const courses = groupBy(rows.visit_courses, (c) => c.visit_id);
  const ratings = new Map(rows.visit_ratings.map((r) => [r.visit_id, r]));
  db.visits = rows.restaurant_visits.map((v): RestaurantVisit => {
    const r = ratings.get(v.id);
    return {
      id: v.id,
      restaurantId: v.restaurant_id,
      visitedOn: v.visited_on,
      occasion: u(v.occasion),
      companions: u(v.companions),
      menuName: u(v.menu_name),
      drinks: u(v.drinks),
      winePairing: v.wine_pairing,
      spendChf: u(v.spend_chf),
      impressions: u(v.impressions),
      createdAt: v.created_at,
      sample: v.is_sample || undefined,
      courses: (courses.get(v.id) ?? []).sort(byPos).map((c) => ({ id: c.id, name: c.name, description: u(c.description), notes: u(c.notes), rating: u(c.rating) })),
      ratings: r
        ? {
            taste: u(r.taste),
            creativity: u(r.creativity),
            productQuality: u(r.product_quality),
            craftsmanship: u(r.craftsmanship),
            presentation: u(r.presentation),
            service: u(r.service),
            ambience: u(r.ambience),
            value: u(r.value),
            overall: u(r.overall),
          }
        : {},
    };
  });

  db.inspirations = rows.inspirations.map((i) => ({
    id: i.id,
    kind: i.kind,
    title: i.title,
    body: u(i.body),
    sourceUrl: u(i.source_url),
    sourceLabel: u(i.source_label),
    tags: i.tags,
    createdAt: i.created_at,
    updatedAt: i.updated_at,
    sample: i.is_sample || undefined,
  }));

  db.links = rows.entity_links.map((l) => ({
    id: l.id,
    fromType: l.from_type,
    fromId: l.from_id,
    toType: l.to_type,
    toId: l.to_id,
    relation: l.relation,
    note: u(l.note),
    createdAt: l.created_at,
    sample: l.is_sample || undefined,
  }));

  const menuCourses = groupBy(rows.menu_courses, (c) => c.menu_id);
  db.menus = rows.menus.map((m) => ({
    id: m.id,
    title: m.title,
    occasion: u(m.occasion),
    guests: m.guests,
    eventAt: u(m.event_at),
    season: u(m.season),
    status: m.status,
    drinksNotes: u(m.drinks_notes),
    notes: u(m.notes),
    createdAt: m.created_at,
    updatedAt: m.updated_at,
    sample: m.is_sample || undefined,
    courses: (menuCourses.get(m.id) ?? []).sort(byPos).map((c) => ({
      id: c.id,
      title: c.title,
      recipeId: u(c.recipe_id),
      versionId: u(c.version_id),
      serveOffsetMinutes: u(c.serve_offset_minutes),
      beverage: u(c.beverage),
      notes: u(c.notes),
    })),
  }));

  return db;
}
