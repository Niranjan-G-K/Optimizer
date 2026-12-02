import { prisma } from '../lib/prisma.js';

const OPTIMIZER_URL = process.env.OPTIMIZER_URL || 'http://127.0.0.1:8001';

export type StrategyMode = 'cheapest' | 'express' | 'eco';

export async function runCartOptimization(
  sessionId: string,
  strategyMode: StrategyMode = 'cheapest',
) {
  const [platforms, cart, allProducts] = await Promise.all([
    prisma.platform.findMany({ orderBy: { etaMinutes: 'asc' } }),
    prisma.cart.findUnique({
      where: { sessionId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: {
              include: {
                listings: { include: { platform: true } },
                alternatives: {
                  include: {
                    alternative: {
                      include: {
                        listings: { include: { platform: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
    prisma.product.findMany({
      include: {
        listings: { include: { platform: true } },
      },
    }),
  ]);

  const platformPayload = platforms.map((p) => ({
    slug: p.slug,
    name: p.name,
    delivery_fee: p.deliveryFee,
    free_delivery_threshold: p.freeDeliveryThreshold,
    handling_fee: p.handlingFee,
    min_order_value: p.minOrderValue,
    promo_threshold: p.promoThreshold,
    promo_discount: p.promoDiscount,
    eta_minutes: p.etaMinutes,
    brand_color: p.brandColor,
  }));

  const cartItems = cart?.items ?? [];
  const cartProductIds = new Set(cartItems.map((i) => i.productId));

  const mapListings = (
    listings: Array<{
      price: number;
      mrp: number;
      inStock: boolean;
      stockQty: number;
      platform: { slug: string };
    }>,
  ) => {
    const record: Record<
      string,
      { price: number; mrp: number; in_stock: boolean; stock_qty: number }
    > = {};
    for (const l of listings) {
      record[l.platform.slug] = {
        price: l.price,
        mrp: l.mrp,
        in_stock: l.inStock,
        stock_qty: l.stockQty,
      };
    }
    return record;
  };

  const itemsPayload = cartItems.map((ci) => {
    const curatedAlts = ci.product.alternatives.map((alt) => ({
      product_id: alt.alternative.id,
      slug: alt.alternative.slug,
      name: alt.alternative.name,
      brand: alt.alternative.brand,
      category: alt.alternative.category,
      unit: alt.alternative.unit,
      image_emoji: alt.alternative.imageEmoji,
      match_level: alt.matchLevel,
      reason: alt.reason,
      listings: mapListings(alt.alternative.listings),
    }));

    // Auto-enrich with same-category in-stock SIMILAR fallback if curated alternatives are few
    const existingAltIds = new Set(curatedAlts.map((a) => a.product_id));
    if (curatedAlts.filter((a) => a.match_level === 'SIMILAR').length === 0) {
      const sameCategoryFallback = allProducts
        .filter(
          (p) =>
            p.id !== ci.product.id &&
            !existingAltIds.has(p.id) &&
            p.category === ci.product.category &&
            p.listings.some((l) => l.inStock),
        )
        .slice(0, 2);

      for (const fb of sameCategoryFallback) {
        curatedAlts.push({
          product_id: fb.id,
          slug: fb.slug,
          name: fb.name,
          brand: fb.brand,
          category: fb.category,
          unit: fb.unit,
          image_emoji: fb.imageEmoji,
          match_level: 'SIMILAR',
          reason: `In-stock ${fb.category} alternative.`,
          listings: mapListings(fb.listings),
        });
      }
    }

    return {
      product_id: ci.product.id,
      slug: ci.product.slug,
      name: ci.product.name,
      brand: ci.product.brand,
      category: ci.product.category,
      unit: ci.product.unit,
      image_emoji: ci.product.imageEmoji,
      quantity: ci.quantity,
      listings: mapListings(ci.product.listings),
      alternatives: curatedAlts,
    };
  });

  const fillerCatalog = allProducts
    .filter((p) => !cartProductIds.has(p.id) && p.listings.some((l) => l.inStock))
    .map((p) => ({
      product_id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      category: p.category,
      unit: p.unit,
      image_emoji: p.imageEmoji,
      is_mov_filler: p.isMovFiller,
      is_popular: p.isPopular,
      listings: mapListings(p.listings),
    }));

  const response = await fetch(`${OPTIMIZER_URL}/optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      platforms: platformPayload,
      items: itemsPayload,
      filler_catalog: fillerCatalog,
      strategy_mode: strategyMode,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Optimizer service failed (${response.status}): ${errText}`);
  }

  const optimizationResult = await response.json();
  return {
    sessionId,
    isSampleData: true,
    itemCount: cartItems.reduce((sum, i) => sum + i.quantity, 0),
    ...optimizationResult,
  };
}
