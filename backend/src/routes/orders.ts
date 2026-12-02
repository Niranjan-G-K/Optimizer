import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { runCartOptimization, type StrategyMode } from '../services/optimizerClient.js';
import { resolveSessionContext } from '../utils/session.js';

export const ordersRouter = Router();

const CADENCE_DAYS: Record<string, number> = {
  WEEKLY: 7,
  BIWEEKLY: 14,
  MONTHLY: 30,
};

const ORDER_STATUS_FLOW = ['PLACED', 'PACKING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;
const SUB_STATUS_BY_ORDER_STATUS: Record<string, string> = {
  PLACED: 'CONFIRMED',
  PACKING: 'PACKING',
  OUT_FOR_DELIVERY: 'DISPATCHED',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

interface AllocatedItemPayload {
  product_id: string;
  slug: string;
  name: string;
  brand: string;
  unit: string;
  image_emoji: string;
  quantity: number;
  unit_price: number;
  mrp: number;
  line_total: number;
}

interface AllocationPayload {
  platform_slug: string;
  platform_name: string;
  brand_color: string;
  eta_minutes: number;
  items: AllocatedItemPayload[];
  items_subtotal: number;
  delivery_fee: number;
  handling_fee: number;
  promo_discount: number;
  platform_total: number;
}

interface OptimizationPayload {
  status: string;
  no_valid_plan_reason?: string | null;
  multi_platform?: {
    mov_enforced: boolean;
    platforms_used: number;
    items_subtotal: number;
    total_fees: number;
    total_promo_discounts: number;
    total_cost: number;
    allocations: AllocationPayload[];
  } | null;
}

function computeNextAutoOrderDate(cadence: string): Date | null {
  const days = CADENCE_DAYS[cadence];
  if (!days) return null;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `SC-${datePart}-${randPart}`;
}

function buildOwnershipWhere(id: string, sessionId: string, userId?: string) {
  return {
    id,
    OR: [{ sessionId }, ...(userId ? [{ userId }] : [])],
  };
}

async function createOrderFromOptimization(params: {
  sessionId: string;
  userId?: string;
  strategyMode: StrategyMode;
  deliveryName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  paymentMethod: string;
  autoReorderCadence: string;
  clearCart: boolean;
}) {
  const optimization = (await runCartOptimization(
    params.sessionId,
    params.strategyMode,
  )) as OptimizationPayload;

  if (optimization.status === 'EMPTY_CART') {
    return {
      ok: false as const,
      statusCode: 400,
      error: 'Your cart is empty. Add items before placing a unified order.',
    };
  }

  if (optimization.status === 'PARTIAL_AVAILABILITY') {
    return {
      ok: false as const,
      statusCode: 400,
      error:
        'Some items in your cart are out of stock across stores. Replace or remove them on the Optimize Cart page before checkout.',
    };
  }

  const multi = optimization.multi_platform;
  if (!multi || !multi.allocations || multi.allocations.length === 0) {
    return {
      ok: false as const,
      statusCode: 400,
      error: optimization.no_valid_plan_reason || 'No valid multi-store split is available yet.',
    };
  }

  if (!multi.mov_enforced || optimization.status === 'MOV_NOT_MET') {
    return {
      ok: false as const,
      statusCode: 400,
      error:
        'One or more selected store orders do not meet the minimum order value yet. Add a quick filler item or switch strategy first.',
    };
  }

  const nextAutoOrderAt = computeNextAutoOrderDate(params.autoReorderCadence);

  const createdOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        sessionId: params.sessionId,
        ...(params.userId ? { userId: params.userId } : {}),
        strategyMode: params.strategyMode,
        status: 'PLACED',
        deliveryName: params.deliveryName,
        deliveryPhone: params.deliveryPhone,
        deliveryAddress: params.deliveryAddress,
        paymentMethod: params.paymentMethod,
        itemsSubtotal: multi.items_subtotal,
        totalFees: multi.total_fees,
        totalDiscounts: multi.total_promo_discounts,
        totalAmount: multi.total_cost,
        platformsUsed: multi.platforms_used,
        isAutoOrder: true,
        autoReorderCadence: params.autoReorderCadence,
        nextAutoOrderAt,
        isSampleOrder: true,
        subOrders: {
          create: multi.allocations.map((alloc) => ({
            platformSlug: alloc.platform_slug,
            platformName: alloc.platform_name,
            brandColor: alloc.brand_color,
            etaMinutes: alloc.eta_minutes,
            status: 'CONFIRMED',
            itemsSubtotal: alloc.items_subtotal,
            deliveryFee: alloc.delivery_fee,
            handlingFee: alloc.handling_fee,
            promoDiscount: alloc.promo_discount,
            platformTotal: alloc.platform_total,
            items: alloc.items.map((item) => ({
              productId: item.product_id,
              slug: item.slug,
              name: item.name,
              brand: item.brand,
              unit: item.unit,
              imageEmoji: item.image_emoji,
              quantity: item.quantity,
              unitPrice: item.unit_price,
              lineTotal: item.line_total,
            })),
          })),
        },
      },
      include: {
        subOrders: {
          orderBy: { etaMinutes: 'asc' },
        },
      },
    });

    if (params.clearCart) {
      const cart = await tx.cart.findUnique({ where: { sessionId: params.sessionId } });
      if (cart) {
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }
    }

    return order;
  });

  return { ok: true as const, order: createdOrder };
}

ordersRouter.get('/', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const orders = await prisma.order.findMany({
      where: {
        OR: [{ sessionId }, ...(userId ? [{ userId }] : [])],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        subOrders: {
          orderBy: { etaMinutes: 'asc' },
        },
      },
    });

    res.json({ isSampleOrder: true, orders });
  } catch (err) {
    next(err);
  }
});

ordersRouter.get('/:id', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const order = await prisma.order.findFirst({
      where: buildOwnershipWhere(req.params.id, sessionId, userId),
      include: {
        subOrders: {
          orderBy: { etaMinutes: 'asc' },
        },
      },
    });

    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    res.json({ isSampleOrder: true, order });
  } catch (err) {
    next(err);
  }
});

const checkoutSchema = z.object({
  strategyMode: z.enum(['cheapest', 'express', 'eco']).default('cheapest'),
  deliveryName: z.string().trim().min(2).max(100),
  deliveryPhone: z.string().trim().min(8).max(20),
  deliveryAddress: z.string().trim().min(5).max(300),
  paymentMethod: z.enum(['UPI_DEMO', 'CARD_DEMO', 'COD_DEMO']).default('UPI_DEMO'),
  autoReorderCadence: z.enum(['NONE', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']).default('NONE'),
  clearCart: z.boolean().default(true),
});

ordersRouter.post('/checkout', async (req, res, next) => {
  try {
    const parsed = checkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid checkout details', details: parsed.error.flatten() });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const result = await createOrderFromOptimization({
      sessionId,
      userId,
      ...parsed.data,
    });

    if (!result.ok) {
      res.status(result.statusCode).json({ error: result.error });
      return;
    }

    res.status(201).json({
      isSampleOrder: true,
      message: `Unified order ${result.order.orderNumber} placed across ${result.order.platformsUsed} store(s).`,
      order: result.order,
    });
  } catch (err) {
    next(err);
  }
});

ordersRouter.post('/:id/advance', async (req, res, next) => {
  try {
    const { sessionId, userId } = resolveSessionContext(req);
    const existing = await prisma.order.findFirst({
      where: buildOwnershipWhere(req.params.id, sessionId, userId),
      include: { subOrders: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const idx = ORDER_STATUS_FLOW.indexOf(
      existing.status as (typeof ORDER_STATUS_FLOW)[number],
    );
    if (idx === -1 || idx >= ORDER_STATUS_FLOW.length - 1) {
      res.status(400).json({ error: `Order is already ${existing.status}` });
      return;
    }

    const nextStatus = ORDER_STATUS_FLOW[idx + 1];
    const nextSubStatus = SUB_STATUS_BY_ORDER_STATUS[nextStatus] ?? 'DISPATCHED';

    const updated = await prisma.$transaction(async (tx) => {
      await tx.platformSubOrder.updateMany({
        where: { orderId: existing.id },
        data: { status: nextSubStatus },
      });

      return tx.order.update({
        where: { id: existing.id },
        data: { status: nextStatus },
        include: {
          subOrders: { orderBy: { etaMinutes: 'asc' } },
        },
      });
    });

    res.json({ isSampleOrder: true, order: updated });
  } catch (err) {
    next(err);
  }
});

const autoReorderSchema = z.object({
  autoReorderCadence: z.enum(['NONE', 'WEEKLY', 'BIWEEKLY', 'MONTHLY']),
});

ordersRouter.patch('/:id/auto-reorder', async (req, res, next) => {
  try {
    const parsed = autoReorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid auto-reorder schedule', details: parsed.error.flatten() });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const existing = await prisma.order.findFirst({
      where: buildOwnershipWhere(req.params.id, sessionId, userId),
    });

    if (!existing) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    const nextAutoOrderAt = computeNextAutoOrderDate(parsed.data.autoReorderCadence);
    const updated = await prisma.order.update({
      where: { id: existing.id },
      data: {
        autoReorderCadence: parsed.data.autoReorderCadence,
        nextAutoOrderAt,
      },
      include: {
        subOrders: { orderBy: { etaMinutes: 'asc' } },
      },
    });

    res.json({ isSampleOrder: true, order: updated });
  } catch (err) {
    next(err);
  }
});

const reorderSchema = z
  .object({
    autoPlace: z.boolean().default(false),
    strategyMode: z.enum(['cheapest', 'express', 'eco']).optional(),
  })
  .optional();

ordersRouter.post('/:id/reorder', async (req, res, next) => {
  try {
    const parsed = reorderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid reorder parameters', details: parsed.error.flatten() });
      return;
    }

    const { sessionId, userId } = resolveSessionContext(req);
    const existing = await prisma.order.findFirst({
      where: buildOwnershipWhere(req.params.id, sessionId, userId),
      include: { subOrders: true },
    });

    if (!existing) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    // Gather product quantities from every store sub-order snapshot
    const qtyByProduct = new Map<string, number>();
    for (const sub of existing.subOrders) {
      const items = Array.isArray(sub.items) ? (sub.items as Array<Record<string, unknown>>) : [];
      for (const item of items) {
        const productId = typeof item.productId === 'string' ? item.productId : '';
        const qty = typeof item.quantity === 'number' && item.quantity > 0 ? Math.min(50, Math.round(item.quantity)) : 1;
        if (productId) {
          qtyByProduct.set(productId, (qtyByProduct.get(productId) ?? 0) + qty);
        }
      }
    }

    const validProducts = await prisma.product.findMany({
      where: { id: { in: Array.from(qtyByProduct.keys()) } },
      select: { id: true },
    });

    if (validProducts.length === 0) {
      res.status(400).json({ error: 'None of the products from this order are available in the catalog.' });
      return;
    }

    const cart = await prisma.cart.upsert({
      where: { sessionId },
      update: userId ? { userId } : {},
      create: { sessionId, ...(userId ? { userId } : {}) },
    });

    const autoPlace = parsed.data?.autoPlace ?? false;

    await prisma.$transaction(async (tx) => {
      if (autoPlace) {
        // Auto-place re-runs optimization cleanly on just the saved order basket
        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      }
      for (const prod of validProducts) {
        const quantity = qtyByProduct.get(prod.id) ?? 1;
        await tx.cartItem.upsert({
          where: { cartId_productId: { cartId: cart.id, productId: prod.id } },
          update: autoPlace ? { quantity } : { quantity: { increment: quantity } },
          create: { cartId: cart.id, productId: prod.id, quantity },
        });
      }
    });

    if (!autoPlace) {
      res.json({
        mode: 'loaded_to_cart',
        addedProducts: validProducts.length,
        message: `Added ${validProducts.length} item(s) from ${existing.orderNumber} into your cart.`,
      });
      return;
    }

    const strategyMode = (parsed.data?.strategyMode ?? existing.strategyMode ?? 'cheapest') as StrategyMode;
    const result = await createOrderFromOptimization({
      sessionId,
      userId,
      strategyMode,
      deliveryName: existing.deliveryName,
      deliveryPhone: existing.deliveryPhone,
      deliveryAddress: existing.deliveryAddress,
      paymentMethod: existing.paymentMethod,
      autoReorderCadence: 'NONE',
      clearCart: true,
    });

    if (!result.ok) {
      res.status(200).json({
        mode: 'needs_review',
        message: `${result.error} Items have been loaded into your cart for review.`,
      });
      return;
    }

    res.status(201).json({
      mode: 'auto_placed',
      isSampleOrder: true,
      message: `Auto-reordered ${result.order.orderNumber} using latest store prices.`,
      order: result.order,
    });
  } catch (err) {
    next(err);
  }
});
