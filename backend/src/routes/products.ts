import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';

export const productsRouter = Router();

const productQuerySchema = z.object({
  search: z.string().max(100).optional(),
  category: z.string().max(80).optional(),
  brand: z.string().max(80).optional(),
  inStockOnly: z.enum(['true', 'false']).optional(),
  sort: z.enum(['popular', 'price_asc', 'price_desc', 'savings_desc']).optional(),
});

productsRouter.get('/', async (req, res, next) => {
  try {
    const parsedQuery = productQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.status(400).json({
        error: 'Invalid product filter parameters',
        details: parsedQuery.error.flatten(),
      });
      return;
    }

    const search = (parsedQuery.data.search ?? '').trim().toLowerCase();
    const category = (parsedQuery.data.category ?? '').trim();
    const brand = (parsedQuery.data.brand ?? '').trim();
    const inStockOnly = parsedQuery.data.inStockOnly === 'true';
    const sort = parsedQuery.data.sort ?? 'popular';

    const allProducts = await prisma.product.findMany({
      include: {
        listings: {
          include: { platform: true },
          orderBy: { price: 'asc' },
        },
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
    });

    const categories = Array.from(new Set(allProducts.map((p) => p.category))).sort();
    const brands = Array.from(new Set(allProducts.map((p) => p.brand))).sort();

    let filtered = allProducts.filter((p) => {
      if (category && category !== 'All' && p.category !== category) return false;
      if (brand && brand !== 'All' && p.brand !== brand) return false;
      if (search) {
        const hay = `${p.name} ${p.brand} ${p.category} ${p.unit} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      if (inStockOnly && !p.listings.some((l) => l.inStock)) return false;
      return true;
    });

    const enriched = filtered.map((p) => {
      const inStockListings = p.listings.filter((l) => l.inStock);
      const minPrice = inStockListings.length
        ? Math.min(...inStockListings.map((l) => l.price))
        : Math.min(...p.listings.map((l) => l.price));
      const maxPrice = inStockListings.length
        ? Math.max(...inStockListings.map((l) => l.price))
        : Math.max(...p.listings.map((l) => l.price));
      const mrp = p.listings[0]?.mrp ?? minPrice;
      const cheapestPlatform =
        inStockListings.sort((a, b) => a.price - b.price)[0]?.platform.slug ?? null;

      return {
        ...p,
        minPrice,
        maxPrice,
        mrp,
        priceSpread: Math.round((maxPrice - minPrice) * 100) / 100,
        cheapestPlatform,
        inStockCount: inStockListings.length,
        isGloballyOutOfStock: inStockListings.length === 0,
      };
    });

    enriched.sort((a, b) => {
      if (sort === 'price_asc') return a.minPrice - b.minPrice;
      if (sort === 'price_desc') return b.minPrice - a.minPrice;
      if (sort === 'savings_desc') return b.priceSpread - a.priceSpread;
      // Default 'popular'
      if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    res.json({
      isSampleData: true,
      total: enriched.length,
      facets: { categories, brands },
      products: enriched,
    });
  } catch (err) {
    next(err);
  }
});

productsRouter.get('/:idOrSlug', async (req, res, next) => {
  try {
    const { idOrSlug } = req.params;
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: {
        listings: {
          include: { platform: true },
          orderBy: { price: 'asc' },
        },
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
    });

    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const inStockListings = product.listings.filter((l) => l.inStock);
    const minPrice = inStockListings.length
      ? Math.min(...inStockListings.map((l) => l.price))
      : null;

    res.json({
      isSampleData: true,
      product: {
        ...product,
        minPrice,
        inStockCount: inStockListings.length,
        isGloballyOutOfStock: inStockListings.length === 0,
      },
    });
  } catch (err) {
    next(err);
  }
});
