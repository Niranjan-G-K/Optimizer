import pytest
from app.solver import (
    AlternativeOption,
    CartItemInput,
    FillerCandidate,
    ListingInput,
    OptimizeRequest,
    PlatformConfig,
    optimize_cart,
)


def make_platforms():
    return [
        PlatformConfig(
            slug="blinkit",
            name="Blinkit",
            delivery_fee=25,
            free_delivery_threshold=199,
            handling_fee=4,
            min_order_value=99,
            eta_minutes=10,
        ),
        PlatformConfig(
            slug="zepto",
            name="Zepto",
            delivery_fee=29,
            free_delivery_threshold=199,
            handling_fee=5,
            min_order_value=149,
            eta_minutes=12,
        ),
        PlatformConfig(
            slug="bigbasket",
            name="BigBasket",
            delivery_fee=35,
            free_delivery_threshold=399,
            handling_fee=0,
            min_order_value=199,
            eta_minutes=25,
        ),
    ]


def test_multi_platform_beats_single_platform_when_savings_exceed_fees():
    # Item A much cheaper on BigBasket (200 vs 270), Item B much cheaper on Zepto (200 vs 270)
    # Splitting reaches free delivery on Zepto (>=199) and low fee on BB, beating single platform!
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="atta",
                name="Atta 5kg",
                brand="Aashirvaad",
                category="Staples",
                unit="5 kg",
                image_emoji="🌾",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=270, mrp=280, in_stock=True),
                    "zepto": ListingInput(price=280, mrp=280, in_stock=True),
                    "bigbasket": ListingInput(price=200, mrp=280, in_stock=True),
                },
            ),
            CartItemInput(
                product_id="p2",
                slug="coffee",
                name="Coffee 90g",
                brand="Nescafe",
                category="Beverages",
                unit="90 g",
                image_emoji="☕",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=270, mrp=300, in_stock=True),
                    "zepto": ListingInput(price=200, mrp=300, in_stock=True),
                    "bigbasket": ListingInput(price=280, mrp=300, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "OPTIMIZED"
    assert res["multi_platform"]["platforms_used"] == 2
    # Zepto: 200 + 5 handling + 0 free del = 205; BB: 200 + 0 handling + 35 del = 235 => total 440
    # Best single: Blinkit = 270 + 270 + 4 = 544; BB = 200 + 280 + 0 = 480; Zepto = 280 + 200 + 5 = 485
    assert res["multi_platform"]["total_cost"] == 440.0
    assert res["comparison_summary"]["best_single_total"] == 480.0
    assert res["comparison_summary"]["savings_vs_best_single"] == 40.0


def test_single_platform_chosen_when_splitting_costs_more_in_fees():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="milk",
                name="Milk",
                brand="Amul",
                category="Dairy",
                unit="500 ml",
                image_emoji="🥛",
                quantity=4,
                listings={
                    "blinkit": ListingInput(price=27, mrp=28, in_stock=True),
                    "zepto": ListingInput(price=28, mrp=28, in_stock=True),
                    "bigbasket": ListingInput(price=26, mrp=28, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["multi_platform"]["platforms_used"] == 1
    # Blinkit: 4*27=108 (>=99 MOV) + 4 handling + 25 del = 137
    # BB: 4*26=104 (<199 MOV, infeasible)
    # Zepto: 4*28=112 (<149 MOV, infeasible)
    assert res["multi_platform"]["allocations"][0]["platform_slug"] == "blinkit"
    assert res["multi_platform"]["total_cost"] == 137.0


def test_mov_not_met_triggers_filler_recommendations():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="milk",
                name="Milk",
                brand="Amul",
                category="Dairy",
                unit="500 ml",
                image_emoji="🥛",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=27, mrp=28, in_stock=True),
                    "zepto": ListingInput(price=28, mrp=28, in_stock=True),
                    "bigbasket": ListingInput(price=26, mrp=28, in_stock=True),
                },
            ),
        ],
        filler_catalog=[
            FillerCandidate(
                product_id="f1",
                slug="butter",
                name="Amul Butter",
                brand="Amul",
                category="Dairy",
                unit="100 g",
                image_emoji="🧈",
                is_mov_filler=True,
                listings={
                    "blinkit": ListingInput(price=75, mrp=80, in_stock=True),
                    "zepto": ListingInput(price=75, mrp=80, in_stock=True),
                    "bigbasket": ListingInput(price=75, mrp=80, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "MOV_NOT_MET"
    assert len(res["mov_recommendations"]) == 1
    rec = res["mov_recommendations"][0]
    assert rec["requires_approval"] is True
    assert rec["unlocks_requirement"] is True


def test_missing_product_two_level_alternatives():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="missing1",
                slug="honey",
                name="Dabur Honey",
                brand="Dabur",
                category="Breakfast",
                unit="250 g",
                image_emoji="🍯",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=165, mrp=190, in_stock=False),
                    "zepto": ListingInput(price=160, mrp=190, in_stock=False),
                    "bigbasket": ListingInput(price=155, mrp=190, in_stock=False),
                },
                alternatives=[
                    AlternativeOption(
                        product_id="alt_exact",
                        slug="saffola-honey",
                        name="Saffola Honey",
                        brand="Saffola",
                        category="Breakfast",
                        unit="250 g",
                        image_emoji="🍯",
                        match_level="EXACT",
                        reason="Exact 250g honey substitute",
                        listings={
                            "blinkit": ListingInput(price=149, mrp=185, in_stock=True),
                        },
                    ),
                    AlternativeOption(
                        product_id="alt_sim",
                        slug="oats",
                        name="Quaker Oats",
                        brand="Quaker",
                        category="Breakfast",
                        unit="1 kg",
                        image_emoji="🌾",
                        match_level="SIMILAR",
                        reason="Similar healthy breakfast",
                        listings={
                            "zepto": ListingInput(price=185, mrp=225, in_stock=True),
                        },
                    ),
                ],
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "ALL_ITEMS_UNAVAILABLE"
    assert res["has_valid_plan"] is False
    assert res["no_valid_plan_reason"] is not None
    assert len(res["missing_items"]) == 1
    m = res["missing_items"][0]
    assert len(m["exact_alternatives"]) == 1
    assert m["exact_alternatives"][0]["product_id"] == "alt_exact"
    assert len(m["similar_alternatives"]) == 1
    assert m["similar_alternatives"][0]["product_id"] == "alt_sim"


def test_empty_cart_returns_no_valid_plan():
    res = optimize_cart(OptimizeRequest(platforms=make_platforms(), items=[]))
    assert res["status"] == "EMPTY_CART"
    assert res["has_valid_plan"] is False
    assert res["multi_platform"] is None


def test_split_required_when_no_single_platform_has_all_items():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="only-blinkit",
                name="Blinkit Exclusive Pack",
                brand="BrandA",
                category="Staples",
                unit="1 kg",
                image_emoji="🌾",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=120, mrp=140, in_stock=True),
                    "zepto": ListingInput(price=120, mrp=140, in_stock=False),
                    "bigbasket": ListingInput(price=120, mrp=140, in_stock=False),
                },
            ),
            CartItemInput(
                product_id="p2",
                slug="only-zepto",
                name="Zepto Exclusive Coffee",
                brand="BrandB",
                category="Beverages",
                unit="200 g",
                image_emoji="☕",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=180, mrp=200, in_stock=False),
                    "zepto": ListingInput(price=180, mrp=200, in_stock=True),
                    "bigbasket": ListingInput(price=180, mrp=200, in_stock=False),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "OPTIMIZED"
    assert res["has_valid_plan"] is True
    assert res["multi_platform"]["platforms_used"] == 2
    assert res["comparison_summary"]["best_single_is_complete"] is False
    assert res["comparison_summary"]["best_single_is_valid"] is False
    assert "No single platform" in res["comparison_summary"]["recommendation_headline"]


def test_promo_discount_and_item_discounts_applied():
    platforms = [
        PlatformConfig(
            slug="bigbasket",
            name="BigBasket",
            delivery_fee=35,
            free_delivery_threshold=399,
            handling_fee=0,
            min_order_value=199,
            promo_threshold=500,
            promo_discount=50,
            eta_minutes=25,
        ),
    ]
    req = OptimizeRequest(
        platforms=platforms,
        items=[
            CartItemInput(
                product_id="p1",
                slug="oil",
                name="Sunflower Oil",
                brand="Fortune",
                category="Staples",
                unit="5 L",
                image_emoji="🫗",
                quantity=1,
                listings={
                    "bigbasket": ListingInput(price=520, mrp=600, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    multi = res["multi_platform"]
    assert res["has_valid_plan"] is True
    assert multi["items_subtotal"] == 520.0
    assert multi["item_discounts"] == 80.0
    assert multi["total_promo_discounts"] == 50.0
    assert multi["total_discounts"] == 130.0
    # 520 + 0 handling + 0 free delivery (>=399) - 50 promo = 470
    assert multi["total_cost"] == 470.0


def test_mov_already_satisfied_produces_no_shortfall_alerts():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="atta",
                name="Atta 5kg",
                brand="Aashirvaad",
                category="Staples & Cooking",
                unit="5 kg",
                image_emoji="🌾",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=249, mrp=280, in_stock=True),
                    "zepto": ListingInput(price=255, mrp=280, in_stock=True),
                    "bigbasket": ListingInput(price=229, mrp=280, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "OPTIMIZED"
    assert res["mov_intelligence"]["mov_satisfied"] is True
    assert res["mov_intelligence"]["shortfall_alerts"] == []


def test_mov_shortfall_detects_exact_shortfall_and_ranks_by_category_relevance():
    req = OptimizeRequest(
        platforms=make_platforms(),
        items=[
            CartItemInput(
                product_id="p1",
                slug="milk",
                name="Amul Milk",
                brand="Amul",
                category="Dairy & Eggs",
                unit="500 ml",
                image_emoji="🥛",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=30, mrp=32, in_stock=True),
                    "zepto": ListingInput(price=32, mrp=32, in_stock=True),
                    "bigbasket": ListingInput(price=29, mrp=32, in_stock=True),
                },
            ),
        ],
        filler_catalog=[
            FillerCandidate(
                product_id="f_soap",
                slug="soap",
                name="Soap Bar",
                brand="Dettol",
                category="Personal & Home Care",
                unit="100 g",
                image_emoji="🧼",
                is_mov_filler=True,
                listings={
                    "blinkit": ListingInput(price=75, mrp=80, in_stock=True),
                },
            ),
            FillerCandidate(
                product_id="f_butter",
                slug="butter",
                name="Amul Butter",
                brand="Amul",
                category="Dairy & Eggs",
                unit="100 g",
                image_emoji="🧈",
                is_mov_filler=True,
                listings={
                    "blinkit": ListingInput(price=75, mrp=80, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "MOV_NOT_MET"
    mi = res["mov_intelligence"]
    assert mi["mov_satisfied"] is False
    alert = mi["shortfall_alerts"][0]
    assert alert["platform_slug"] == "blinkit"
    assert alert["shortfall"] == 69.0  # 99 - 30
    assert alert["suitable_addons_found"] is True
    # Dairy & Eggs butter ranks ahead of Personal & Home Care soap at equal price
    assert alert["suggestions"][0]["product_id"] == "f_butter"
    assert alert["suggestions"][0]["requires_approval"] is True


def test_mov_addon_makes_total_cheaper_than_switching_platforms():
    # Platform A (Zepto) has item for ₹120 (MOV ₹149, free delivery above ₹149, handling ₹0)
    # Platform B (Blinkit) has same item for ₹190 (MOV ₹99, delivery ₹25, handling ₹4 -> ₹219)
    # Adding a ₹35 bread on Zepto makes total ₹155, cheaper than switching to Blinkit (₹219)!
    platforms = [
        PlatformConfig(
            slug="blinkit",
            name="Blinkit",
            delivery_fee=25,
            free_delivery_threshold=299,
            handling_fee=4,
            min_order_value=99,
            eta_minutes=10,
        ),
        PlatformConfig(
            slug="zepto",
            name="Zepto",
            delivery_fee=29,
            free_delivery_threshold=149,
            handling_fee=0,
            min_order_value=149,
            eta_minutes=12,
        ),
    ]
    req = OptimizeRequest(
        platforms=platforms,
        items=[
            CartItemInput(
                product_id="p1",
                slug="coffee",
                name="Coffee Jar",
                brand="Nescafe",
                category="Snacks & Beverages",
                unit="90 g",
                image_emoji="☕",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=190, mrp=220, in_stock=True),
                    "zepto": ListingInput(price=120, mrp=220, in_stock=True),
                },
            ),
        ],
        filler_catalog=[
            FillerCandidate(
                product_id="f_bread",
                slug="bread",
                name="White Bread",
                brand="Harvest Gold",
                category="Bakery & Breakfast",
                unit="400 g",
                image_emoji="🍞",
                is_mov_filler=True,
                listings={
                    "blinkit": ListingInput(price=45, mrp=45, in_stock=True),
                    "zepto": ListingInput(price=35, mrp=45, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    alerts = res["mov_intelligence"]["shortfall_alerts"]
    zepto_alert = next(a for a in alerts if a["platform_slug"] == "zepto")
    assert zepto_alert["recommended_action"] == "ADD_ON"
    assert zepto_alert["best_addon_comparison"]["cheaper_than_switch"] is True
    assert zepto_alert["best_addon_comparison"]["after_breakdown"]["final_payable"] == 155.0
    assert zepto_alert["switch_option"]["final_payable"] == 219.0
    assert zepto_alert["best_addon_comparison"]["savings_vs_switch"] == 64.0


def test_mov_switching_platforms_is_cheaper_than_addon():
    # Platform A (BigBasket) has item for ₹120 (MOV ₹199, delivery ₹35 -> add-on ₹85 => ₹240 total)
    # Platform B (Blinkit) has same item for ₹126 (MOV ₹99, delivery ₹15 -> ₹141 total)
    # Switching to Blinkit (₹141) is cheaper than adding an item on BigBasket (₹240)!
    platforms = [
        PlatformConfig(
            slug="blinkit",
            name="Blinkit",
            delivery_fee=15,
            free_delivery_threshold=299,
            handling_fee=0,
            min_order_value=99,
            eta_minutes=10,
        ),
        PlatformConfig(
            slug="bigbasket",
            name="BigBasket",
            delivery_fee=35,
            free_delivery_threshold=399,
            handling_fee=0,
            min_order_value=199,
            eta_minutes=25,
        ),
    ]
    req = OptimizeRequest(
        platforms=platforms,
        items=[
            CartItemInput(
                product_id="p1",
                slug="rice",
                name="Basmati Rice",
                brand="Daawat",
                category="Staples & Cooking",
                unit="1 kg",
                image_emoji="🍚",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=126, mrp=140, in_stock=True),
                    "bigbasket": ListingInput(price=120, mrp=140, in_stock=True),
                },
            ),
        ],
        filler_catalog=[
            FillerCandidate(
                product_id="f_dal",
                slug="toor-dal",
                name="Toor Dal",
                brand="Tata",
                category="Staples & Cooking",
                unit="1 kg",
                image_emoji="🫘",
                is_mov_filler=True,
                listings={
                    "blinkit": ListingInput(price=95, mrp=110, in_stock=True),
                    "bigbasket": ListingInput(price=85, mrp=110, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    alerts = res["mov_intelligence"]["shortfall_alerts"]
    bb_alert = next(a for a in alerts if a["platform_slug"] == "bigbasket")
    assert bb_alert["recommended_action"] == "SWITCH_PLATFORM"
    assert bb_alert["best_addon_comparison"]["cheaper_than_switch"] is False
    assert bb_alert["switch_option"]["final_payable"] == 141.0


def test_mov_no_suitable_addon_exists_filters_expensive_items():
    # Cart subtotal is ₹40 on Blinkit (MOV ₹99 => shortfall ₹59).
    # Only available filler in catalog is ₹450 (too expensive to suggest for a ₹59 gap).
    req = OptimizeRequest(
        platforms=[make_platforms()[0]],
        items=[
            CartItemInput(
                product_id="p1",
                slug="chips",
                name="Potato Chips",
                brand="Lays",
                category="Snacks & Beverages",
                unit="50 g",
                image_emoji="🥔",
                quantity=2,
                listings={
                    "blinkit": ListingInput(price=20, mrp=20, in_stock=True),
                },
            ),
        ],
        filler_catalog=[
            FillerCandidate(
                product_id="f_expensive",
                slug="luxury-olive-oil",
                name="Imported Olive Oil",
                brand="Figaro",
                category="Staples & Cooking",
                unit="1 L",
                image_emoji="🫒",
                is_mov_filler=False,
                listings={
                    "blinkit": ListingInput(price=450, mrp=500, in_stock=True),
                },
            ),
        ],
    )
    res = optimize_cart(req)
    assert res["status"] == "MOV_NOT_MET"
    alert = res["mov_intelligence"]["shortfall_alerts"][0]
    assert alert["suitable_addons_found"] is False
    assert alert["suggestions"] == []
    assert alert["recommended_action"] == "NO_SUITABLE_ADDON"
    assert alert["no_suitable_addon_reason"] is not None


def test_multi_objective_pareto_modes_cheapest_express_eco():
    # BigBasket is cheaper (₹200, 25m) while Blinkit & Zepto are faster (10-12m, ₹235/₹230)
    req_cheapest = OptimizeRequest(
        platforms=make_platforms(),
        strategy_mode="cheapest",
        items=[
            CartItemInput(
                product_id="p1",
                slug="atta",
                name="Atta 5kg",
                brand="Aashirvaad",
                category="Staples",
                unit="5 kg",
                image_emoji="🌾",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=270, mrp=280, in_stock=True),
                    "zepto": ListingInput(price=280, mrp=280, in_stock=True),
                    "bigbasket": ListingInput(price=200, mrp=280, in_stock=True),
                },
            ),
            CartItemInput(
                product_id="p2",
                slug="coffee",
                name="Coffee 90g",
                brand="Nescafe",
                category="Beverages",
                unit="90 g",
                image_emoji="☕",
                quantity=1,
                listings={
                    "blinkit": ListingInput(price=235, mrp=300, in_stock=True),
                    "zepto": ListingInput(price=200, mrp=300, in_stock=True),
                    "bigbasket": ListingInput(price=280, mrp=300, in_stock=True),
                },
            ),
        ],
    )
    res_cheap = optimize_cart(req_cheapest)
    assert res_cheap["strategy_mode"] == "cheapest"
    assert res_cheap["multi_platform"]["total_cost"] == 440.0
    assert res_cheap["multi_platform"]["platforms_used"] == 2
    assert len(res_cheap["pareto_modes"]) == 3

    # Express mode prefers fast 10-12 min stores over 25 min BigBasket
    req_express = req_cheapest.model_copy(update={"strategy_mode": "express"})
    res_exp = optimize_cart(req_express)
    assert res_exp["multi_platform"]["max_eta_minutes"] <= 12

    # Eco mode strictly minimizes number of separate orders (1 rider trip)
    req_eco = req_cheapest.model_copy(update={"strategy_mode": "eco"})
    res_eco = optimize_cart(req_eco)
    assert res_eco["multi_platform"]["platforms_used"] == 1
    assert res_eco["multi_platform"]["total_cost"] == 480.0



