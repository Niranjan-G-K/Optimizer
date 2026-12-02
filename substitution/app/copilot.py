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
        ("paneer butter masala", "butter paneer", "paneer curry", "paneer dinner"),
        "Paneer Butter Masala Meal",
        [
            ("malai paneer", 1),
            ("salted butter", 1),
            ("tomatoes", 1),
            ("red onions", 1),
            ("coriander", 1),
            ("chakki atta", 1),
        ],
    ),
    (
        ("dal chawal", "dal rice", "indian staples", "monthly staples", "pantry staples"),
        "Indian Daily Staples",
        [
            ("toor dal", 1),
            ("basmati rice", 1),
            ("chakki atta", 1),
            ("sunflower oil", 1),
            ("tata salt", 1),
            ("red onions", 1),
        ],
    ),
    (
        ("high-protein breakfast", "protein breakfast", "healthy breakfast"),
        "High-Protein Breakfast",
        [
            ("brown eggs", 1),
            ("greek yogurt", 1),
            ("rolled oats", 1),
            ("toned milk", 1),
            ("bananas", 1),
        ],
    ),
    (
        ("breakfast", "morning essentials", "toast and eggs"),
        "Everyday Breakfast Bundle",
        [
            ("toned milk", 1),
            ("bread", 1),
            ("salted butter", 1),
            ("brown eggs", 1),
            ("instant coffee", 1),
        ],
    ),
    (
        ("movie night", "snacks", "tea time", "chai snacks", "evening snacks"),
        "Snacks & Beverage Night",
        [
            ("masala noodles", 1),
            ("potato chips", 2),
            ("coca-cola zero", 1),
            ("dairy milk silk", 1),
            ("tea gold", 1),
        ],
    ),
    (
        ("omelette", "egg toast"),
        "Egg & Toast Meal",
        [
            ("brown eggs", 1),
            ("bread", 1),
            ("salted butter", 1),
            ("red onions", 1),
            ("tomatoes", 1),
        ],
    ),
]

FILLER_PREFIXES = re.compile(
    r"^(please|can you|i need|i want|get me|buy|add|order|make|cook|ingredients for|for|some|a pack of|pack of)\s+",
    re.IGNORECASE,
)


def _extract_budget_and_servings(prompt: str, explicit_budget: Optional[float]) -> Tuple[Optional[float], int]:
    budget = explicit_budget
    if budget is None:
        m = re.search(r"(?:under|below|within|budget|max)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)", prompt, re.IGNORECASE)
        if m:
            budget = float(m.group(1))

    servings = 2
    s_match = re.search(r"(?:for|serves)\s+(\d+)\s*(?:people|persons|servings|guests)?", prompt, re.IGNORECASE)
    if s_match:
        servings = max(1, min(12, int(s_match.group(1))))

    return budget, servings


def _extract_intents(prompt: str) -> Tuple[Optional[str], List[Tuple[str, int, str]]]:
    lower = prompt.lower()
    budget, servings = _extract_budget_and_servings(prompt, None)
    _ = budget

    # 1. Check curated meal/intent patterns first
    matched_meals: List[str] = []
    intents: List[Tuple[str, int, str]] = []
    scale = max(1, (servings + 3) // 4) if servings > 4 else 1

    for triggers, meal_label, items in MEAL_RECIPES:
        if any(t in lower for t in triggers):
            matched_meals.append(meal_label)
            for term, base_qty in items:
                intents.append((term, base_qty * scale, f"Included for {meal_label}"))

    if intents:
        return ", ".join(matched_meals), intents

    # 2. Parse free-form shopping list phrases
    cleaned = re.sub(
        r"(?:under|below|within|budget|max)\s*(?:₹|rs\.?|inr)?\s*\d+(?:\.\d+)?",
        "",
        lower,
    )
    cleaned = re.sub(r"(?:for|serves)\s+\d+\s*(?:people|persons|servings|guests)?", "", cleaned)
    parts = re.split(r"[,;\n]+|\band\b|\bwith\b|\+|&", cleaned)

    for raw in parts:
        phrase = raw.strip()
        while True:
            updated = FILLER_PREFIXES.sub("", phrase).strip()
            if updated == phrase:
                break
            phrase = updated
        if len(phrase) < 2:
            continue

        qty = 1
        qty_match = re.match(r"^(\d+)\s*(?:x|×|packs?|pcs|kg|l)?\s+(.+)$", phrase)
        if qty_match:
            qty = max(1, min(20, int(qty_match.group(1))))
            phrase = qty_match.group(2).strip()

        if len(phrase) >= 2:
            intents.append((phrase, qty, f'Matched request "{phrase}"'))

    return None, intents


def build_copilot_plan(req: CopilotRequest) -> dict:
    budget, servings = _extract_budget_and_servings(req.prompt, req.budget)
    detected_scenario, intents = _extract_intents(req.prompt)

    # Only match against in-stock catalog products
    in_stock_catalog: List[Tuple[ProductRecord, List[str], float, str]] = []
    for prod in req.catalog:
        avail_plats, best_price, best_plat = _in_stock_platforms(prod.listings)
        if avail_plats and best_price is not None and best_plat is not None:
            in_stock_catalog.append((prod, avail_plats, best_price, best_plat))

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
        sims, model_used = embedder.compute_similarities(term, catalog_texts)
        term_tokens = {tok for tok in re.findall(r"[a-z0-9]+", term.lower()) if len(tok) >= 2}

        best_idx = -1
        best_score = -1.0
        for idx, (prod, _, _, _) in enumerate(in_stock_catalog):
            sem = sims[idx]
            prod_hay = f"{prod.name} {prod.brand} {prod.category} {' '.join(prod.tags)}".lower()
            token_hits = sum(1 for tok in term_tokens if tok in prod_hay)
            lexical_bonus = (token_hits / len(term_tokens)) if term_tokens else 0.0
            score = 0.60 * sem + 0.40 * lexical_bonus
            if score > best_score:
                best_score = score
                best_idx = idx

        # Prevent hallucinated matches for items not present in the catalog
        if best_idx < 0 or best_score < 0.34:
            unmatched_terms.append(term)
            continue

        prod, avail_plats, best_price, best_plat = in_stock_catalog[best_idx]
        confidence = round(min(99.0, max(35.0, best_score * 100.0)), 1)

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
                # Fit 1 unit within budget if multi-pack exceeded cap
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
