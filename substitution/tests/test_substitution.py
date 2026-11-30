import os
import pytest

# Use fast deterministic TF-IDF embedding backend during unit tests when offline,
# while still testing the full semantic + attribute scoring pipeline.
os.environ.setdefault("SMARTCART_EMBEDDING_BACKEND", "tfidf")

from app.engine import ListingInput, ProductRecord, SubstitutionRequest, generate_substitutions


def make_catalog():
    return [
        ProductRecord(
            product_id="taaza-500",
            slug="amul-taaza-toned-milk-500ml",
            name="Amul Taaza Toned Milk",
            brand="Amul",
            category="Dairy & Eggs",
            unit="500 ml",
            description="Fresh homogenized toned milk pouch.",
            image_emoji="🥛",
            tags=["milk", "toned", "dairy"],
            listings={
                "blinkit": ListingInput(price=27, mrp=28, in_stock=True),
                "zepto": ListingInput(price=28, mrp=28, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="md-fc-500",
            slug="mother-dairy-full-cream-milk-500ml",
            name="Mother Dairy Full Cream Milk",
            brand="Mother Dairy",
            category="Dairy & Eggs",
            unit="500 ml",
            description="Rich and creamy full cream milk.",
            image_emoji="🥛",
            tags=["milk", "full cream", "dairy"],
            listings={
                "blinkit": ListingInput(price=33, mrp=34, in_stock=True),
                "zepto": ListingInput(price=34, mrp=34, in_stock=False, stock_qty=0),
                "bigbasket": ListingInput(price=32, mrp=34, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="amul-gold-500",
            slug="amul-gold-full-cream-500ml",
            name="Amul Gold Full Cream Milk",
            brand="Amul",
            category="Dairy & Eggs",
            unit="500 ml",
            description="Rich full cream milk pouch.",
            image_emoji="🥛",
            tags=["milk", "full cream", "dairy"],
            listings={
                "blinkit": ListingInput(price=34, mrp=35, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="amul-fc-1l",
            slug="amul-gold-full-cream-1l",
            name="Amul Gold Full Cream Milk (1L)",
            brand="Amul",
            category="Dairy & Eggs",
            unit="1 L",
            description="Full cream UHT milk 1L.",
            image_emoji="🧃",
            tags=["milk", "full cream", "tetra"],
            listings={
                "blinkit": ListingInput(price=72, mrp=75, in_stock=False, stock_qty=0),
                "zepto": ListingInput(price=73, mrp=75, in_stock=False, stock_qty=0),
            },
        ),
        ProductRecord(
            product_id="saffola-honey-250",
            slug="saffola-honey-250g",
            name="Saffola Pure Forest Honey",
            brand="Saffola",
            category="Bakery & Breakfast",
            unit="250 g",
            description="100% pure natural honey.",
            image_emoji="🍯",
            tags=["honey", "breakfast"],
            listings={
                "blinkit": ListingInput(price=149, mrp=185, in_stock=True),
                "bigbasket": ListingInput(price=142, mrp=185, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="saffola-honey-1kg",
            slug="saffola-honey-1kg",
            name="Saffola Pure Forest Honey Family Pack",
            brand="Saffola",
            category="Bakery & Breakfast",
            unit="1 kg",
            description="100% pure natural honey 1kg jar.",
            image_emoji="🍯",
            tags=["honey", "breakfast"],
            listings={
                "blinkit": ListingInput(price=499, mrp=599, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="eggs-6",
            slug="brown-eggs-6pcs",
            name="Farm Fresh Brown Eggs",
            brand="Eggoz",
            category="Dairy & Eggs",
            unit="6 pcs",
            description="Protein-rich brown eggs.",
            image_emoji="🥚",
            tags=["eggs", "protein"],
            listings={
                "zepto": ListingInput(price=69, mrp=85, in_stock=True),
            },
        ),
        ProductRecord(
            product_id="atta-5kg",
            slug="aashirvaad-atta-5kg",
            name="Aashirvaad Shudh Chakki Atta",
            brand="Aashirvaad",
            category="Staples & Cooking",
            unit="5 kg",
            description="Whole wheat flour.",
            image_emoji="🌾",
            tags=["atta", "flour"],
            listings={
                "bigbasket": ListingInput(price=229, mrp=280, in_stock=True),
            },
        ),
    ]


def test_exact_product_on_another_platform_is_prioritized_first():
    catalog = make_catalog()
    md_milk = next(p for p in catalog if p.product_id == "md-fc-500")
    res = generate_substitutions(
        SubstitutionRequest(unavailable_items=[md_milk], catalog=catalog)
    )
    alts = res["substitutions"][0]["alternatives"]
    assert alts[0]["tier"] == "CROSS_PLATFORM_EXACT"
    assert alts[0]["product_id"] == "md-fc-500"
    assert alts[0]["match_score"] == 100.0
    assert alts[0]["best_platform"] == "bigbasket"


def test_toned_milk_not_treated_as_exact_equivalent_for_full_cream_milk():
    catalog = make_catalog()
    amul_fc_1l = next(p for p in catalog if p.product_id == "amul-fc-1l")
    res = generate_substitutions(
        SubstitutionRequest(unavailable_items=[amul_fc_1l], catalog=catalog)
    )
    alts = res["substitutions"][0]["alternatives"]
    # Amul Gold Full Cream 500ml (2x = 1L) should rank as SAME_BRAND_EQUIVALENT ahead of Toned Milk
    amul_gold_500 = next(a for a in alts if a["product_id"] == "amul-gold-500")
    taaza_toned = next(a for a in alts if a["product_id"] == "taaza-500")

    assert amul_gold_500["tier"] == "SAME_BRAND_EQUIVALENT"
    assert amul_gold_500["suggested_quantity"] == 2
    assert taaza_toned["tier"] == "CATEGORY_SIMILAR"
    assert taaza_toned["spec_warning"] is not None
    assert "full cream" in taaza_toned["spec_warning"].lower()
    assert amul_gold_500["match_score"] > taaza_toned["match_score"]


def test_quantity_mismatch_ranks_matching_pack_above_oversized_pack():
    catalog = make_catalog()
    dabur_honey_250 = ProductRecord(
        product_id="dabur-honey-250",
        slug="dabur-honey-250g",
        name="Dabur 100% Pure Organic Honey",
        brand="Dabur",
        category="Bakery & Breakfast",
        unit="250 g",
        description="Pure organic honey 250g bottle.",
        image_emoji="🍯",
        tags=["honey", "organic"],
        listings={
            "blinkit": ListingInput(price=165, mrp=190, in_stock=False, stock_qty=0),
        },
    )
    res = generate_substitutions(
        SubstitutionRequest(unavailable_items=[dabur_honey_250], catalog=catalog)
    )
    alts = res["substitutions"][0]["alternatives"]
    saffola_250 = next(a for a in alts if a["product_id"] == "saffola-honey-250")
    saffola_1kg = next(a for a in alts if a["product_id"] == "saffola-honey-1kg")

    assert saffola_250["tier"] == "CROSS_BRAND_EQUIVALENT"
    assert saffola_1kg["tier"] == "CATEGORY_SIMILAR"
    assert saffola_250["match_score"] > saffola_1kg["match_score"]
    assert saffola_250["price_difference"] < 0  # 142 - 165 = -23


def test_different_product_types_never_promoted_to_equivalent_and_unrelated_excluded():
    catalog = make_catalog()
    amul_fc_1l = next(p for p in catalog if p.product_id == "amul-fc-1l")
    res = generate_substitutions(
        SubstitutionRequest(unavailable_items=[amul_fc_1l], catalog=catalog)
    )
    alts = res["substitutions"][0]["alternatives"]
    eggs = next(a for a in alts if a["product_id"] == "eggs-6")
    assert eggs["tier"] == "CATEGORY_SIMILAR"
    # Atta (Staples & Cooking) is a different product type & category, so excluded
    assert all(a["product_id"] != "atta-5kg" for a in alts)


def test_unavailable_alternatives_handled_gracefully():
    empty_stock_catalog = [
        ProductRecord(
            product_id="oos-alt",
            slug="oos-alt",
            name="Other Honey",
            brand="BrandX",
            category="Bakery & Breakfast",
            unit="250 g",
            listings={"blinkit": ListingInput(price=150, mrp=170, in_stock=False)},
        )
    ]
    missing = ProductRecord(
        product_id="dabur-honey-250",
        slug="dabur-honey-250g",
        name="Dabur Honey",
        brand="Dabur",
        category="Bakery & Breakfast",
        unit="250 g",
        listings={"blinkit": ListingInput(price=165, mrp=190, in_stock=False)},
    )
    res = generate_substitutions(
        SubstitutionRequest(unavailable_items=[missing], catalog=empty_stock_catalog)
    )
    item_res = res["substitutions"][0]
    assert item_res["has_alternatives"] is False
    assert item_res["alternatives"] == []
    assert item_res["no_alternatives_reason"] is not None
