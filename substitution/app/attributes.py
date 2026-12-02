from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Optional, Tuple

# Canonical product type keywords ordered from most specific to general
PRODUCT_TYPE_PATTERNS: list[tuple[str, tuple[str, ...]]] = [
    ("milk", ("milk", "toned milk", "full cream milk", "tetra")),
    ("butter", ("butter",)),
    ("paneer", ("paneer", "cottage cheese")),
    ("yogurt", ("yogurt", "yoghurt", "curd", "dahi")),
    ("eggs", ("egg", "eggs")),
    ("bread", ("bread", "loaf")),
    ("honey", ("honey",)),
    ("corn_flakes", ("corn flakes", "cornflakes")),
    ("oats", ("oats", "rolled oats")),
    ("atta", ("atta", "wheat flour", "chakki")),
    ("rice", ("rice", "basmati")),
    ("oil", ("sunflower oil", "cooking oil", "refined oil", "olive oil", "oil")),
    ("ghee", ("ghee", "cow ghee")),
    ("sugar", ("sugar", "sweetener")),
    ("masala", ("garam masala", "kitchen king", "masala", "turmeric", "haldi", "spices")),
    ("salt", ("salt",)),
    ("dal", ("dal", "toor", "arhar", "lentils", "pulses")),
    ("noodles", ("noodles", "maggi")),
    ("chips", ("chips", "crisps")),
    ("coffee", ("coffee",)),
    ("tea", ("tea", "chai")),
    ("soda", ("cola", "coca-cola", "soda", "beverage")),
    ("chocolate", ("chocolate", "silk")),
    ("handwash", ("handwash", "hand wash")),
    ("detergent", ("detergent", "wash")),
    ("toothpaste", ("toothpaste",)),
    ("dishwash", ("dishwash", "dish wash")),
    ("tomato", ("tomato", "tomatoes")),
    ("onion", ("onion", "onions")),
    ("potato", ("potato", "potatoes")),
    ("banana", ("banana", "bananas")),
    ("apple", ("apple", "apples")),
    ("coriander", ("coriander", "dhania")),
]

# Mutually exclusive variant specification groups to prevent incorrect substitutions
SPEC_GROUPS: dict[str, list[tuple[str, tuple[str, ...]]]] = {
    "milk_fat": [
        ("full_cream", ("full cream", "full-cream", "gold")),
        ("toned", ("toned", "taaza")),
        ("double_toned", ("double toned", "slim")),
        ("skimmed", ("skimmed",)),
    ],
    "bread_grain": [
        ("whole_wheat", ("whole wheat", "brown", "100% atta", "multigrain")),
        ("white", ("white bread", "sandwich white")),
    ],
    "sugar_variant": [
        ("zero_sugar", ("zero sugar", "sugar free", "diet")),
        ("regular", ("regular", "classic")),
    ],
}


@dataclass(frozen=True)
class ParsedAttributes:
    product_type: str
    qty_value: Optional[float]
    qty_dimension: Optional[str]  # "ml" | "g" | "pcs"
    specs: dict[str, str]
    is_organic: bool


def parse_quantity(unit_text: str) -> Tuple[Optional[float], Optional[str]]:
    """Normalize units into (value, dimension) where ml/L->ml, g/kg->g, pcs/pack->pcs."""
    text = unit_text.lower().strip()
    m = re.search(r"(\d+(?:\.\d+)?)\s*(ml|l|litre|liter|g|gm|gms|kg|pcs|pc|pack)\b", text)
    if not m:
        return None, None
    val = float(m.group(1))
    unit = m.group(2)
    if unit in ("l", "litre", "liter"):
        return val * 1000.0, "ml"
    if unit == "ml":
        return val, "ml"
    if unit == "kg":
        return val * 1000.0, "g"
    if unit in ("g", "gm", "gms"):
        return val, "g"
    return val, "pcs"


def extract_attributes(
    name: str,
    unit: str,
    description: str = "",
    tags: Optional[list[str]] = None,
) -> ParsedAttributes:
    hay = f"{name} {description} {' '.join(tags or [])}".lower()

    product_type = "other"
    for ptype, keywords in PRODUCT_TYPE_PATTERNS:
        if any(kw in hay for kw in keywords):
            product_type = ptype
            break

    specs: dict[str, str] = {}
    for group_name, variants in SPEC_GROUPS.items():
        for spec_label, keywords in variants:
            if any(kw in hay for kw in keywords):
                specs[group_name] = spec_label
                break

    qty_val, qty_dim = parse_quantity(unit)
    is_organic = "organic" in hay

    return ParsedAttributes(
        product_type=product_type,
        qty_value=qty_val,
        qty_dimension=qty_dim,
        specs=specs,
        is_organic=is_organic,
    )


def evaluate_quantity_compatibility(
    src: ParsedAttributes,
    cand: ParsedAttributes,
) -> tuple[float, int, Optional[str]]:
    """
    Returns (score in [0, 1], suggested_quantity_multiplier, note).
    Exact match -> 1.0, pack multiple (e.g. 2x 500ml = 1L) -> 0.82, large mismatch -> low score.
    """
    if src.qty_value is None or cand.qty_value is None or src.qty_dimension != cand.qty_dimension:
        return 0.45, 1, "Unit differs"

    if abs(src.qty_value - cand.qty_value) < 1e-6:
        return 1.0, 1, "Exact quantity match"

    ratio = src.qty_value / cand.qty_value
    if 1.8 <= ratio <= 2.2:
        return 0.82, 2, f"Order 2× packs to match {src.qty_value:g} {src.qty_dimension}"
    if 0.45 <= ratio <= 0.55:
        return 0.65, 1, f"Larger {cand.qty_value:g} {cand.qty_dimension} pack"

    rel_diff = abs(src.qty_value - cand.qty_value) / max(src.qty_value, cand.qty_value)
    score = max(0.1, round(1.0 - rel_diff, 2))
    return score, 1, f"Quantity differs ({cand.qty_value:g} vs {src.qty_value:g} {src.qty_dimension})"


def detect_spec_conflicts(src: ParsedAttributes, cand: ParsedAttributes) -> list[str]:
    conflicts: list[str] = []
    for group_name, src_spec in src.specs.items():
        cand_spec = cand.specs.get(group_name)
        if cand_spec and cand_spec != src_spec:
            conflicts.append(
                f"Variant mismatch ({src_spec.replace('_', ' ')} vs {cand_spec.replace('_', ' ')})"
            )
    return conflicts
