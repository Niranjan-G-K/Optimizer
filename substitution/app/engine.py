from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

from .attributes import (
    detect_spec_conflicts,
    evaluate_quantity_compatibility,
    extract_attributes,
)
from .embeddings import embedder


class ListingInput(BaseModel):
    price: float
    mrp: float
    in_stock: bool
    stock_qty: int = 25


class ProductRecord(BaseModel):
    product_id: str
    slug: str
    name: str
    brand: str
    category: str
    unit: str
    description: str = ""
    image_emoji: str = "🛒"
    tags: List[str] = Field(default_factory=list)
    listings: Dict[str, ListingInput]


class SubstitutionRequest(BaseModel):
    unavailable_items: List[ProductRecord]
    catalog: List[ProductRecord]
    platform_names: Dict[str, str] = Field(
        default_factory=lambda: {
            "blinkit": "Blinkit",
            "zepto": "Zepto",
            "instamart": "Swiggy Instamart",
            "bigbasket": "BigBasket",
        }
    )
    max_per_item: int = Field(default=6, ge=1, le=20)


TIER_META: dict[str, tuple[int, str]] = {
    "CROSS_PLATFORM_EXACT": (1, "Exact Product on Another Platform"),
    "SAME_BRAND_EQUIVALENT": (2, "Same Brand & Matching Quantity"),
    "CROSS_BRAND_EQUIVALENT": (3, "Equivalent Product (Other Brand)"),
    "CATEGORY_SIMILAR": (4, "Similar Product in Category"),
}


def _product_embedding_text(p: ProductRecord) -> str:
    return f"{p.brand} {p.name} {p.category} {p.unit} {p.description} {' '.join(p.tags)}"


def _in_stock_platforms(
    listings: Dict[str, ListingInput],
) -> tuple[List[str], Optional[float], Optional[str]]:
    in_stock_plats = [slug for slug, lst in listings.items() if lst.in_stock]
    if not in_stock_plats:
        return [], None, None
    best_slug = min(in_stock_plats, key=lambda s: listings[s].price)
    return in_stock_plats, listings[best_slug].price, best_slug


def _reference_price(p: ProductRecord) -> float:
    prices = [lst.price for lst in p.listings.values() if lst.price > 0]
    return min(prices) if prices else 0.0


def recommend_substitutes_for_item(
    target: ProductRecord,
    catalog: List[ProductRecord],
    platform_names: Dict[str, str],
    max_results: int = 6,
) -> dict:
    in_stock_self, self_best_price, self_best_plat = _in_stock_platforms(target.listings)
    out_of_stock_on = [
        slug for slug, lst in target.listings.items() if not lst.in_stock
    ]
    availability_status: Literal["GLOBALLY_UNAVAILABLE", "PARTIALLY_UNAVAILABLE", "IN_STOCK"] = (
        "GLOBALLY_UNAVAILABLE"
        if len(in_stock_self) == 0
        else ("PARTIALLY_UNAVAILABLE" if out_of_stock_on else "IN_STOCK")
    )

    ref_price = _reference_price(target)
    src_attrs = extract_attributes(
        target.name, target.unit, target.description, target.tags
    )

    recommendations: List[dict] = []

    # Tier 1: Exact same product available on another platform
    if in_stock_self and out_of_stock_on and self_best_price is not None and self_best_plat:
        tier_rank, tier_label = TIER_META["CROSS_PLATFORM_EXACT"]
        plat_labels = [platform_names.get(s, s) for s in in_stock_self]
        recommendations.append(
            {
                "product_id": target.product_id,
                "slug": target.slug,
                "name": target.name,
                "brand": target.brand,
                "category": target.category,
                "unit": target.unit,
                "image_emoji": target.image_emoji,
                "tier": "CROSS_PLATFORM_EXACT",
                "tier_rank": tier_rank,
                "tier_label": tier_label,
                "match_score": 100.0,
                "semantic_similarity": 1.0,
                "attribute_score": 1.0,
                "suggested_quantity": 1,
                "best_price": self_best_price,
                "price_difference": round(self_best_price - ref_price, 2),
                "best_platform": self_best_plat,
                "best_platform_name": platform_names.get(self_best_plat, self_best_plat),
                "available_platforms": in_stock_self,
                "reason": f"Exact same product is in stock on {', '.join(plat_labels)}.",
                "spec_warning": None,
                "requires_approval": True,
                "is_cross_platform_same_sku": True,
            }
        )

    # Filter in-stock catalog candidates (same product_type or same category)
    filtered_candidates: List[tuple[ProductRecord, List[str], float, str, object]] = []
    for cand in catalog:
        if cand.product_id == target.product_id:
            continue
        avail_plats, best_price, best_plat = _in_stock_platforms(cand.listings)
        if not avail_plats or best_price is None or best_plat is None:
            continue

        cand_attrs = extract_attributes(
            cand.name, cand.unit, cand.description, cand.tags
        )
        same_type = (
            src_attrs.product_type != "other"
            and cand_attrs.product_type == src_attrs.product_type
        )
        same_category = cand.category.lower() == target.category.lower()

        if not same_type and not same_category:
            continue

        filtered_candidates.append((cand, avail_plats, best_price, best_plat, cand_attrs))

    query_text = _product_embedding_text(target)
    cand_texts = [_product_embedding_text(c[0]) for c in filtered_candidates]
    similarities, model_used = embedder.compute_similarities(query_text, cand_texts)

    for idx, (cand, avail_plats, best_price, best_plat, cand_attrs) in enumerate(
        filtered_candidates
    ):
        sem_sim = similarities[idx] if idx < len(similarities) else 0.0
        same_type = (
            src_attrs.product_type != "other"
            and cand_attrs.product_type == src_attrs.product_type
        )
        same_brand = cand.brand.strip().lower() == target.brand.strip().lower()
        same_category = cand.category.strip().lower() == target.category.strip().lower()

        qty_score, suggested_qty, qty_note = evaluate_quantity_compatibility(
            src_attrs, cand_attrs
        )
        spec_conflicts = detect_spec_conflicts(src_attrs, cand_attrs)

        # Deterministic attribute score in [0, 1]
        attr_score = (
            (0.42 if same_type else 0.0)
            + (0.23 * qty_score)
            + (0.15 if same_brand else 0.0)
            + (0.10 if same_category else 0.0)
            + (0.10 if not spec_conflicts else 0.0)
        )
        attr_score = round(min(1.0, attr_score), 4)

        combined = 0.40 * sem_sim + 0.60 * attr_score

        # Guard against incorrect substitutions (e.g. toned milk vs full-cream milk)
        if spec_conflicts:
            combined *= 0.65

        # Determine strict 4-tier classification
        if same_type and not spec_conflicts and same_brand and qty_score >= 0.80:
            tier = "SAME_BRAND_EQUIVALENT"
        elif same_type and not spec_conflicts and qty_score >= 0.65:
            tier = "CROSS_BRAND_EQUIVALENT"
        else:
            tier = "CATEGORY_SIMILAR"

        tier_rank, tier_label = TIER_META[tier]
        match_score = round(min(99.0, max(1.0, combined * 100.0)), 1)

        reasons: List[str] = []
        if same_brand and same_type:
            reasons.append(f"Same brand ({cand.brand})")
        elif same_type:
            reasons.append(f"Equivalent {src_attrs.product_type.replace('_', ' ')} product")
        else:
            reasons.append(f"Same category ({cand.category})")

        if qty_note:
            reasons.append(qty_note)

        if src_attrs.is_organic and not cand_attrs.is_organic:
            reasons.append("Non-organic alternative")

        reasons.append(f"Semantic similarity {round(sem_sim * 100)}%")

        effective_price = round(best_price * suggested_qty, 2)
        price_diff = round(effective_price - ref_price, 2)

        recommendations.append(
            {
                "product_id": cand.product_id,
                "slug": cand.slug,
                "name": cand.name,
                "brand": cand.brand,
                "category": cand.category,
                "unit": cand.unit,
                "image_emoji": cand.image_emoji,
                "tier": tier,
                "tier_rank": tier_rank,
                "tier_label": tier_label,
                "match_score": match_score,
                "semantic_similarity": round(sem_sim, 3),
                "attribute_score": attr_score,
                "suggested_quantity": suggested_qty,
                "best_price": best_price,
                "effective_price": effective_price,
                "price_difference": price_diff,
                "best_platform": best_plat,
                "best_platform_name": platform_names.get(best_plat, best_plat),
                "available_platforms": avail_plats,
                "reason": " • ".join(reasons),
                "spec_warning": "; ".join(spec_conflicts) if spec_conflicts else None,
                "requires_approval": True,
                "is_cross_platform_same_sku": False,
            }
        )

    recommendations.sort(
        key=lambda r: (
            r["tier_rank"],
            -r["match_score"],
            r["best_price"],
        )
    )
    top_recs = recommendations[:max_results]

    return {
        "product_id": target.product_id,
        "slug": target.slug,
        "name": target.name,
        "brand": target.brand,
        "category": target.category,
        "unit": target.unit,
        "image_emoji": target.image_emoji,
        "reference_price": ref_price,
        "availability_status": availability_status,
        "out_of_stock_on": [platform_names.get(s, s) for s in out_of_stock_on],
        "in_stock_on": [platform_names.get(s, s) for s in in_stock_self],
        "embedding_model": model_used,
        "alternatives": top_recs,
        "has_alternatives": len(top_recs) > 0,
        "no_alternatives_reason": (
            None
            if top_recs
            else "No in-stock equivalent or same-category substitutes were found across any platform."
        ),
    }


def generate_substitutions(req: SubstitutionRequest) -> dict:
    results = [
        recommend_substitutes_for_item(
            target=item,
            catalog=req.catalog,
            platform_names=req.platform_names,
            max_results=req.max_per_item,
        )
        for item in req.unavailable_items
    ]
    return {
        "embedding_model": embedder.active_model_label,
        "items_analyzed": len(results),
        "substitutions": results,
    }
