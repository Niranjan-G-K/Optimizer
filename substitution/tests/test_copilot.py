import os

os.environ.setdefault("SMARTCART_EMBEDDING_BACKEND", "tfidf")

from app.copilot import CopilotRequest, build_copilot_plan
from app.engine import ListingInput, ProductRecord


def sample_catalog():
    return [
        ProductRecord(
            product_id="paneer-200",
            slug="amul-malai-paneer-200g",
            name="Amul Fresh Malai Paneer",
            brand="Amul",
            category="Dairy & Eggs",
            unit="200 g",
            description="Soft cottage cheese cubes.",
            image_emoji="🧀",
            tags=["paneer", "protein"],
            listings={"bigbasket": ListingInput(price=86, mrp=95, in_stock=True)},
        ),
        ProductRecord(
            product_id="butter-100",
            slug="amul-salted-butter-100g",
            name="Amul Pasteurised Salted Butter",
            brand="Amul",
            category="Dairy & Eggs",
            unit="100 g",
            description="Classic creamy salted butter.",
            image_emoji="🧈",
            tags=["butter", "dairy"],
            listings={"zepto": ListingInput(price=55, mrp=60, in_stock=True)},
        ),
        ProductRecord(
            product_id="tomato-500",
            slug="fresh-hybrid-tomatoes-500g",
            name="Fresh Hybrid Tomatoes",
            brand="Fresh Farms",
            category="Fruits & Vegetables",
            unit="500 g",
            description="Fresh red tomatoes.",
            image_emoji="🍅",
            tags=["tomato", "vegetable"],
            listings={"bigbasket": ListingInput(price=21, mrp=35, in_stock=True)},
        ),
        ProductRecord(
            product_id="onion-1kg",
            slug="red-onions-1kg",
            name="Fresh Red Onions",
            brand="Fresh Farms",
            category="Fruits & Vegetables",
            unit="1 kg",
            description="Crisp red onions.",
            image_emoji="🧅",
            tags=["onion", "vegetable"],
            listings={"bigbasket": ListingInput(price=42, mrp=62, in_stock=True)},
        ),
        ProductRecord(
            product_id="milk-500",
            slug="amul-taaza-toned-milk-500ml",
            name="Amul Taaza Toned Milk",
            brand="Amul",
            category="Dairy & Eggs",
            unit="500 ml",
            description="Fresh toned milk.",
            image_emoji="🥛",
            tags=["milk", "dairy"],
            listings={"bigbasket": ListingInput(price=26, mrp=28, in_stock=True)},
        ),
        ProductRecord(
            product_id="coffee-90",
            slug="nescafe-classic-coffee-90g",
            name="Nescafe Classic Instant Coffee",
            brand="Nestle",
            category="Snacks & Beverages",
            unit="90 g",
            description="Pure instant coffee.",
            image_emoji="☕",
            tags=["coffee", "beverage"],
            listings={"zepto": ListingInput(price=269, mrp=345, in_stock=True)},
        ),
        ProductRecord(
            product_id="bread-400",
            slug="harvest-gold-white-bread-400g",
            name="Harvest Gold Sandwich White Bread",
            brand="Harvest Gold",
            category="Bakery & Breakfast",
            unit="400 g",
            description="Soft white bread.",
            image_emoji="🍞",
            tags=["bread", "bakery"],
            listings={"zepto": ListingInput(price=42, mrp=45, in_stock=True)},
        ),
        ProductRecord(
            product_id="sugar-1kg",
            slug="madhur-pure-sugar-1kg",
            name="Madhur Pure & Hygienic Sugar",
            brand="Madhur",
            category="Staples & Cooking",
            unit="1 kg",
            description="Refined white sugar for tea and coffee.",
            image_emoji="🍚",
            tags=["sugar", "coffee", "tea"],
            listings={"bigbasket": ListingInput(price=49, mrp=60, in_stock=True)},
        ),
        ProductRecord(
            product_id="toor-dal-1kg",
            slug="tata-sampann-toor-dal-1kg",
            name="Tata Sampann Unpolished Toor Dal",
            brand="Tata",
            category="Staples & Cooking",
            unit="1 kg",
            description="Unpolished toor dal.",
            image_emoji="🫘",
            tags=["dal", "pulses", "staple"],
            listings={"bigbasket": ListingInput(price=164, mrp=205, in_stock=True)},
        ),
        ProductRecord(
            product_id="garam-masala-100g",
            slug="everest-garam-masala-100g",
            name="Everest Garam Masala Powder",
            brand="Everest",
            category="Staples & Cooking",
            unit="100 g",
            description="Spice blend for dal and curry.",
            image_emoji="🌶️",
            tags=["masala", "spices", "dal"],
            listings={"bigbasket": ListingInput(price=79, mrp=95, in_stock=True)},
        ),
        ProductRecord(
            product_id="turmeric-100g",
            slug="everest-turmeric-powder-100g",
            name="Everest Turmeric Powder (Haldi)",
            brand="Everest",
            category="Staples & Cooking",
            unit="100 g",
            description="Pure turmeric powder for dal.",
            image_emoji="🟡",
            tags=["turmeric", "haldi", "masala", "dal"],
            listings={"bigbasket": ListingInput(price=35, mrp=42, in_stock=True)},
        ),
    ]


def test_copilot_meal_prompt_matches_ingredients():
    res = build_copilot_plan(
        CopilotRequest(
            prompt="Ingredients for paneer butter masala for 4 people",
            catalog=sample_catalog(),
        )
    )
    assert res["detected_scenario"] == "Paneer Butter Masala Meal"
    ids = {i["product_id"] for i in res["recommended_items"]}
    assert {"paneer-200", "butter-100", "tomato-500", "onion-1kg"}.issubset(ids)
    assert res["requires_approval"] is True


def test_copilot_free_form_list_with_quantities_and_budget_cap():
    res = build_copilot_plan(
        CopilotRequest(
            prompt="2 milk, bread, butter and coffee under 150",
            catalog=sample_catalog(),
        )
    )
    assert res["budget"] == 150.0
    assert res["within_budget"] is True
    assert res["estimated_floor_total"] <= 150.0
    # Coffee (269) exceeds ₹150 budget so should be trimmed cleanly
    trimmed_ids = {i["product_id"] for i in res["budget_trimmed_items"]}
    assert "coffee-90" in trimmed_ids


def test_copilot_flags_unmatched_terms_without_hallucination():
    res = build_copilot_plan(
        CopilotRequest(
            prompt="milk and atlantic salmon fillet",
            catalog=sample_catalog(),
        )
    )
    rec_ids = {i["product_id"] for i in res["recommended_items"]}
    assert "milk-500" in rec_ids
    assert len(res["unmatched_terms"]) == 1
    assert "salmon" in res["unmatched_terms"][0]


def test_copilot_handles_natural_sentences_synonyms_and_space_separated_lists():
    # Space-separated items + Hindi/common synonym ("tamatar", "doodh", "makhan") + filler words
    res = build_copilot_plan(
        CopilotRequest(
            prompt="please get me doodh makhan tamatar for home",
            catalog=sample_catalog(),
        )
    )
    rec_ids = {i["product_id"] for i in res["recommended_items"]}
    assert {"milk-500", "butter-100", "tomato-500"}.issubset(rec_ids)

    # Broad category prompt ("vegetables") returns multiple relevant veggies
    veg_res = build_copilot_plan(
        CopilotRequest(
            prompt="show me fresh vegetables",
            catalog=sample_catalog(),
        )
    )
    veg_ids = {i["product_id"] for i in veg_res["recommended_items"]}
    assert {"tomato-500", "onion-1kg"}.issubset(veg_ids)


def test_copilot_single_dish_companion_expansion_for_coffee_and_dal():
    coffee_res = build_copilot_plan(
        CopilotRequest(
            prompt="coffee for 2 people",
            catalog=sample_catalog(),
        )
    )
    coffee_ids = {i["product_id"] for i in coffee_res["recommended_items"]}
    assert {"coffee-90", "milk-500", "sugar-1kg"}.issubset(coffee_ids)

    dal_res = build_copilot_plan(
        CopilotRequest(
            prompt="dal",
            catalog=sample_catalog(),
        )
    )
    dal_ids = {i["product_id"] for i in dal_res["recommended_items"]}
    assert {
        "toor-dal-1kg",
        "garam-masala-100g",
        "turmeric-100g",
        "tomato-500",
        "onion-1kg",
    }.issubset(dal_ids)

