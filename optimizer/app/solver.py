from __future__ import annotations

from typing import Dict, List, Literal, Optional
from ortools.sat.python import cp_model
from pydantic import BaseModel, Field


class PlatformConfig(BaseModel):
    slug: str
    name: str
    delivery_fee: float
    free_delivery_threshold: float
    handling_fee: float
    min_order_value: float
    promo_threshold: float = 0.0
    promo_discount: float = 0.0
    eta_minutes: int = 15
    brand_color: str = "#10b981"


class ListingInput(BaseModel):
    price: float
    mrp: float
    in_stock: bool
    stock_qty: int = 25


class AlternativeOption(BaseModel):
    product_id: str
    slug: str
    name: str
    brand: str
    category: str
    unit: str
    image_emoji: str
    match_level: Literal["EXACT", "SIMILAR"]
    reason: str
    listings: Dict[str, ListingInput]


class CartItemInput(BaseModel):
    product_id: str
    slug: str
    name: str
    brand: str
    category: str
    unit: str
    image_emoji: str
    quantity: int = Field(ge=1)
    listings: Dict[str, ListingInput]
    alternatives: List[AlternativeOption] = Field(default_factory=list)


class FillerCandidate(BaseModel):
    product_id: str
    slug: str
    name: str
    brand: str
    category: str
    unit: str
    image_emoji: str
    is_mov_filler: bool = False
    is_popular: bool = False
    listings: Dict[str, ListingInput]


class OptimizeRequest(BaseModel):
    platforms: List[PlatformConfig]
    items: List[CartItemInput]
    filler_catalog: List[FillerCandidate] = Field(default_factory=list)
    strategy_mode: Literal["cheapest", "express", "eco"] = "cheapest"


def to_paise(amount: float) -> int:
    return int(round(amount * 100))


def from_paise(paise: int) -> float:
    return round(paise / 100.0, 2)


def _format_alternatives(
    alternatives: List[AlternativeOption],
    target_platform_slug: Optional[str] = None,
) -> dict:
    exact: List[dict] = []
    similar: List[dict] = []

    for alt in alternatives:
        available_on = []
        best_price: Optional[float] = None
        best_platform: Optional[str] = None

        for p_slug, lst in alt.listings.items():
            if not lst.in_stock:
                continue
            if target_platform_slug and p_slug != target_platform_slug:
                continue
            available_on.append(p_slug)
            if best_price is None or lst.price < best_price:
                best_price = lst.price
                best_platform = p_slug

        if not available_on:
            continue

        payload = {
            "product_id": alt.product_id,
            "slug": alt.slug,
            "name": alt.name,
            "brand": alt.brand,
            "category": alt.category,
            "unit": alt.unit,
            "image_emoji": alt.image_emoji,
            "match_level": alt.match_level,
            "reason": alt.reason,
            "best_price": best_price,
            "best_platform": best_platform,
            "available_platforms": available_on,
            "requires_approval": True,
        }
        if alt.match_level == "EXACT":
            exact.append(payload)
        else:
            similar.append(payload)

    exact.sort(key=lambda x: x["best_price"] if x["best_price"] is not None else 1e9)
    similar.sort(key=lambda x: x["best_price"] if x["best_price"] is not None else 1e9)
    return {"exact": exact, "similar": similar}


COMPLEMENTARY_CATEGORIES: Dict[str, set[str]] = {
    "Dairy & Eggs": {"Bakery & Breakfast", "Dairy & Eggs", "Snacks & Beverages"},
    "Bakery & Breakfast": {"Dairy & Eggs", "Bakery & Breakfast", "Fruits & Vegetables"},
    "Fruits & Vegetables": {"Staples & Cooking", "Fruits & Vegetables", "Dairy & Eggs"},
    "Staples & Cooking": {"Fruits & Vegetables", "Staples & Cooking", "Dairy & Eggs"},
    "Snacks & Beverages": {"Snacks & Beverages", "Bakery & Breakfast", "Dairy & Eggs"},
    "Personal & Home Care": {"Personal & Home Care", "Staples & Cooking"},
}


def _compute_usefulness(
    item: FillerCandidate,
    cart_categories: set[str],
    shortfall: float,
    price: float,
) -> tuple[float, str]:
    """Score add-on relevance (0-100) and explain why it pairs with the user's cart."""
    score = 40.0
    reasons: List[str] = []

    if item.category in cart_categories:
        score += 30.0
        reasons.append(f"Matches your {item.category} items")
    elif any(item.category in COMPLEMENTARY_CATEGORIES.get(c, set()) for c in cart_categories):
        score += 18.0
        reasons.append(f"Pairs well with your cart ({item.category})")

    if item.is_mov_filler:
        score += 20.0
        reasons.append("Everyday essential")
    elif item.is_popular:
        score += 10.0
        reasons.append("Popular staple")

    # Reward price efficiency close to the exact shortfall
    overshoot = max(0.0, price - shortfall)
    if overshoot <= 20:
        score += 10.0
        reasons.append("Minimal extra spend")

    reason_text = " • ".join(reasons) if reasons else f"Useful {item.category} staple"
    return round(min(100.0, score), 1), reason_text


def _is_reasonably_priced_addon(price: float, shortfall: float) -> bool:
    """Avoid suggesting unnecessarily expensive products just to satisfy MOV."""
    if shortfall <= 0:
        return False
    max_allowed = shortfall + max(60.0, shortfall * 1.25)
    return price <= max_allowed


def _recommend_fillers_for_platform(
    platform: PlatformConfig,
    shortfall: float,
    current_subtotal: float,
    current_total: float,
    filler_catalog: List[FillerCandidate],
    cart_product_ids: set[str],
    cart_categories: Optional[set[str]] = None,
    purpose: Literal["MOV", "FREE_DELIVERY"] = "MOV",
    limit: int = 3,
) -> List[dict]:
    categories = cart_categories or set()
    candidates: List[dict] = []

    for item in filler_catalog:
        if item.product_id in cart_product_ids:
            continue
        lst = item.listings.get(platform.slug)
        if not lst or not lst.in_stock:
            continue

        if purpose == "MOV" and not _is_reasonably_priced_addon(lst.price, shortfall):
            continue

        new_subtotal = round(current_subtotal + lst.price, 2)
        new_delivery = (
            0.0
            if new_subtotal >= platform.free_delivery_threshold
            else platform.delivery_fee
        )
        new_promo = (
            platform.promo_discount
            if platform.promo_threshold > 0 and new_subtotal >= platform.promo_threshold
            else 0.0
        )
        new_total = round(new_subtotal + platform.handling_fee + new_delivery - new_promo, 2)

        meets_goal = (
            new_subtotal >= platform.min_order_value
            if purpose == "MOV"
            else new_subtotal >= platform.free_delivery_threshold
        )

        usefulness_score, relevance_reason = _compute_usefulness(
            item=item,
            cart_categories=categories,
            shortfall=shortfall,
            price=lst.price,
        )

        # Rank by: meets requirement first, then usefulness minus price overshoot penalty
        overshoot = max(0.0, lst.price - shortfall)
        under_penalty = max(0.0, shortfall - lst.price) * 3.0
        rank_score = overshoot + under_penalty - (usefulness_score * 0.6)

        candidates.append(
            {
                "product_id": item.product_id,
                "slug": item.slug,
                "name": item.name,
                "brand": item.brand,
                "category": item.category,
                "unit": item.unit,
                "image_emoji": item.image_emoji,
                "platform_slug": platform.slug,
                "platform_name": platform.name,
                "price": lst.price,
                "mrp": lst.mrp,
                "purpose": purpose,
                "shortfall_covered": round(min(shortfall, lst.price), 2),
                "unlocks_requirement": meets_goal,
                "new_subtotal": new_subtotal,
                "new_total_cost": new_total,
                "net_extra_cost": round(new_total - current_total, 2),
                "usefulness_score": usefulness_score,
                "relevance_reason": relevance_reason,
                "requires_approval": True,
                "_score": rank_score,
                "_meets": meets_goal,
            }
        )

    candidates.sort(key=lambda c: (0 if c["_meets"] else 1, c["_score"], c["price"]))
    results = []
    for c in candidates[:limit]:
        c.pop("_score", None)
        c.pop("_meets", None)
        results.append(c)
    return results


def _evaluate_single_platform(
    platform: PlatformConfig,
    items: List[CartItemInput],
    filler_catalog: List[FillerCandidate],
    cart_product_ids: set[str],
    cart_categories: Optional[set[str]] = None,
) -> dict:
    available_lines = []
    missing_lines = []
    items_subtotal = 0.0
    mrp_total = 0.0

    for item in items:
        lst = item.listings.get(platform.slug)
        if lst and lst.in_stock:
            line_total = round(lst.price * item.quantity, 2)
            line_mrp = round(lst.mrp * item.quantity, 2)
            items_subtotal = round(items_subtotal + line_total, 2)
            mrp_total = round(mrp_total + line_mrp, 2)
            available_lines.append(
                {
                    "product_id": item.product_id,
                    "name": item.name,
                    "brand": item.brand,
                    "unit": item.unit,
                    "image_emoji": item.image_emoji,
                    "quantity": item.quantity,
                    "unit_price": lst.price,
                    "mrp": lst.mrp,
                    "line_total": line_total,
                }
            )
        else:
            alts = _format_alternatives(item.alternatives, target_platform_slug=platform.slug)
            missing_lines.append(
                {
                    "product_id": item.product_id,
                    "name": item.name,
                    "brand": item.brand,
                    "unit": item.unit,
                    "image_emoji": item.image_emoji,
                    "quantity": item.quantity,
                    "exact_alternatives": alts["exact"],
                    "similar_alternatives": alts["similar"],
                }
            )

    has_items = len(available_lines) > 0
    handling_fee = platform.handling_fee if has_items else 0.0
    delivery_fee = (
        0.0
        if (not has_items or items_subtotal >= platform.free_delivery_threshold)
        else platform.delivery_fee
    )
    promo_discount = (
        platform.promo_discount
        if (has_items and platform.promo_threshold > 0 and items_subtotal >= platform.promo_threshold)
        else 0.0
    )
    total_cost = round(items_subtotal + handling_fee + delivery_fee - promo_discount, 2)
    mov_met = (not has_items) or (items_subtotal >= platform.min_order_value)
    mov_shortfall = (
        max(0.0, round(platform.min_order_value - items_subtotal, 2)) if has_items else 0.0
    )

    mov_suggestions = []
    if has_items and not mov_met:
        mov_suggestions = _recommend_fillers_for_platform(
            platform=platform,
            shortfall=mov_shortfall,
            current_subtotal=items_subtotal,
            current_total=total_cost,
            filler_catalog=filler_catalog,
            cart_product_ids=cart_product_ids,
            cart_categories=cart_categories,
            purpose="MOV",
        )

    return {
        "platform_slug": platform.slug,
        "platform_name": platform.name,
        "brand_color": platform.brand_color,
        "eta_minutes": platform.eta_minutes,
        "is_complete": len(missing_lines) == 0 and has_items,
        "available_count": len(available_lines),
        "missing_count": len(missing_lines),
        "items_subtotal": items_subtotal,
        "mrp_total": mrp_total,
        "item_savings": round(mrp_total - items_subtotal, 2),
        "handling_fee": handling_fee,
        "delivery_fee": delivery_fee,
        "free_delivery_threshold": platform.free_delivery_threshold,
        "free_delivery_unlocked": has_items and delivery_fee == 0.0,
        "promo_discount": promo_discount,
        "min_order_value": platform.min_order_value,
        "mov_met": mov_met,
        "mov_shortfall": mov_shortfall,
        "total_cost": total_cost,
        "items": available_lines,
        "missing_items": missing_lines,
        "mov_suggestions": mov_suggestions,
    }


def _solve_cp_sat(
    platforms: List[PlatformConfig],
    solvable_items: List[CartItemInput],
    enforce_mov: bool,
    strategy_mode: Literal["cheapest", "express", "eco"] = "cheapest",
) -> Optional[dict]:
    model = cp_model.CpModel()
    num_items = len(solvable_items)
    num_platforms = len(platforms)
    total_qty = sum(item.quantity for item in solvable_items)

    # x[i, p] = integer units of item i bought on platform p
    x: dict[tuple[int, int], cp_model.IntVar] = {}
    for i, item in enumerate(solvable_items):
        row_vars = []
        for p_idx, plat in enumerate(platforms):
            lst = item.listings.get(plat.slug)
            if lst and lst.in_stock:
                var = model.NewIntVar(0, item.quantity, f"x_{i}_{p_idx}")
                x[(i, p_idx)] = var
                row_vars.append(var)
        model.Add(sum(row_vars) == item.quantity)

    y = [model.NewBoolVar(f"used_{p_idx}") for p_idx in range(num_platforms)]
    f = [model.NewBoolVar(f"free_del_{p_idx}") for p_idx in range(num_platforms)]
    d = [model.NewBoolVar(f"promo_{p_idx}") for p_idx in range(num_platforms)]

    platform_subtotals = []
    platform_costs = []

    for p_idx, plat in enumerate(platforms):
        unit_sum_terms = []
        subtotal_terms = []
        for i, item in enumerate(solvable_items):
            var = x.get((i, p_idx))
            if var is not None:
                unit_sum_terms.append(var)
                price_p = to_paise(item.listings[plat.slug].price)
                subtotal_terms.append(var * price_p)

        if not unit_sum_terms:
            model.Add(y[p_idx] == 0)
            model.Add(f[p_idx] == 0)
            model.Add(d[p_idx] == 0)
            platform_subtotals.append(0)
            platform_costs.append(0)
            continue

        units_p = sum(unit_sum_terms)
        model.Add(units_p >= y[p_idx])
        model.Add(units_p <= total_qty * y[p_idx])

        subtotal_var = model.NewIntVar(0, 10_000_000, f"sub_{p_idx}")
        model.Add(subtotal_var == sum(subtotal_terms))
        platform_subtotals.append(subtotal_var)

        # Minimum Order Value enforcement
        if enforce_mov and plat.min_order_value > 0:
            mov_p = to_paise(plat.min_order_value)
            model.Add(subtotal_var >= mov_p * y[p_idx])

        # Free delivery binary indicator: f[p] == 1 => subtotal >= threshold & y[p] == 1
        model.Add(f[p_idx] <= y[p_idx])
        free_thresh_p = to_paise(plat.free_delivery_threshold)
        model.Add(subtotal_var >= free_thresh_p * f[p_idx])

        # Promo discount binary indicator
        model.Add(d[p_idx] <= y[p_idx])
        if plat.promo_threshold > 0 and plat.promo_discount > 0:
            promo_thresh_p = to_paise(plat.promo_threshold)
            model.Add(subtotal_var >= promo_thresh_p * d[p_idx])
        else:
            model.Add(d[p_idx] == 0)

        handling_p = to_paise(plat.handling_fee)
        delivery_p = to_paise(plat.delivery_fee)
        promo_disc_p = to_paise(plat.promo_discount)

        plat_cost = (
            subtotal_var
            + handling_p * y[p_idx]
            + delivery_p * (y[p_idx] - f[p_idx])
            - promo_disc_p * d[p_idx]
        )
        platform_costs.append(plat_cost)

    # Multi-objective CP-SAT formulation:
    # - cheapest: exact minimum total cost (tie-broken by fewer platforms)
    # - express: penalize slow delivery platforms (eta_minutes * ₹5/min) to favor 10-15m quick commerce
    # - eco: strictly minimize separate rider trips first, then total cost
    total_cost_expr = sum(platform_costs)
    if strategy_mode == "eco":
        model.Minimize(sum(y) * 100_000_000 + total_cost_expr)
    elif strategy_mode == "express":
        eta_penalty_paise = sum(plat.eta_minutes * 500 * y[p_idx] for p_idx, plat in enumerate(platforms))
        model.Minimize((total_cost_expr + eta_penalty_paise) * 100 + sum(y))
    else:
        model.Minimize(total_cost_expr * 100 + sum(y))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 5.0
    status = solver.Solve(model)

    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        return None

    allocations = []
    total_paise = 0
    total_subtotal_paise = 0
    total_mrp_paise = 0
    total_fees_paise = 0
    total_promo_paise = 0

    for p_idx, plat in enumerate(platforms):
        if solver.Value(y[p_idx]) == 0:
            continue

        allocated_items = []
        sub_p = 0
        mrp_p = 0
        for i, item in enumerate(solvable_items):
            var = x.get((i, p_idx))
            if var is None:
                continue
            qty = solver.Value(var)
            if qty <= 0:
                continue
            lst = item.listings[plat.slug]
            line_p = to_paise(lst.price) * qty
            line_mrp_p = to_paise(lst.mrp) * qty
            sub_p += line_p
            mrp_p += line_mrp_p
            allocated_items.append(
                {
                    "product_id": item.product_id,
                    "slug": item.slug,
                    "name": item.name,
                    "brand": item.brand,
                    "unit": item.unit,
                    "image_emoji": item.image_emoji,
                    "quantity": qty,
                    "unit_price": lst.price,
                    "mrp": lst.mrp,
                    "line_total": from_paise(line_p),
                }
            )

        handling_p = to_paise(plat.handling_fee)
        free_del = solver.Value(f[p_idx]) == 1
        delivery_p = 0 if free_del else to_paise(plat.delivery_fee)
        has_promo = solver.Value(d[p_idx]) == 1
        promo_p = to_paise(plat.promo_discount) if has_promo else 0

        plat_total_p = sub_p + handling_p + delivery_p - promo_p
        total_paise += plat_total_p
        total_subtotal_paise += sub_p
        total_mrp_paise += mrp_p
        total_fees_paise += handling_p + delivery_p
        total_promo_paise += promo_p

        sub_float = from_paise(sub_p)
        mrp_float = from_paise(mrp_p)
        item_disc_float = round(max(0.0, mrp_float - sub_float), 2)
        promo_float = from_paise(promo_p)
        mov_met = sub_float >= plat.min_order_value
        mov_shortfall = max(0.0, round(plat.min_order_value - sub_float, 2))
        free_delivery_shortfall = max(0.0, round(plat.free_delivery_threshold - sub_float, 2))

        allocations.append(
            {
                "platform_slug": plat.slug,
                "platform_name": plat.name,
                "brand_color": plat.brand_color,
                "eta_minutes": plat.eta_minutes,
                "items": allocated_items,
                "items_subtotal": sub_float,
                "mrp_total": mrp_float,
                "item_discount": item_disc_float,
                "handling_fee": from_paise(handling_p),
                "delivery_fee": from_paise(delivery_p),
                "free_delivery_threshold": plat.free_delivery_threshold,
                "free_delivery_unlocked": free_del,
                "free_delivery_shortfall": free_delivery_shortfall,
                "promo_discount": promo_float,
                "total_discount": round(item_disc_float + promo_float, 2),
                "min_order_value": plat.min_order_value,
                "mov_met": mov_met,
                "mov_shortfall": mov_shortfall,
                "platform_total": from_paise(plat_total_p),
            }
        )

    items_sub_float = from_paise(total_subtotal_paise)
    mrp_tot_float = from_paise(total_mrp_paise)
    item_disc_tot = round(max(0.0, mrp_tot_float - items_sub_float), 2)
    promo_tot = from_paise(total_promo_paise)

    max_eta_minutes = max((a["eta_minutes"] for a in allocations), default=0)

    return {
        "solver_status": "OPTIMAL" if status == cp_model.OPTIMAL else "FEASIBLE",
        "solver_engine": "Google OR-Tools CP-SAT",
        "strategy_mode": strategy_mode,
        "mov_enforced": enforce_mov,
        "platforms_used": len(allocations),
        "max_eta_minutes": max_eta_minutes,
        "items_subtotal": items_sub_float,
        "mrp_total": mrp_tot_float,
        "item_discounts": item_disc_tot,
        "total_fees": from_paise(total_fees_paise),
        "total_promo_discounts": promo_tot,
        "total_discounts": round(item_disc_tot + promo_tot, 2),
        "total_cost": from_paise(total_paise),
        "allocations": allocations,
    }


def _build_mov_intelligence(
    platforms: List[PlatformConfig],
    solvable_items: List[CartItemInput],
    single_platforms: List[dict],
    multi_result: Optional[dict],
    status: str,
    filler_catalog: List[FillerCandidate],
    cart_product_ids: set[str],
    cart_categories: set[str],
) -> dict:
    if not solvable_items or multi_result is None:
        return {
            "mov_satisfied": False if status == "MOV_NOT_MET" else True,
            "shortfall_alerts": [],
        }

    # Determine which platforms with MOV shortfall warrant analysis
    shortfall_platforms: List[dict] = []
    if status == "MOV_NOT_MET":
        complete_short = [
            sp for sp in single_platforms if sp["is_complete"] and not sp["mov_met"]
        ]
        if complete_short:
            complete_short.sort(key=lambda sp: (sp["mov_shortfall"], sp["total_cost"]))
            shortfall_platforms = complete_short[:2]
        else:
            any_short = [sp for sp in single_platforms if sp["available_count"] > 0 and not sp["mov_met"]]
            any_short.sort(key=lambda sp: (sp["mov_shortfall"], sp["total_cost"]))
            shortfall_platforms = any_short[:1]
    elif multi_result.get("mov_enforced"):
        # Check complete single platforms blocked by MOV that had lower item prices or small shortfall
        for sp in single_platforms:
            if (
                sp["is_complete"]
                and not sp["mov_met"]
                and (
                    sp["items_subtotal"] < multi_result["items_subtotal"]
                    or sp["mov_shortfall"] <= 80
                )
            ):
                shortfall_platforms.append(sp)
        shortfall_platforms = shortfall_platforms[:2]

    if not shortfall_platforms:
        return {
            "mov_satisfied": True,
            "shortfall_alerts": [],
        }

    filler_by_id = {f.product_id: f for f in filler_catalog}
    switch_available = bool(multi_result.get("mov_enforced"))
    switch_option = (
        {
            "available": True,
            "target_platforms": [a["platform_name"] for a in multi_result["allocations"]],
            "items_subtotal": multi_result["items_subtotal"],
            "total_fees": multi_result["total_fees"],
            "total_discounts": multi_result["total_promo_discounts"],
            "final_payable": multi_result["total_cost"],
        }
        if switch_available
        else {
            "available": False,
            "target_platforms": [],
            "items_subtotal": 0.0,
            "total_fees": 0.0,
            "total_discounts": 0.0,
            "final_payable": None,
        }
    )

    alerts: List[dict] = []
    for sp in shortfall_platforms:
        plat_cfg = next((p for p in platforms if p.slug == sp["platform_slug"]), None)
        if not plat_cfg:
            continue

        before_breakdown = {
            "items_subtotal": sp["items_subtotal"],
            "handling_fee": sp["handling_fee"],
            "delivery_fee": sp["delivery_fee"],
            "promo_discount": sp["promo_discount"],
            "total_cost": sp["total_cost"],
        }

        ranked = _recommend_fillers_for_platform(
            platform=plat_cfg,
            shortfall=sp["mov_shortfall"],
            current_subtotal=sp["items_subtotal"],
            current_total=sp["total_cost"],
            filler_catalog=filler_catalog,
            cart_product_ids=cart_product_ids,
            cart_categories=cart_categories,
            purpose="MOV",
            limit=3,
        )

        enriched_suggestions: List[dict] = []
        for sug in ranked:
            if not sug["unlocks_requirement"]:
                continue
            filler_obj = filler_by_id.get(sug["product_id"])
            if not filler_obj:
                continue

            # Recalculate complete OR-Tools plan with this add-on included
            augmented_items = solvable_items + [
                CartItemInput(
                    product_id=filler_obj.product_id,
                    slug=filler_obj.slug,
                    name=filler_obj.name,
                    brand=filler_obj.brand,
                    category=filler_obj.category,
                    unit=filler_obj.unit,
                    image_emoji=filler_obj.image_emoji,
                    quantity=1,
                    listings=filler_obj.listings,
                    alternatives=[],
                )
            ]
            recalc = _solve_cp_sat(platforms, augmented_items, enforce_mov=True)
            if recalc:
                after_breakdown = {
                    "items_subtotal": recalc["items_subtotal"],
                    "total_fees": recalc["total_fees"],
                    "total_promo_discounts": recalc["total_promo_discounts"],
                    "final_payable": recalc["total_cost"],
                    "platforms_used": recalc["platforms_used"],
                    "target_platforms": [a["platform_name"] for a in recalc["allocations"]],
                }
            else:
                after_breakdown = {
                    "items_subtotal": sug["new_subtotal"],
                    "total_fees": round(
                        plat_cfg.handling_fee
                        + (
                            0.0
                            if sug["new_subtotal"] >= plat_cfg.free_delivery_threshold
                            else plat_cfg.delivery_fee
                        ),
                        2,
                    ),
                    "total_promo_discounts": (
                        plat_cfg.promo_discount
                        if plat_cfg.promo_threshold > 0
                        and sug["new_subtotal"] >= plat_cfg.promo_threshold
                        else 0.0
                    ),
                    "final_payable": sug["new_total_cost"],
                    "platforms_used": 1,
                    "target_platforms": [plat_cfg.name],
                }

            sug_copy = dict(sug)
            sug_copy["before_total"] = sp["total_cost"]
            sug_copy["after_breakdown"] = after_breakdown
            if switch_available and switch_option["final_payable"] is not None:
                sug_copy["cheaper_than_switch"] = (
                    after_breakdown["final_payable"] < switch_option["final_payable"]
                )
                sug_copy["diff_vs_switch"] = round(
                    switch_option["final_payable"] - after_breakdown["final_payable"], 2
                )
            else:
                sug_copy["cheaper_than_switch"] = True
                sug_copy["diff_vs_switch"] = 0.0
            enriched_suggestions.append(sug_copy)

        suitable_found = len(enriched_suggestions) > 0
        max_budget = round(sp["mov_shortfall"] + max(60.0, sp["mov_shortfall"] * 1.25), 0)
        no_addon_reason = (
            None
            if suitable_found
            else f"No in-stock staple within a reasonable budget (≤ ₹{max_budget:.0f}) covers the ₹{sp['mov_shortfall']:.0f} shortfall on {sp['platform_name']} without overspending."
        )

        best_addon_cmp = None
        if suitable_found:
            best_sug = min(
                enriched_suggestions,
                key=lambda s: (s["after_breakdown"]["final_payable"], -s["usefulness_score"]),
            )
            after_pay = best_sug["after_breakdown"]["final_payable"]
            if not switch_available or switch_option["final_payable"] is None:
                recommended_action = "ADD_ON"
                cheaper_than_switch = True
                savings_vs_switch = 0.0
                rec_summary = (
                    f"Approve adding {best_sug['name']} (₹{best_sug['price']:.0f}) to meet {sp['platform_name']}'s ₹{sp['min_order_value']:.0f} MOV for a valid ₹{after_pay:.0f} order."
                )
            elif after_pay < switch_option["final_payable"]:
                recommended_action = "ADD_ON"
                cheaper_than_switch = True
                savings_vs_switch = round(switch_option["final_payable"] - after_pay, 2)
                rec_summary = (
                    f"Adding {best_sug['name']} (₹{best_sug['price']:.0f}) gives a ₹{after_pay:.0f} total — ₹{savings_vs_switch:.0f} cheaper than switching to {', '.join(switch_option['target_platforms'])} (₹{switch_option['final_payable']:.0f})."
                )
            else:
                recommended_action = "SWITCH_PLATFORM"
                cheaper_than_switch = False
                savings_vs_switch = round(after_pay - switch_option["final_payable"], 2)
                rec_summary = (
                    f"Switching to {', '.join(switch_option['target_platforms'])} (₹{switch_option['final_payable']:.0f}) is ₹{savings_vs_switch:.0f} cheaper than adding {best_sug['name']} on {sp['platform_name']} (₹{after_pay:.0f})."
                )

            best_addon_cmp = {
                "product_id": best_sug["product_id"],
                "name": best_sug["name"],
                "unit": best_sug["unit"],
                "image_emoji": best_sug["image_emoji"],
                "price": best_sug["price"],
                "relevance_reason": best_sug["relevance_reason"],
                "usefulness_score": best_sug["usefulness_score"],
                "after_breakdown": best_sug["after_breakdown"],
                "cheaper_than_switch": cheaper_than_switch,
                "savings_vs_switch": savings_vs_switch,
            }
        else:
            if switch_available and switch_option["final_payable"] is not None:
                recommended_action = "SWITCH_PLATFORM"
                rec_summary = (
                    f"No reasonably priced add-on covers {sp['platform_name']}'s ₹{sp['mov_shortfall']:.0f} shortfall — switching to {', '.join(switch_option['target_platforms'])} (₹{switch_option['final_payable']:.0f}) is recommended."
                )
            else:
                recommended_action = "NO_SUITABLE_ADDON"
                rec_summary = no_addon_reason or "No suitable add-on exists."

        alerts.append(
            {
                "platform_slug": sp["platform_slug"],
                "platform_name": sp["platform_name"],
                "current_subtotal": sp["items_subtotal"],
                "min_order_value": sp["min_order_value"],
                "shortfall": sp["mov_shortfall"],
                "before_breakdown": before_breakdown,
                "suitable_addons_found": suitable_found,
                "no_suitable_addon_reason": no_addon_reason,
                "recommended_action": recommended_action,
                "recommendation_summary": rec_summary,
                "switch_option": switch_option,
                "best_addon_comparison": best_addon_cmp,
                "suggestions": enriched_suggestions,
            }
        )

    return {
        "mov_satisfied": status != "MOV_NOT_MET" and len(alerts) == 0,
        "shortfall_alerts": alerts,
    }


def optimize_cart(req: OptimizeRequest) -> dict:
    if not req.items:
        return {
            "status": "EMPTY_CART",
            "strategy_mode": req.strategy_mode,
            "has_valid_plan": False,
            "no_valid_plan_reason": "Add items to your unified cart to generate a purchasing plan.",
            "multi_platform": None,
            "pareto_modes": [],
            "single_platform_comparison": [],
            "comparison_summary": None,
            "missing_items": [],
            "mov_recommendations": [],
            "mov_intelligence": {
                "mov_satisfied": True,
                "shortfall_alerts": [],
            },
        }

    cart_product_ids = {item.product_id for item in req.items}
    cart_categories = {item.category for item in req.items}

    # 1. Partition solvable vs globally unavailable items
    solvable_items: List[CartItemInput] = []
    globally_missing: List[dict] = []

    for item in req.items:
        in_stock_any = any(lst.in_stock for lst in item.listings.values())
        if in_stock_any:
            solvable_items.append(item)
        else:
            alts = _format_alternatives(item.alternatives)
            globally_missing.append(
                {
                    "product_id": item.product_id,
                    "slug": item.slug,
                    "name": item.name,
                    "brand": item.brand,
                    "category": item.category,
                    "unit": item.unit,
                    "image_emoji": item.image_emoji,
                    "quantity": item.quantity,
                    "reason": "Currently out of stock on Blinkit, Zepto, Swiggy Instamart, and BigBasket.",
                    "exact_alternatives": alts["exact"],
                    "similar_alternatives": alts["similar"],
                }
            )

    # 2. Evaluate each platform as a single-platform cart
    single_platforms = [
        _evaluate_single_platform(
            p, req.items, req.filler_catalog, cart_product_ids, cart_categories
        )
        for p in req.platforms
    ]
    single_platforms.sort(
        key=lambda sp: (
            0 if (sp["is_complete"] and sp["mov_met"]) else (1 if sp["is_complete"] else 2),
            sp["missing_count"],
            sp["total_cost"],
        )
    )

    complete_valid_singles = [
        sp for sp in single_platforms if sp["is_complete"] and sp["mov_met"]
    ]
    complete_any_singles = [sp for sp in single_platforms if sp["is_complete"]]
    best_single = (
        complete_valid_singles[0]
        if complete_valid_singles
        else (complete_any_singles[0] if complete_any_singles else single_platforms[0])
    )

    # 3. Solve Multi-Platform Optimization via Google OR-Tools
    multi_result = None
    pareto_modes: List[dict] = []
    mov_recommendations: List[dict] = []
    status = "OPTIMIZED"

    if solvable_items:
        multi_result = _solve_cp_sat(
            req.platforms, solvable_items, enforce_mov=True, strategy_mode=req.strategy_mode
        )
        enforce_flag = True
        if multi_result is None:
            # Cart total is too small to satisfy any platform's MOV; solve relaxed & recommend fillers
            status = "MOV_NOT_MET"
            enforce_flag = False
            multi_result = _solve_cp_sat(
                req.platforms, solvable_items, enforce_mov=False, strategy_mode=req.strategy_mode
            )

        # Compute Pareto frontier summary across all 3 strategy modes
        mode_labels = {
            "cheapest": ("Cheapest Split", "Lowest total ₹ cost"),
            "express": ("Express Fastest", "Prioritizes 10–15m quick delivery"),
            "eco": ("Eco Single-Rider", "Minimizes separate delivery trips"),
        }
        for mode_key in ("cheapest", "express", "eco"):
            if mode_key == req.strategy_mode and multi_result is not None:
                mode_res = multi_result
            else:
                mode_res = _solve_cp_sat(
                    req.platforms, solvable_items, enforce_mov=enforce_flag, strategy_mode=mode_key
                )
            if mode_res:
                label, desc = mode_labels[mode_key]
                pareto_modes.append(
                    {
                        "mode": mode_key,
                        "label": label,
                        "description": desc,
                        "total_cost": mode_res["total_cost"],
                        "platforms_used": mode_res["platforms_used"],
                        "max_eta_minutes": mode_res["max_eta_minutes"],
                        "platform_names": [a["platform_name"] for a in mode_res["allocations"]],
                        "is_selected": mode_key == req.strategy_mode,
                    }
                )

        if status == "MOV_NOT_MET":
            if multi_result and multi_result["allocations"]:
                primary_alloc = multi_result["allocations"][0]
                plat_cfg = next(
                    (p for p in req.platforms if p.slug == primary_alloc["platform_slug"]),
                    None,
                )
                if plat_cfg and not primary_alloc["mov_met"]:
                    mov_recommendations.extend(
                        _recommend_fillers_for_platform(
                            platform=plat_cfg,
                            shortfall=primary_alloc["mov_shortfall"],
                            current_subtotal=primary_alloc["items_subtotal"],
                            current_total=primary_alloc["platform_total"],
                            filler_catalog=req.filler_catalog,
                            cart_product_ids=cart_product_ids,
                            cart_categories=cart_categories,
                            purpose="MOV",
                            limit=4,
                        )
                    )
        else:
            # Check if any allocated platform is close to unlocking Free Delivery (e.g. shortfall <= ₹60)
            for alloc in multi_result["allocations"]:
                if (
                    not alloc["free_delivery_unlocked"]
                    and 0 < alloc["free_delivery_shortfall"] <= 60
                ):
                    plat_cfg = next(
                        (p for p in req.platforms if p.slug == alloc["platform_slug"]),
                        None,
                    )
                    if plat_cfg:
                        suggestions = _recommend_fillers_for_platform(
                            platform=plat_cfg,
                            shortfall=alloc["free_delivery_shortfall"],
                            current_subtotal=alloc["items_subtotal"],
                            current_total=alloc["platform_total"],
                            filler_catalog=req.filler_catalog,
                            cart_product_ids=cart_product_ids,
                            cart_categories=cart_categories,
                            purpose="FREE_DELIVERY",
                            limit=2,
                        )
                        # Only surface free delivery fillers if net extra cost is smaller than item price
                        for s in suggestions:
                            if s["unlocks_requirement"] and s["net_extra_cost"] < s["price"]:
                                mov_recommendations.append(s)

            # Also surface MOV recommendations for single platforms that missed MOV
            for sp in single_platforms:
                if sp["is_complete"] and not sp["mov_met"] and sp["mov_suggestions"]:
                    for s in sp["mov_suggestions"][:1]:
                        if not any(
                            r["product_id"] == s["product_id"]
                            and r["platform_slug"] == s["platform_slug"]
                            for r in mov_recommendations
                        ):
                            mov_recommendations.append(s)
    else:
        status = "ALL_ITEMS_UNAVAILABLE"

    if globally_missing and status == "OPTIMIZED":
        status = "PARTIAL_AVAILABILITY"

    # 4. Build Single vs Multi Comparison Summary
    comparison_summary = None
    no_valid_plan_reason: Optional[str] = None

    if status == "ALL_ITEMS_UNAVAILABLE":
        no_valid_plan_reason = (
            "No valid purchasing plan exists because every item in your cart is currently out of stock across Blinkit, Zepto, Swiggy Instamart, and BigBasket. Approve an alternative replacement or remove unavailable items."
        )
    elif status == "MOV_NOT_MET":
        no_valid_plan_reason = (
            "No valid checkout plan meets any platform's Minimum Order Value (MOV) with the current cart. Approve one of the suggested staple add-ons below to unlock a valid order."
        )

    if multi_result:
        # Compare apples-to-apples over solvable items if any item was globally missing
        best_single_for_solvable = best_single
        if globally_missing and solvable_items:
            solvable_singles = [
                _evaluate_single_platform(p, solvable_items, req.filler_catalog, cart_product_ids)
                for p in req.platforms
            ]
            solvable_singles.sort(
                key=lambda sp: (
                    0 if (sp["is_complete"] and sp["mov_met"]) else (1 if sp["is_complete"] else 2),
                    sp["missing_count"],
                    sp["total_cost"],
                )
            )
            valid_s = [sp for sp in solvable_singles if sp["is_complete"] and sp["mov_met"]]
            complete_s = [sp for sp in solvable_singles if sp["is_complete"]]
            best_single_for_solvable = (
                valid_s[0]
                if valid_s
                else (complete_s[0] if complete_s else solvable_singles[0])
            )

        best_single_is_valid = bool(
            best_single_for_solvable["is_complete"] and best_single_for_solvable["mov_met"]
        )
        best_single_total = best_single_for_solvable["total_cost"]
        multi_total = multi_result["total_cost"]

        if best_single_for_solvable["is_complete"]:
            savings_vs_best_single = round(max(0.0, best_single_total - multi_total), 2)
        else:
            savings_vs_best_single = 0.0

        savings_pct = (
            round((savings_vs_best_single / best_single_total) * 100, 1)
            if best_single_is_valid and best_single_total > 0
            else 0.0
        )
        savings_vs_mrp = round(max(0.0, multi_result["mrp_total"] - multi_total), 2)

        if not multi_result["mov_enforced"]:
            headline = (
                "No valid plan currently meets platform Minimum Order Values (MOV) — see draft allocation and approved add-on suggestions below."
            )
        elif not best_single_for_solvable["is_complete"] and multi_result["platforms_used"] > 1:
            headline = (
                f"No single platform has all items in stock — splitting across {multi_result['platforms_used']} platforms fulfills 100% of available items for ₹{multi_total:.0f}."
            )
        elif not best_single_is_valid and multi_result["mov_enforced"]:
            headline = (
                f"Multi-platform optimization finds a valid ₹{multi_total:.0f} plan meeting all MOV rules (single-platform carts fail MOV or stock availability)."
            )
        elif savings_vs_best_single > 0 and multi_result["platforms_used"] > 1:
            headline = (
                f"Splitting across {multi_result['platforms_used']} platforms saves "
                f"₹{savings_vs_best_single:.0f} vs. ordering from {best_single_for_solvable['platform_name']} alone."
            )
        elif multi_result["platforms_used"] == 1:
            only_plat = multi_result["allocations"][0]["platform_name"]
            headline = (
                f"Ordering everything from {only_plat} is already the mathematical optimum "
                f"(splitting adds extra delivery/handling fees)."
            )
        else:
            headline = "Optimal allocation computed across available platforms."

        comparison_summary = {
            "best_single_platform_slug": best_single_for_solvable["platform_slug"],
            "best_single_platform_name": best_single_for_solvable["platform_name"],
            "best_single_total": best_single_total,
            "best_single_is_complete": best_single_for_solvable["is_complete"],
            "best_single_mov_met": best_single_for_solvable["mov_met"],
            "best_single_is_valid": best_single_is_valid,
            "multi_platform_total": multi_total,
            "multi_platform_is_valid": bool(multi_result["mov_enforced"]),
            "platforms_used": multi_result["platforms_used"],
            "savings_vs_best_single": savings_vs_best_single,
            "savings_vs_best_single_percent": savings_pct,
            "savings_vs_mrp": savings_vs_mrp,
            "recommendation_headline": headline,
        }

    mov_intelligence = _build_mov_intelligence(
        platforms=req.platforms,
        solvable_items=solvable_items,
        single_platforms=single_platforms,
        multi_result=multi_result,
        status=status,
        filler_catalog=req.filler_catalog,
        cart_product_ids=cart_product_ids,
        cart_categories=cart_categories,
    )

    return {
        "status": status,
        "strategy_mode": req.strategy_mode,
        "has_valid_plan": bool(multi_result and multi_result["mov_enforced"]),
        "no_valid_plan_reason": no_valid_plan_reason,
        "multi_platform": multi_result,
        "pareto_modes": pareto_modes,
        "single_platform_comparison": single_platforms,
        "comparison_summary": comparison_summary,
        "missing_items": globally_missing,
        "mov_recommendations": mov_recommendations,
        "mov_intelligence": mov_intelligence,
    }
