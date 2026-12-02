import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { resolveSessionContext } from '../utils/session.js';

export const cartRouter = Router();

async function getOrCreateCart(sessionId: string, userId?: string) {
  let cart = await prisma.cart.findUnique({
    where: { sessionId },
    include: {
      items: {
        orderBy: { createdAt: 'asc' },
        include: {
          product: {
            include: {
              listings: { include: { platform: true }, orderBy: { price: 'asc' } },
              alternatives: {
                include: {
                  alternative: {
                    include: { listings: { include: { platform: true } } },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { sessionId, ...(userId ? { userId } : {}) },
      include: {
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            product: {
              include: {
                listings: { include: { platform: true }, orderBy: { price: 'asc' } },
                alternatives: {
                  include: {
                    alternative: {
                      include: { listings: { include: { platform: true } } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  const totalItems = cart.items.reduce((sum, i) => sum + i.quantity, 0);
  const estimatedMinSubtotal = cart.items.reduce((sum, i) => {
    const inStock = i.product.listings.filter((l) => l.inStock);
    const minP = inStock.length ? Math.min(...inStock.map((l) => l.price)) : 0;
    return sum + minP * i.quantity;
  }, 0);

  return {
    id: cart.id,
    sessionId: cart.sessionId,
    totalItems,
    uniqueProducts: cart.items.length,
    estimatedMinSubtotal: Math.round(estimatedMinSubtotal * 100) / 100,
    items: cart.items,
  };
}

cartRouter.get('/', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await getOrCreateCart(sessionId, userId);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

const addItemSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(1).max(50).default(1),
});

cartRouter.post('/items', async (req, res, next) => {
  try {
    const parsed = addItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body', details: parsed.error.flatten() });
      return;
    }

    const { productId, quantity } = parsed.data;
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await prisma.cart.upsert({
      where: { sessionId },
      update: userId ? { userId } : {},
      create: { sessionId, ...(userId ? { userId } : {}) },
    });

    await prisma.cartItem.upsert({
      where: {
        cartId_productId: {
          cartId: cart.id,
          productId,
        },
      },
      update: {
        quantity: { increment: quantity },
      },
      create: {
        cartId: cart.id,
        productId,
        quantity,
      },
    });

    const updated = await getOrCreateCart(sessionId, userId);
    res.status(201).json(updated);
  } catch (err) {
    next(err);
  }
});

const bulkAddSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(64),
        quantity: z.number().int().min(1).max(50).default(1),
      }),
    )
    .min(1)
    .max(30),
});

cartRouter.post('/bulk-add', async (req, res, next) => {
  try {
    const parsed = bulkAddSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk-add items', details: parsed.error.flatten() });
      return;
    }

    const requestedIds = Array.from(new Set(parsed.data.items.map((i) => i.productId)));
    const foundProducts = await prisma.product.findMany({
      where: { id: { in: requestedIds } },
      select: { id: true },
    });
    if (foundProducts.length !== requestedIds.length) {
      res.status(404).json({ error: 'One or more products were not found' });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await prisma.cart.upsert({
      where: { sessionId },
      update: userId ? { userId } : {},
      create: { sessionId, ...(userId ? { userId } : {}) },
    });

    await prisma.$transaction(async (tx) => {
      for (const item of parsed.data.items) {
        await tx.cartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: item.productId } },
          update: { quantity: { increment: item.quantity } },
          create: { cartId: cart.id, productId: item.productId, quantity: item.quantity },
        });
      }
    });

    const updated = await getOrCreateCart(sessionId, userId);
    res.status(201).json(updated);
  } catch (err) {
    next(err);
  }
});

const updateQtySchema = z.object({
  quantity: z.number().int().min(0).max(50),
});

cartRouter.patch('/items/:productId', async (req, res, next) => {
  try {
    const parsed = updateQtySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid quantity', details: parsed.error.flatten() });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await prisma.cart.findUnique({ where: { sessionId } });
    if (!cart) {
      res.status(404).json({ error: 'Cart not found' });
      return;
    }

    const { productId } = req.params;
    if (parsed.data.quantity <= 0) {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id, productId },
      });
    } else {
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      await prisma.cartItem.upsert({
        where: {
          cartId_productId: { cartId: cart.id, productId },
        },
        update: { quantity: parsed.data.quantity },
        create: { cartId: cart.id, productId, quantity: parsed.data.quantity },
      });
    }

    const updated = await getOrCreateCart(sessionId, userId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/items/:productId', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await prisma.cart.findUnique({ where: { sessionId } });
    if (cart) {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id, productId: req.params.productId },
      });
    }
    const updated = await getOrCreateCart(sessionId, userId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

const replaceSchema = z.object({
  oldProductId: z.string().trim().min(1).max(64),
  newProductId: z.string().trim().min(1).max(64),
  quantity: z.number().int().min(1).max(50).optional(),
});

// User-approved replacement of an unavailable product with a chosen alternative
cartRouter.post('/replace', async (req, res, next) => {
  try {
    const parsed = replaceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid replacement payload', details: parsed.error.flatten() });
      return;
    }

    const { oldProductId, newProductId, quantity } = parsed.data;
    const { sessionId, userId } = resolveSessionContext(req);

    const [cart, newProduct] = await Promise.all([
      prisma.cart.findUnique({ where: { sessionId } }),
      prisma.product.findUnique({ where: { id: newProductId } }),
    ]);

    if (!cart) {
      res.status(404).json({ error: 'Cart not found' });
      return;
    }
    if (!newProduct) {
      res.status(404).json({ error: 'Replacement product not found' });
      return;
    }

    const existingOld = await prisma.cartItem.findUnique({
      where: { cartId_productId: { cartId: cart.id, productId: oldProductId } },
    });
    const targetQty = quantity ?? existingOld?.quantity ?? 1;

    await prisma.$transaction(async (tx) => {
      if (existingOld) {
        await tx.cartItem.delete({
          where: { id: existingOld.id },
        });
      }
      await tx.cartItem.upsert({
        where: {
          cartId_productId: { cartId: cart.id, productId: newProductId },
        },
        update: { quantity: { increment: targetQty } },
        create: { cartId: cart.id, productId: newProductId, quantity: targetQty },
      });
    });

    const updated = await getOrCreateCart(sessionId, userId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const cart = await prisma.cart.findUnique({ where: { sessionId } });
    if (cart) {
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    }
    const updated = await getOrCreateCart(sessionId, userId);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});
