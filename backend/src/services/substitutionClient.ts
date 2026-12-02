import { prisma } from '../lib/prisma.js';

const SUBSTITUTION_URL = process.env.SUBSTITUTION_URL || 'http://127.0.0.1:8002';

interface ProductWithListings {
  id: string;
  slug: string;
  name: string;
  brand: string;
  category: string;
  unit: string;
  description: string;
  imageEmoji: string;
  tags: string[];
  listings: Array<{
    price: number;
    mrp: number;
    inStock: boolean;
    stockQty: number;
    platform: { slug: string };
  }>;
}

function mapProductRecord(p: ProductWithListings) {
  const listings: Record<
    string,
    { price: number; mrp: number; in_stock: boolean; stock_qty: number }
  > = {};
  for (const l of p.listings) {
    listings[l.platform.slug] = {
      price: l.price,
      mrp: l.mrp,
      in_stock: l.inStock,
      stock_qty: l.stockQty,
    };
  }
  return {
    product_id: p.id,
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    unit: p.unit,
    description: p.description,
    image_emoji: p.imageEmoji,
    tags: p.tags,
    listings,
  };
}

function buildPlatformNameMap(platforms: Array<{ slug: string; name: string }>) {
  const platformNames: Record<string, string> = {};
  for (const p of platforms) {
    platformNames[p.slug] = p.name;
  }
  return platformNames;
}

export async function getCartSubstitutions(sessionId: string) {
  const [platforms, cart, allProducts] = await Promise.all([
    prisma.platform.findMany(),
    prisma.cart.findUnique({
      where: { sessionId },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: {
              include: {
                listings: { include: { platform: true } },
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

  const unavailableItems = (cart?.items ?? [])
    .filter((ci) => ci.product.listings.some((l) => !l.inStock))
    .map((ci) => ({
      ...mapProductRecord(ci.product),
      cart_quantity: ci.quantity,
    }));

  if (unavailableItems.length === 0) {
    return {
      sessionId,
      isSampleData: true,
      embedding_model: 'fastembed:BAAI/bge-small-en-v1.5',
      items_analyzed: 0,
      substitutions: [],
    };
  }

  const response = await fetch(`${SUBSTITUTION_URL}/substitute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      unavailable_items: unavailableItems,
      catalog: allProducts.map(mapProductRecord),
      platform_names: buildPlatformNameMap(platforms),
      max_per_item: 6,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Substitution service failed (${response.status}): ${errText}`);
  }

  const payload = await response.json();
  return {
    sessionId,
    isSampleData: true,
    ...payload,
  };
}

export async function generateCopilotCartPlan(prompt: string, budget?: number) {
  const [platforms, allProducts] = await Promise.all([
    prisma.platform.findMany(),
    prisma.product.findMany({
      include: {
        listings: { include: { platform: true } },
      },
    }),
  ]);

  const response = await fetch(`${SUBSTITUTION_URL}/copilot`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      budget: budget ?? null,
      catalog: allProducts.map(mapProductRecord),
      platform_names: buildPlatformNameMap(platforms),
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`AI Copilot service failed (${response.status}): ${errText}`);
  }

  const payload = await response.json();
  return {
    isSampleData: true,
    ...payload,
  };
}
