from __future__ import annotations

import re
from typing import Dict, List, Optional, Tuple
from pydantic import BaseModel, Field

from .embeddings import embedder
from .engine import ProductRecord, _in_stock_platforms


class CopilotRequest(BaseModel):
    prompt: str = Field(min_length=2, max_length=400)
    catalog: List[ProductRecord]
    budget: Optional[float] = Field(default=None, gt=0)
    platform_names: Dict[str, str] = Field(
        default_factory=lambda: {
            "blinkit": "Blinkit",
            "zepto": "Zepto",
            "instamart": "Swiggy Instamart",
            "bigbasket": "BigBasket",
        }
    )


# Domain meal/intent templates mapped to core grocery search intents
MEAL_RECIPES: List[Tuple[Tuple[str, ...], str, List[Tuple[str, int]]]] = [
    (
        ("paneer butter masala", "butter paneer", "paneer curry", "paneer dinner", "paneer tikka", "shahi paneer"),
        "Paneer Butter Masala Meal",
        [
            ("malai paneer", 1),
            ("salted butter", 1),
            ("tomatoes", 1),
            ("red onions", 1),
            ("kitchen king masala", 1),
            ("garam masala", 1),
            ("coriander", 1),
            ("chakki atta", 1),
        ],
    ),
    (
        ("dal chawal", "dal rice", "indian staples", "monthly staples", "pantry staples", "groceries for home", "indian cooking"),
        "Indian Daily Staples",
        [
            ("toor dal", 1),
            ("basmati rice", 1),
            ("turmeric powder", 1),
            ("garam masala", 1),
            ("chakki atta", 1),
            ("sunflower oil", 1),
            ("tata salt", 1),
            ("red onions", 1),
        ],
    ),
    (
        ("high-protein breakfast", "protein breakfast", "healthy breakfast", "gym diet", "high protein", "fitness diet"),
        "High-Protein Meal & Breakfast",
        [
            ("brown eggs", 1),
            ("greek yogurt", 1),
            ("rolled oats", 1),
            ("toned milk", 1),
            ("bananas", 1),
            ("malai paneer", 1),
        ],
    ),
    (
        ("breakfast", "morning essentials", "toast and eggs", "sandwich"),
        "Breakfast & Sandwich Essentials",
        [
            ("toned milk", 1),
            ("bread", 1),
            ("salted butter", 1),
            ("brown eggs", 1),
            ("instant coffee", 1),
            ("pure sugar", 1),
        ],
    ),
    (
        ("movie night", "snacks", "tea time", "chai snacks", "evening snacks", "party snacks"),
        "Snacks & Beverage Bundle",
        [
            ("masala noodles", 1),
            ("potato chips", 2),
            ("coca-cola zero", 1),
            ("dairy milk silk", 1),
            ("tea gold", 1),
        ],
    ),
    (
        ("omelette", "egg toast", "egg curry", "boiled eggs"),
        "Egg Meal Essentials",
        [
            ("brown eggs", 1),
            ("bread", 1),
            ("salted butter", 1),
            ("red onions", 1),
            ("tomatoes", 1),
            ("turmeric powder", 1),
        ],
    ),
    (
        ("coffee break", "tea break"),
        "Tea & Coffee Refreshments",
        [
            ("tea gold", 1),
            ("instant coffee", 1),
            ("toned milk", 1),
            ("pure sugar", 1),
        ],
    ),
    (
        ("fruit", "fruits", "healthy fruit"),
        "Fresh Fruits",
        [
            ("bananas", 1),
            ("apples", 1),
        ],
    ),
    (
        ("vegetable", "vegetables", "sabzi", "veggies", "salad"),
        "Fresh Vegetables",
        [
            ("tomatoes", 1),
            ("red onions", 1),
            ("potatoes", 1),
            ("coriander", 1),
        ],
    ),
    (
        ("dairy", "milk products"),
        "Dairy & Eggs",
        [
            ("toned milk", 1),
            ("salted butter", 1),
            ("malai paneer", 1),
            ("greek yogurt", 1),
        ],
    ),
    (
        ("cleaning", "home care", "hygiene", "laundry", "personal care", "bathroom"),
        "Home & Personal Care",
        [
            ("handwash", 1),
            ("detergent", 1),
            ("dishwash", 1),
            ("toothpaste", 1),
        ],
    ),
    (
        ("biryani", "pulao", "fried rice"),
        "Biryani / Pulao Base Ingredients",
        [
            ("basmati rice", 1),
            ("red onions", 1),
            ("tomatoes", 1),
            ("garam masala", 1),
            ("pure cow ghee", 1),
            ("coriander", 1),
        ],
    ),
]

# Single-item dish/beverage culinary companion expansion (triggered when prompt asks
# to prepare/make a single item like "coffee for 2 people", "dal", "tea", "oats")
SINGLE_DISH_COMPANIONS: List[Tuple[Tuple[str, ...], str, List[Tuple[str, int]]]] = [
    (
        ("coffee", "espresso", "cappuccino", "latte", "filter coffee"),
        "Coffee Preparation (Coffee, Milk & Sugar)",
        [
            ("instant coffee", 1),
            ("toned milk", 1),
            ("pure sugar", 1),
        ],
    ),
    (
        ("dal", "dal fry", "dal tadka", "toor dal", "arhar dal", "lentils"),
        "Dal Preparation (Dal, Masalas & Tadka)",
        [
            ("toor dal", 1),
            ("turmeric powder", 1),
            ("garam masala", 1),
            ("tomatoes", 1),
            ("red onions", 1),
            ("sunflower oil", 1),
            ("tata salt", 1),
            ("coriander", 1),
        ],
    ),
    (
        ("tea", "chai", "masala chai"),
        "Tea / Chai Preparation (Tea, Milk & Sugar)",
        [
            ("tea gold", 1),
            ("toned milk", 1),
            ("pure sugar", 1),
        ],
    ),
    (
        ("noodles", "maggi"),
        "Noodles & Veggie Prep",
        [
            ("masala noodles", 1),
            ("tomatoes", 1),
            ("red onions", 1),
            ("salted butter", 1),
        ],
    ),
    (
        ("oats", "oatmeal", "porridge"),
        "Oatmeal Breakfast Prep",
        [
            ("rolled oats", 1),
            ("toned milk", 1),
            ("forest honey", 1),
            ("bananas", 1),
        ],
    ),
]

# Common Indian & everyday grocery synonyms to boost zero-miss matching
SYNONYM_MAP: Dict[str, str] = {
    "curd": "yogurt",
    "dahi": "yogurt",
    "doodh": "milk",
    "makhan": "butter",
    "anda": "eggs",
    "ande": "eggs",
    "aloo": "potatoes",
    "pyaz": "onions",
    "pyaaz": "onions",
    "tamatar": "tomatoes",
    "dhania": "coriander",
    "atta": "chakki atta",
    "flour": "chakki atta",
    "roti": "chakki atta",
    "chawal": "basmati rice",
    "namak": "salt",
    "chai": "tea",
    "coke": "coca-cola",
    "cola": "coca-cola",
    "cold drink": "coca-cola",
    "soft drink": "coca-cola",
    "soda": "coca-cola",
    "kela": "bananas",
    "seb": "apples",
    "sabun": "handwash",
    "soap": "handwash",
    "bartan": "dishwash",
    "washing powder": "detergent",
    "surf": "detergent",
    "brush": "toothpaste",
    "paste": "toothpaste",
    "cereal": "corn flakes",
    "brown bread": "whole wheat bread",
    "white bread": "sandwich white bread",
}

FILLER_WORDS = {
    "please", "can", "you", "i", "need", "want", "get", "me", "buy", "add",
    "order", "make", "cook", "ingredients", "for", "some", "a", "an", "the",
    "pack", "packs", "of", "to", "my", "cart", "items", "groceries", "products",
    "list", "show", "suggest", "recommend", "give", "me", "today", "weekly",
    "daily", "home", "dinner", "lunch", "meal", "stuff", "things",
}

STOP_SPLIT_WORDS = {"and", "with", "plus", "also", "then"}


def _extract_budget_and_servings(prompt: str, explicit_budget: Optional[float]) -> Tuple[Optional[float], int]:
    budget = explicit_budget
    if budget is None:
        m = re.search(
            r"(?:under|below|within|budget|max|less\s+than|upto|up\s+to)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)",
            prompt,
            re.IGNORECASE,
        )
        if m:
            budget = float(m.group(1))

    servings = 2
    s_match = re.search(
        r"(?:for|serves)\s+(\d+)\s*(?:people|persons|servings|guests)?",
        prompt,
        re.IGNORECASE,
    )
    if s_match:
        servings = max(1, min(12, int(s_match.group(1))))

    return budget, servings


def _expand_synonyms(text: str) -> str:
    result = text.lower()
    for src, target in SYNONYM_MAP.items():
        if re.search(rf"\b{re.escape(src)}\b", result):
            result = re.sub(rf"\b{re.escape(src)}\b", target, result)
    return result


def _clean_phrase(phrase: str) -> str:
    tokens = re.findall(r"[a-z0-9]+", phrase.lower())
    filtered = [t for t in tokens if t not in FILLER_WORDS]
    return " ".join(filtered).strip()


def _extract_intents(
    prompt: str,
    catalog_vocab: set[str],
) -> Tuple[Optional[str], List[Tuple[str, int, str]]]:
    lower = prompt.lower()
    _, servings = _extract_budget_and_servings(prompt, None)

    # 1. Check curated meal/scenario templates (allow multiple scenarios in one prompt)
    matched_meals: List[str] = []
    intents: List[Tuple[str, int, str]] = []
    scale = max(1, (servings + 3) // 4) if servings > 4 else 1

    for triggers, meal_label, items in MEAL_RECIPES:
        if any(re.search(rf"\b{re.escape(t)}\b", lower) for t in triggers):
            matched_meals.append(meal_label)
            for term, base_qty in items:
                intents.append((term, base_qty * scale, f"Included for {meal_label}"))

    if intents:
        return ", ".join(matched_meals), intents

    # 2. Parse free-form shopping list phrases
    cleaned = re.sub(
        r"(?:under|below|within|budget|max|less\s+than|upto|up\s+to)\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?",
        "",
        lower,
    )
    cleaned = re.sub(r"(?:for|serves)\s+\d+\s*(?:people|persons|servings|guests)?", "", cleaned)
    parts = re.split(r"[,;\n]+|\band\b|\bwith\b|\bplus\b|\balso\b|\+|&", cleaned)

    for raw in parts:
        phrase = _expand_synonyms(raw.strip())
        qty = 1
        qty_match = re.match(r"^\s*(\d+)\s*(?:x|×|packs?|pcs|kg|l)?\s+(.+)$", phrase)
        if qty_match:
            qty = max(1, min(20, int(qty_match.group(1))))
            phrase = qty_match.group(2).strip()

        cleaned_phrase = _clean_phrase(phrase)
        if len(cleaned_phrase) < 2:
            continue

        # Handle space-separated multi-item lists like "milk bread eggs"
        tokens = cleaned_phrase.split()
        if len(tokens) >= 2 and qty == 1:
            matching_tokens = [t for t in tokens if t in catalog_vocab and len(t) >= 3]
            # Only split into individual tokens if multiple independent product nouns exist
            if len(matching_tokens) >= 2 and len(tokens) <= 6:
                for tok in matching_tokens:
                    intents.append((tok, 1, f'Matched "{tok}"'))
                continue

        intents.append((cleaned_phrase, qty, f'Matched "{cleaned_phrase}"'))

    # 3. Single-dish / single-beverage companion expansion:
    # When user enters a single dish/drink (e.g., "coffee for 2 people", "dal", "make tea"),
    # expand to all preparation ingredients (unlike multi-item lists like "milk, bread, coffee").
    if len(intents) == 1:
        single_term, single_qty, _ = intents[0]
        expanded_single: List[Tuple[str, int, str]] = []
        for triggers, scenario_label, bundle_items in SINGLE_DISH_COMPANIONS:
            if any(re.search(rf"\b{re.escape(t)}\b", single_term) for t in triggers):
                eff_scale = max(scale, single_qty)
                for term, base_qty in bundle_items:
                    expanded_single.append(
                        (term, base_qty * eff_scale, f"Included for {scenario_label}")
                    )
                return scenario_label, expanded_single

    return None, intents


def build_copilot_plan(req: CopilotRequest) -> dict:
    budget, servings = _extract_budget_and_servings(req.prompt, req.budget)

    # Only match against in-stock catalog products
    in_stock_catalog: List[Tuple[ProductRecord, List[str], float, str]] = []
    catalog_vocab: set[str] = set()
    for prod in req.catalog:
        avail_plats, best_price, best_plat = _in_stock_platforms(prod.listings)
        if avail_plats and best_price is not None and best_plat is not None:
            in_stock_catalog.append((prod, avail_plats, best_price, best_plat))
            for tok in re.findall(
                r"[a-z0-9]+",
                f"{prod.name} {prod.category} {' '.join(prod.tags)}".lower(),
            ):
                if len(tok) >= 3:
                    catalog_vocab.add(tok)

    detected_scenario, intents = _extract_intents(req.prompt, catalog_vocab)

    if not in_stock_catalog or not intents:
        return {
            "prompt": req.prompt,
            "embedding_model": embedder.active_model_label,
            "detected_scenario": detected_scenario,
            "budget": budget,
            "servings": servings,
            "recommended_items": [],
            "budget_trimmed_items": [],
            "unmatched_terms": [i[0] for i in intents] if intents else [req.prompt],
            "estimated_floor_total": 0.0,
            "within_budget": True,
            "requires_approval": True,
        }

    catalog_texts = [
        f"{p.brand} {p.name} {p.category} {p.unit} {p.description} {' '.join(p.tags)}"
        for p, _, _, _ in in_stock_catalog
    ]

    matched_by_product: Dict[str, dict] = {}
    unmatched_terms: List[str] = []
    model_used = embedder.active_model_label

    for term, qty, base_reason in intents:
        expanded_term = _expand_synonyms(term)
        sims, model_used = embedder.compute_similarities(expanded_term, catalog_texts)
        term_tokens = {
            tok for tok in re.findall(r"[a-z0-9]+", expanded_term.lower()) if len(tok) >= 2
        }

        best_idx = -1
        best_score = -1.0
        best_sem = 0.0
        for idx, (prod, _, _, _) in enumerate(in_stock_catalog):
            sem = sims[idx]
            prod_hay = f"{prod.name} {prod.brand} {prod.category} {' '.join(prod.tags)}".lower()
            token_hits = sum(1 for tok in term_tokens if tok in prod_hay)
            lexical_bonus = (token_hits / len(term_tokens)) if term_tokens else 0.0
            score = 0.60 * sem + 0.40 * lexical_bonus
            if score > best_score:
                best_score = score
                best_idx = idx
                best_sem = sem

        # Prevent hallucinated matches while accepting strong semantic matches
        if best_idx < 0 or (best_score < 0.28 and best_sem < 0.50):
            unmatched_terms.append(term)
            continue

        prod, avail_plats, best_price, best_plat = in_stock_catalog[best_idx]
        confidence = round(min(99.0, max(35.0, max(best_score, best_sem) * 100.0)), 1)

        if prod.product_id in matched_by_product:
            existing = matched_by_product[prod.product_id]
            existing["quantity"] = min(20, existing["quantity"] + qty)
            existing["estimated_line_total"] = round(
                existing["best_price"] * existing["quantity"], 2
            )
        else:
            matched_by_product[prod.product_id] = {
                "product_id": prod.product_id,
                "slug": prod.slug,
                "name": prod.name,
                "brand": prod.brand,
                "category": prod.category,
                "unit": prod.unit,
                "image_emoji": prod.image_emoji,
                "quantity": qty,
                "best_price": best_price,
                "estimated_line_total": round(best_price * qty, 2),
                "best_platform": best_plat,
                "best_platform_name": req.platform_names.get(best_plat, best_plat),
                "available_platforms": avail_plats,
                "confidence_score": confidence,
                "reason": f"{base_reason} • Semantic match {confidence}%",
                "requires_approval": True,
            }

    candidates = list(matched_by_product.values())
    candidates.sort(key=lambda item: -item["confidence_score"])

    selected: List[dict] = []
    budget_trimmed: List[dict] = []
    running_total = 0.0

    if budget is not None:
        for item in candidates:
            if running_total + item["estimated_line_total"] <= budget:
                selected.append(item)
                running_total = round(running_total + item["estimated_line_total"], 2)
            elif item["quantity"] > 1 and running_total + item["best_price"] <= budget:
                adjusted = dict(item)
                adjusted["quantity"] = 1
                adjusted["estimated_line_total"] = item["best_price"]
                selected.append(adjusted)
                running_total = round(running_total + adjusted["estimated_line_total"], 2)
            else:
                budget_trimmed.append(item)
    else:
        selected = candidates
        running_total = round(sum(i["estimated_line_total"] for i in selected), 2)

    return {
        "prompt": req.prompt,
        "embedding_model": model_used,
        "detected_scenario": detected_scenario,
        "budget": budget,
        "servings": servings,
        "recommended_items": selected,
        "budget_trimmed_items": budget_trimmed,
        "unmatched_terms": unmatched_terms,
        "estimated_floor_total": running_total,
        "within_budget": True if budget is None else running_total <= budget,
        "requires_approval": True,
    }
