#!/usr/bin/env python3
"""
Converts the HEDONIST recipe export (PowerPoint text grouped per recipe,
plus chat additions) into the HEDONIST app model (JSON, camelCase).

Principles
- Nothing is invented. Missing data stays empty and is listed in openFields.
- Every source line is preserved: ingredients keep originalText, and the
  complete slide text is stored in originalPages.
- Classification (category, cuisine, collection) comes from the slide
  headers; where the header is silent, the field stays open.

Usage: python3 -I scripts/import_hedonist_json.py <input.json> <output.json>
"""
import json
import re
import sys
import uuid
from datetime import datetime, timezone

NOW = datetime.now(timezone.utc).isoformat()

UNITS = {
    "g": "g", "kg": "kg", "ml": "ml", "l": "l", "EL": "EL", "TL": "TL",
    "Prise": "Prise", "Prisen": "Prise", "Zehe": "Zehe", "Zehen": "Zehe",
    "Zweig": "Zweig", "Zweige": "Zweig", "Filets": "Filet", "Filet": "Filet",
    "Stk": "Stk", "Stück": "Stk", "Bund": "Bund", "Scheiben": "Scheibe", "Scheibe": "Scheibe",
}
NUM = r"(?:\d+(?:[.,’']\d+)*|½|¼|¾|\d+\s*[½¼¾]|\d+½)"
QTY_RE = re.compile(rf"^(?P<q>{NUM})(?:\s*[–-]\s*(?P<q2>{NUM}))?\s*(?P<rest>.*)$")
FRACTIONS = {"½": 0.5, "¼": 0.25, "¾": 0.75}

CATEGORY_MAP = {
    "HAUPTGANG": "Hauptgänge", "HAUPTGÄNGE": "Hauptgänge", "VORSPEISE": "Vorspeisen",
    "VORSPEISEN": "Vorspeisen", "SUPPEN": "Suppen", "SALATE": "Salate",
}


def uid() -> str:
    return str(uuid.uuid4())


def to_number(s: str) -> float:
    s = s.strip().replace("’", "").replace("'", "")
    total = 0.0
    for f, v in FRACTIONS.items():
        if f in s:
            total += v
            s = s.replace(f, "").strip()
    if s:
        total += float(s.replace(",", "."))
    return total


def parse_ingredient(line: str) -> dict:
    original = line.strip()
    text = original.lstrip("•").strip()
    optional = False
    prep_prefix = None
    m = re.match(r"^(Optional|Variante|Zum Servieren)\s*:\s*(.*)$", text, re.I)
    if m:
        label, text = m.group(1), m.group(2)
        if label.lower() in ("optional", "variante"):
            optional = True
        prep_prefix = {"optional": None, "variante": "Variante", "zum servieren": "zum Servieren"}[label.lower()]
    ing = {"id": uid(), "name": text, "scalable": True, "alternatives": [], "originalText": original}
    if optional:
        ing["isOptional"] = True
    qm = QTY_RE.match(text)
    if qm and qm.group("rest"):
        rest = qm.group("rest").strip()
        unit = None
        um = re.match(r"^(\S+)\s+(.*)$", rest)
        if um and um.group(1) in UNITS:
            unit = UNITS[um.group(1)]
            rest = um.group(2)
        elif rest in UNITS:
            unit, rest = UNITS[rest], ""
        if rest or unit:
            ing["quantity"] = to_number(qm.group("q"))
            if qm.group("q2"):
                ing["quantityMax"] = to_number(qm.group("q2"))
            if unit:
                ing["unit"] = unit
            name = rest
            # «Rindsfilet, für Rohverzehr geeignet» → name + preparation
            first = name.split(", ", 1)[0]
            # Split only «Noun, preparation» – not «ganzer, ausgenommener Weissfisch».
            if ", " in name and "(" not in first and not first.islower():
                name, prep = name.split(", ", 1)
                ing["preparation"] = prep
            if ing.get("preparation") == "optional" or "(optional)" in name:
                ing["isOptional"] = True
            ing["name"] = name  # keep the original spelling and case
            if unit == "Prise":
                ing["scalable"] = False
    else:
        # Seasoning without amount («Salz und Pfeffer», «Tabasco nach Geschmack»)
        ing["scalable"] = False
    if prep_prefix:
        ing["preparation"] = f"{prep_prefix}" + (f", {ing['preparation']}" if ing.get("preparation") else "")
    return ing


def split_ingredient_block(block: str) -> list[tuple[str | None, list[str]]]:
    """Returns [(group heading or None, [lines])]. Lines joined with « · » are split."""
    groups: list[tuple[str | None, list[str]]] = [(None, [])]
    for raw in block.split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line.upper() == line and not re.search(r"\d", line) and len(line) > 3:
            groups.append((line.title() if line.isupper() else line, []))
            continue
        for part in re.split(r"\s+·\s+", line):
            if part.strip():
                groups[-1][1].append(part.strip())
    return [g for g in groups if g[1]]


STEP_RE = re.compile(r"^\s*(\d{1,2})\s+(.*)$")


def parse_steps(block: str) -> list[str]:
    steps: list[str] = []
    for raw in block.split("\n"):
        line = raw.strip()
        if not line:
            continue
        m = STEP_RE.match(line)
        if m:
            steps.append(m.group(2).strip())
        elif steps:
            steps[-1] += " " + line
        else:
            steps.append(line)
    return steps


def step(title: str) -> dict:
    return {"id": uid(), "title": title, "equipment": [], "dependsOn": [], "ingredients": []}


def component(name: str, kind: str, ingredient_lines: list[str], steps: list[str]) -> dict:
    return {
        "id": uid(),
        "name": name,
        "kind": kind,
        "ingredients": [parse_ingredient(l) for l in ingredient_lines],
        "steps": [step(s) for s in steps],
    }


def minutes(text: str | None) -> int | None:
    """Only exact single values are converted («40 Minuten»); ranges stay text."""
    if not text:
        return None
    m = re.fullmatch(r"(?:ca\.\s*)?(\d+)\s*Minuten", text.strip(), re.I)
    return int(m.group(1)) if m else None


STATUS = {"Freigegeben": "final", "Entwurf": "development"}


def base_recipe(src: dict) -> dict:
    return {
        "id": uid(),
        "title": src["titel"],
        "status": STATUS.get(src["status"], "development"),
        "isFavorite": False,
        "tags": [],
        "collections": [],
        "servingsUnit": "persons",
        "isReconstruction": False,
        "sources": [src["quelle"]],
        "openFields": [],
        "createdAt": NOW,
        "updatedAt": NOW,
    }


def finish(recipe: dict, version: dict) -> dict:
    version.setdefault("id", uid())
    version.setdefault("versionNumber", 1)
    version.setdefault("origin", "import")
    version.setdefault("state", "active")
    version.setdefault("createdAt", NOW)
    version.setdefault("changeSummary", "Import aus dem bestehenden HEDONIST-Kochbuch")
    recipe["versions"] = [version]
    recipe["currentVersionId"] = version["id"]
    # Mark everything that is genuinely missing.
    checks = {
        "Kategorie": recipe.get("category"),
        "Küche/Herkunft": recipe.get("cuisine"),
        "Zubereitungszeit": version.get("totalTimeText"),
        "Zubereitungsschritte": any(c["steps"] for c in version["components"]) and not recipe.pop("_steps_incomplete", False),
        "Anrichten": version.get("plating"),
        "Tipps & Varianten": version.get("tips"),
        "Weinempfehlung": version.get("winePairing"),
        "Schwierigkeitsgrad": recipe.get("difficulty"),
        "Foto": None,
    }
    missing = {k for k, v in checks.items() if not v} | set(recipe["openFields"])
    # Drop generic entries when a more specific one exists («Zubereitungsschritte (…)»).
    missing = {m for m in missing if not any(o != m and o.startswith(m + " (") for o in missing)}
    recipe["openFields"] = sorted(missing)
    return recipe


def page_texts(src: dict) -> list[list[str]]:
    return [p["text"] for p in src.get("originalseiten", [])]


def find_after(texts: list[str], label: str) -> str | None:
    for i, t in enumerate(texts):
        if t.strip().upper() == label.upper() and i + 1 < len(texts):
            return texts[i + 1]
    return None


def header_category(header: str) -> tuple[str | None, str | None, str | None]:
    """«HEDONIST / SUPPEN / Kroatisch / Dalmatinisch» → (category, cuisine, collection)."""
    parts = [p.strip() for p in re.split(r"\s{2,}/\s{2,}|\s+/\s+", header) if p.strip()]
    parts = [p for p in parts if p.upper() not in ("HEDONIST", "MEIN KOCHBUCH")]
    category = cuisine = collection = None
    rest = []
    for p in parts:
        key = p.upper()
        if key in CATEGORY_MAP and not category:
            category = CATEGORY_MAP[key]
        elif "KOLLEKTION" in key:
            collection = p
        elif re.match(r"^\d+\s+PERSONEN$", key):
            continue
        else:
            rest.append(p)
    if rest:
        cuisine = " / ".join(x.title() if x.isupper() else x for x in rest)
    return category, cuisine, collection


# ---------------------------------------------------------------------------
# Format A: classic two-slide layout (soups, salads, starters, mains)
# ---------------------------------------------------------------------------

def convert_two_slide(src: dict) -> dict:
    s1, s2 = page_texts(src)[:2]
    r = base_recipe(src)
    r["category"], r["cuisine"], _ = header_category(s1[0])
    meta = s1[2]  # «4 Personen · 40 Minuten»
    servings = int(re.match(r"(\d+)", meta).group(1))
    time_text = meta.split("·", 1)[1].strip() if "·" in meta else None
    ing_block = find_after(s1, "ZUTATEN") or ""
    tips_block = find_after(s1, "ANRICHTEN, TIPPS & WEIN") or ""
    tips = wine = None
    m = re.search(r"TIPPS / VARIANTEN\n(.*?)(?:\n\s*\n|\Z)", tips_block, re.S)
    if m:
        tips = m.group(1).strip()
    m = re.search(r"PASSENDER WEIN\n(.*)$", tips_block, re.S)
    if m:
        wine = m.group(1).strip()
    steps = parse_steps(next(t for t in s2 if re.match(r"^\s*1\s", t)))
    comps = []
    for heading, lines in split_ingredient_block(ing_block):
        comps.append(component(heading or r["title"], "main" if not comps else "other", lines, []))
    comps[0]["steps"] = [step(s) for s in steps]
    version = {
        "servings": servings,
        "totalTimeText": time_text,
        "prepMinutes": minutes(time_text),
        "tips": tips,
        "winePairing": wine,
        "components": comps,
    }
    r["originalPages"] = src["originalseiten"]
    return finish(r, version)


# ---------------------------------------------------------------------------
# Format B: Bruschetta collection (two slides each)
# ---------------------------------------------------------------------------

def convert_bruschetta(src: dict) -> dict:
    s1, s2 = page_texts(src)[:2]
    r = base_recipe(src)
    number, title = re.match(r"^(\d+)\s+(.*)$", src["titel"]).groups()
    r["title"] = title.strip()
    r["category"] = "Vorspeisen"
    r["subcategory"] = "Bruschetta"
    r["collections"] = ["Le Nove Bruschette"]
    r["tags"] = [f"Bruschetta {number}"]
    r["servingsUnit"] = "pieces"
    r["servingsLabel"] = "Bruschettas"
    meta = s1[3]  # «4 Bruschettas · 15 Minuten + … · FREIGEGEBEN»
    parts = [p.strip() for p in meta.split("·")]
    servings = int(re.match(r"(\d+)", parts[0]).group(1))
    time_text = parts[1] if len(parts) > 1 else None
    ing_block = find_after(s1, "ZUTATEN") or ""
    lines = [l for _, ls in split_ingredient_block(ing_block) for l in ls]
    bread = find_after(s1, "BROT & HINWEIS")
    hint_idx = s1.index("BROT & HINWEIS") if "BROT & HINWEIS" in s1 else None
    hint = s1[hint_idx + 2] if hint_idx is not None and hint_idx + 2 < len(s1) else None
    steps = [re.sub(r"^\d+\s+", "", t).strip() for t in s2 if re.match(r"^\d{2}\s+", t)]
    plating = find_after(s2, "ANRICHTEN & GARNITUR")
    tw = find_after(s2, "TIPPS & WEIN") or ""
    tips, _, wine = tw.partition("|")
    wine = re.sub(r"^\s*Wein:\s*", "", wine).strip() or None
    comp = component(r["title"], "main", lines, steps)
    version = {
        "servings": servings,
        "totalTimeText": time_text,
        "prepMinutes": minutes(time_text),
        "plating": plating,
        "tips": tips.strip() or None,
        "winePairing": wine,
        "components": [comp],
    }
    notes = [x for x in [f"Brot: {bread}" if bread else None, hint.replace("\n\n", " ") if hint else None] if x]
    r["description"] = None
    r["inspirationNote"] = " ".join(notes) or None
    r["originalPages"] = src["originalseiten"]
    return finish(r, version)


# ---------------------------------------------------------------------------
# Hand-structured recipes with unique layouts (text taken verbatim)
# ---------------------------------------------------------------------------

def convert_straccetti(src: dict) -> dict:
    s3, s4, s5 = page_texts(src)
    r = base_recipe(src)
    r["category"], r["cuisine"] = "Hauptgänge", "Italienisch inspiriert"
    r["subcategory"] = "Pasta"
    ing_lines = [l for _, ls in split_ingredient_block(s3[4]) for l in ls]
    steps = parse_steps(s4[2])
    tips = s5[2].strip()
    wine = s5[4].strip()
    stock_text = src["chat_ergaenzung"]
    head, _, rest = stock_text.partition("=")
    stock_items_text, _, storage_text = rest.partition(". ")
    stock_ings = []
    for part in [p.strip() for p in stock_items_text.split(",")]:
        p = parse_ingredient(part)
        stock_ings.append({k: p[k] for k in ("name", "quantity", "unit", "originalText") if k in p})
    version = {
        "servings": 3,
        "totalTimeText": "ca. 35–40 Minuten",
        "tips": tips,
        "winePairing": wine,
        "makeAhead": "Vorratssauce ohne Parmesan, Fleisch und Pasta (siehe Vorratssauce).",
        "storage": "Vorratssauce: 2 Tage bei max. 4 °C.",
        "freezing": "Vorratssauce: " + storage_text.strip(),
        "stockBatch": {"servings": 12, "ingredients": stock_ings, "note": head.strip()},
        "components": [component(r["title"], "main", ing_lines, steps)],
    }
    r["tags"] = ["Vorratssauce"]
    r["originalPages"] = src["originalseiten"]
    r["sources"].append("Chat-Ergänzung (Vorratssauce)")
    return finish(r, version)


def convert_carpaccio_nusret(src: dict) -> dict:
    s6, s7, s8, s9 = page_texts(src)
    r = base_recipe(src)
    r["title"] = "Rinds-Carpaccio nach Art von Nusr-Et"
    r["category"], r["cuisine"] = "Vorspeisen", "Steakhouse-inspiriert"
    r["isReconstruction"] = True
    r["reconstructionNote"] = "Rezept ist eine Rekonstruktion nach Art des Restaurants, kein bestätigtes Original."
    r["restaurantName"] = "Nusr-Et"
    ing_lines = s6[4].split("\n")[1:]  # first line is «ZUTATEN»
    steps = parse_steps(s7[3])
    plating_steps = []
    for i in range(1, len(s8) - 1, 2):
        if re.match(r"^\d{2}\s+", s8[i]):
            plating_steps.append(f"{re.sub(r'^\d{2}\s+', '', s8[i])}: {s8[i + 1]}")
    tw = s9[3]
    tips_part, _, wine_part = tw.partition("WEIN")
    wine, _, _hint = wine_part.strip().partition("\n\n")
    version = {
        "servings": 4,
        "totalTimeText": "25–30 Minuten",
        "plating": "\n".join(plating_steps),
        "tips": tips_part.replace("TIPPS", "").strip(),
        "winePairing": wine.strip(),
        "components": [component(r["title"], "main", ing_lines, steps)],
    }
    r["originalPages"] = src["originalseiten"]
    r["openFields"] = ["Status (Original: «Bestehend»)"]
    return finish(r, version)


def convert_kaltplatte(src: dict) -> dict:
    s10, s11, s12, s13 = page_texts(src)
    r = base_recipe(src)
    r["title"] = "Internationale Gourmet-Kaltplatte"
    r["category"], r["cuisine"] = "Vorspeisen", "International"
    r["subcategory"] = "Apéro"
    groups = split_ingredient_block(s10[4])
    comps = [component(h or "Platte", "main" if i == 0 else "other", ls, []) for i, (h, ls) in enumerate(groups)]
    comps[0]["steps"] = [step(s) for s in parse_steps(s11[3])]
    plating_steps = []
    for i in range(1, len(s12) - 1, 2):
        if re.match(r"^\d{2}\s+", s12[i]):
            plating_steps.append(f"{re.sub(r'^\d{2}\s+', '', s12[i])}: {s12[i + 1]}")
    serve, _, rest = s13[3].partition("WEIN")
    wine, _, status_note = rest.strip().partition("\n\n")
    version = {
        "servings": 4,
        "totalTimeText": "Ca. 30 Minuten",
        "prepMinutes": 30,
        "plating": "\n".join(plating_steps),
        "tips": serve.replace("SERVIEREN", "").strip(),
        "winePairing": wine.strip(),
        "components": comps,
    }
    r["inspirationNote"] = "Auswahl nach unserem letzten Gespräch. " + status_note.strip()
    r["originalPages"] = src["originalseiten"]
    r["openFields"] = ["Status (Original: «Bestehend»)"]
    return finish(r, version)


def convert_languste(src: dict) -> dict:
    s35, s36, s37 = page_texts(src)
    r = base_recipe(src)
    r["category"], r["cuisine"] = "Hauptgänge", "Dalmatinische Küche"
    r["subcategory"] = "Pasta"
    r["originalTitle"] = "Spaghettoni all’Aragosta"
    r["isReconstruction"] = True
    r["reconstructionNote"] = "Nach dem Foto rekonstruiert; kein bestätigtes Originalrezept des Restaurants."
    r["restaurantName"] = "Restaurant Bocel"
    r["place"] = "Trogir, Kroatien"
    r["memoryDate"] = "2024-03-21"
    groups = split_ingredient_block(s35[5])
    finish_block, _, wine_block = s35[7].partition("WEINEMPFEHLUNG")
    comps = []
    for h, ls in groups:
        kind = "sauce" if h and "SAUCE" in h.upper() else "main"
        comps.append(component(h or r["title"], kind, ls, []))
    comps.append(component("Finish & Servieren", "garnish", [l for l in finish_block.split("\n") if l.strip()], []))
    steps = parse_steps(s36[4])
    comps[0]["steps"] = [step(s) for s in steps]
    t = s37[4]
    def section(name: str) -> str | None:
        m = re.search(rf"{name}\n(.*?)(?:\n\s*\n[A-ZÄÖÜ ]+\n|\Z)", t, re.S)
        return m.group(1).strip() if m else None
    version = {
        "servings": 4,
        "totalTimeText": "ca. 75 Minuten",
        "plating": "Auf vorgewärmter ovaler Platte anrichten, Languste darauflegen, mit Olivenöl und Petersilie vollenden.",
        "tips": "\n\n".join(x for x in [
            "Der Geschmack: " + (section("DER GESCHMACK") or ""),
            "Wichtig für die Sicherheit: " + (section("WICHTIG FÜR DIE SICHERHEIT") or ""),
            "Varianten: " + (section("VARIANTEN") or ""),
        ]),
        "winePairing": " ".join(wine_block.split()),
        "components": comps,
    }
    r["memories"] = section("PERSÖNLICHE ERINNERUNG")
    # Slide meta says FREIGEGEBEN while the export lists «Entwurf» – keep export status, note conflict.
    r["openFields"] = ["Status prüfen (Folie: «Freigegeben», Export: «Entwurf»)"]
    r["originalPages"] = src["originalseiten"]
    return finish(r, version)


def convert_chat(src: dict, *, category, subcategory, cuisine, time_text, plating, wine, extra) -> dict:
    r = base_recipe(src)
    r["category"], r["subcategory"], r["cuisine"] = category, subcategory, cuisine
    steps = src["zubereitung"]
    incomplete = len(steps) == 1 and "nicht vollständig" in steps[0]
    comp = component(r["title"], "main", src["zutaten"], [] if incomplete else steps)
    version = {
        "servings": src["portionen"],
        "totalTimeText": time_text,
        "prepMinutes": minutes(time_text),
        "plating": plating,
        "winePairing": wine,
        "components": [comp],
    }
    r.update(extra)
    if incomplete:
        r["_steps_incomplete"] = True
        r["openFields"] = ["Zubereitungsschritte (im Gesprächsauszug nicht vollständig enthalten)"]
    r["inspirationNote"] = src.get("hinweise")
    r["originalPages"] = {"chat": {k: src[k] for k in ("portionen", "zutaten", "zubereitung", "hinweise")}}
    return finish(r, version)


def convert(data: dict) -> list[dict]:
    out = []
    for src in data["rezepte"]:
        t = src["titel"]
        if t.startswith("Spaghetti agli Straccetti"):
            out.append(convert_straccetti(src))
        elif t.startswith("Rinds-Carpaccio nach Art"):
            out.append(convert_carpaccio_nusret(src))
        elif t.startswith("Internationale Gourmet"):
            out.append(convert_kaltplatte(src))
        elif re.match(r"^0\d\s+", t):
            out.append(convert_bruschetta(src))
        elif t.startswith("Spaghettoni mit Languste"):
            out.append(convert_languste(src))
        elif t.startswith("Spaghetti alle Cozze"):
            out.append(convert_chat(
                src, category="Hauptgänge", subcategory="Pasta", cuisine="Italienisch", time_text="45 Minuten",
                plating="Weisser Teller, Muscheln fächerförmig, Basilikum und Öl.",
                wine="Vermentino di Sardegna, Grillo oder Pošip",
                extra={"isReconstruction": True, "reconstructionNote": "Foto-Rekonstruktion, nicht bestätigtes Original.",
                       "restaurantName": "Da Mario", "place": "Sursee"}))
        elif t.startswith("Paccheri del Duca"):
            out.append(convert_chat(
                src, category="Hauptgänge", subcategory="Pasta", cuisine="Italienisch", time_text=None,
                plating="Mit Guanciale, Parmesanhobeln und Pfeffer auf schwarzem Teller servieren.",
                wine="Cervaro della Sala oder Gaja Barbaresco",
                extra={"isReconstruction": True,
                       "reconstructionNote": "Rekonstruktion. Carbonara als Basis, keine klassische Carbonara. Rahm nicht bestätigt; 50–80 ml letzter Vorschlag.",
                       "restaurantName": "Ristorante LEO", "place": "Zürich",
                       "memories": "Originalfoto: IMG_DA3AC0D8-9CBA-4C63-A1E5-7695433C3A57.jpeg"}))
        elif t.startswith("Schweizer Wurst-Käse-Salat"):
            out.append(convert_chat(
                src, category="Salate", subcategory=None, cuisine="Schweizerisch",
                time_text="20 Minuten plus 10 Minuten Ziehzeit", plating=None, wine="Chasselas Dézaley",
                extra={"inspirationNote": None}))
            out[-1]["versions"][0]["tips"] = "Optional Salat und Brot."
            out[-1]["openFields"] = sorted(set(out[-1]["openFields"]) - {"Tipps & Varianten"})
        else:
            out.append(convert_two_slide(src))
    # Menu categories agreed with the owner (29.11.2026): one category per recipe;
    # the original course is kept as subcategory.
    menu = {
        "Pasta": ["Spaghetti agli Straccetti", "Spaghetti alle Cozze", "Spaghettoni mit Languste", "Paccheri del Duca"],
        "Fisch & Meeresfrüchte": ["Branzino al Forno", "Ganzer Saint-Pierre"],
    }
    for r in out:
        for cat, prefixes in menu.items():
            if any(r["title"].startswith(p) for p in prefixes):
                r["category"], r["subcategory"] = cat, "Hauptgang"
    for r in out:
        r.pop("_steps_incomplete", None)
        if not r.get("description"):
            r.pop("description", None)
    return out


if __name__ == "__main__":
    data = json.load(open(sys.argv[1], encoding="utf-8"))
    recipes = convert(data)
    json.dump({"recipes": recipes}, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{len(recipes)} recipes written to {sys.argv[2]}")
