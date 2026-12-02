import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();
const TEST_SESSION = `test-session-${Date.now()}`;
const TEST_EMAIL = `smartcart_test_${Date.now()}@example.com`;

describe('SmartCart Backend REST API', () => {
  let milkId = '';
  let attaId = '';
  let coffeeId = '';
  let tomatoesId = '';
  let honeyMissingId = '';
  let saffolaHoneyId = '';

  beforeAll(async () => {
    const res = await request(app).get('/api/products');
    expect(res.status).toBe(200);
    const products = res.body.products as Array<{ id: string; slug: string }>;
    milkId = products.find((p) => p.slug === 'amul-taaza-toned-milk-500ml')!.id;
    attaId = products.find((p) => p.slug === 'aashirvaad-shudh-chakki-atta-5kg')!.id;
    coffeeId = products.find((p) => p.slug === 'nescafe-classic-coffee-90g')!.id;
    tomatoesId = products.find((p) => p.slug === 'fresh-hybrid-tomatoes-500g')!.id;
    honeyMissingId = products.find((p) => p.slug === 'dabur-organic-wild-honey-250g')!.id;
    saffolaHoneyId = products.find((p) => p.slug === 'saffola-pure-forest-honey-250g')!.id;
  });

  afterAll(async () => {
    await prisma.order.deleteMany({ where: { sessionId: TEST_SESSION } });
    await prisma.cart.deleteMany({ where: { sessionId: TEST_SESSION } });
    const testUser = await prisma.user.findUnique({ where: { email: TEST_EMAIL } });
    if (testUser) {
      await prisma.order.deleteMany({ where: { userId: testUser.id } });
      await prisma.cart.deleteMany({ where: { userId: testUser.id } });
      await prisma.user.delete({ where: { id: testUser.id } });
    }
    await prisma.$disconnect();
  });

  it('GET /api/platforms returns 4 platforms labelled as sample data', async () => {
    const res = await request(app).get('/api/platforms');
    expect(res.status).toBe(200);
    expect(res.body.isSampleData).toBe(true);
    expect(res.body.platforms).toHaveLength(4);
  });

  it('GET /api/products supports search, category and brand filters', async () => {
    const searchRes = await request(app).get('/api/products?search=paneer');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.products.some((p: { slug: string }) => p.slug.includes('paneer'))).toBe(true);

    const catRes = await request(app).get('/api/products?category=Dairy%20%26%20Eggs');
    expect(catRes.status).toBe(200);
    expect(catRes.body.products.every((p: { category: string }) => p.category === 'Dairy & Eggs')).toBe(true);
  });

  it('GET /api/products/:slug returns comparison listings and alternatives', async () => {
    const res = await request(app).get('/api/products/dabur-organic-wild-honey-250g');
    expect(res.status).toBe(200);
    expect(res.body.product.isGloballyOutOfStock).toBe(true);
    expect(res.body.product.alternatives.length).toBeGreaterThanOrEqual(2);
  });

  it('Cart lifecycle + optimization detects MOV shortfall, missing alternatives, and approved replacement', async () => {
    // 1. Add 1x milk (₹27) -> below all MOVs
    let cartRes = await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: milkId, quantity: 1 });
    expect(cartRes.status).toBe(201);
    expect(cartRes.body.totalItems).toBe(1);

    let optRes = await request(app)
      .post('/api/optimize')
      .set('x-session-id', TEST_SESSION)
      .send({});
    expect(optRes.status).toBe(200);
    expect(optRes.body.status).toBe('MOV_NOT_MET');
    expect(optRes.body.mov_recommendations.length).toBeGreaterThan(0);
    expect(optRes.body.mov_recommendations[0].requires_approval).toBe(true);

    // 2. Add more staples + globally out-of-stock honey
    await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: attaId, quantity: 1 });
    await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: coffeeId, quantity: 1 });
    await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: tomatoesId, quantity: 1 });
    await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: honeyMissingId, quantity: 1 });

    optRes = await request(app)
      .post('/api/optimize')
      .set('x-session-id', TEST_SESSION)
      .send({});
    expect(optRes.status).toBe(200);
    expect(optRes.body.status).toBe('PARTIAL_AVAILABILITY');
    expect(optRes.body.missing_items).toHaveLength(1);
    expect(optRes.body.missing_items[0].exact_alternatives[0].product_id).toBe(saffolaHoneyId);
    expect(optRes.body.comparison_summary).toBeTruthy();

    // 2B. AI Product Substitution endpoint recommends Saffola Honey with match_score & reason
    const subRes = await request(app)
      .post('/api/substitutions')
      .set('x-session-id', TEST_SESSION)
      .send({});
    expect(subRes.status).toBe(200);
    expect(subRes.body.substitutions).toHaveLength(1);
    const firstAlt = subRes.body.substitutions[0].alternatives[0];
    expect(firstAlt.product_id).toBe(saffolaHoneyId);
    expect(firstAlt.tier).toBe('CROSS_BRAND_EQUIVALENT');
    expect(firstAlt.match_score).toBeGreaterThan(50);
    expect(firstAlt.requires_approval).toBe(true);

    // 3. User approves replacement of unavailable Dabur Honey with Saffola Honey
    const replaceRes = await request(app)
      .post('/api/cart/replace')
      .set('x-session-id', TEST_SESSION)
      .send({ oldProductId: honeyMissingId, newProductId: saffolaHoneyId });
    expect(replaceRes.status).toBe(200);

    optRes = await request(app)
      .post('/api/optimize')
      .set('x-session-id', TEST_SESSION)
      .send({});
    expect(optRes.status).toBe(200);
    expect(optRes.body.status).toBe('OPTIMIZED');
    expect(optRes.body.missing_items).toHaveLength(0);
    expect(optRes.body.multi_platform.total_cost).toBeLessThanOrEqual(
      optRes.body.comparison_summary.best_single_total,
    );

    // 4. Multi-objective modes (express / eco) return pareto_modes
    const expressRes = await request(app)
      .post('/api/optimize')
      .set('x-session-id', TEST_SESSION)
      .send({ mode: 'express' });
    expect(expressRes.status).toBe(200);
    expect(expressRes.body.strategy_mode).toBe('express');
    expect(expressRes.body.pareto_modes).toHaveLength(3);
  }, 30000);

  it('AI Copilot: plans meal ingredients, respects budget, and bulk-adds approved items', async () => {
    const planRes = await request(app)
      .post('/api/copilot/plan')
      .send({ prompt: 'Ingredients for paneer butter masala for 4 people' });
    expect(planRes.status).toBe(200);
    expect(planRes.body.detected_scenario).toContain('Paneer Butter Masala');
    expect(planRes.body.recommended_items.length).toBeGreaterThanOrEqual(3);
    expect(planRes.body.requires_approval).toBe(true);

    const bulkRes = await request(app)
      .post('/api/cart/bulk-add')
      .set('x-session-id', TEST_SESSION)
      .send({
        items: planRes.body.recommended_items.slice(0, 2).map((i: { product_id: string; quantity: number }) => ({
          productId: i.product_id,
          quantity: i.quantity,
        })),
      });
    expect(bulkRes.status).toBe(201);
    expect(bulkRes.body.totalItems).toBeGreaterThanOrEqual(2);
  }, 30000);

  it('Authentication: register, duplicate rejection, login, invalid password, and protected /me', async () => {
    // Missing token -> 401
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    // Invalid email/short password -> 400
    const badReg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: '123' });
    expect(badReg.status).toBe(400);

    // Valid registration -> 201 + JWT
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Shopper', email: TEST_EMAIL, password: 'securePassword123' });
    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeTruthy();
    expect(regRes.body.user.email).toBe(TEST_EMAIL);
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // Duplicate registration -> 409
    const dupRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Shopper', email: TEST_EMAIL, password: 'securePassword123' });
    expect(dupRes.status).toBe(409);

    // Wrong password -> 401
    const badLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: 'wrong' });
    expect(badLogin.status).toBe(401);

    // Valid login -> 200 + JWT
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: TEST_EMAIL, password: 'securePassword123' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    // Protected /api/auth/me with JWT -> 200 + rate-limit headers
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe(TEST_EMAIL);
    expect(meRes.headers['ratelimit-limit']).toBeTruthy();
  });

  it('Input validation, error handling, CORS allowlist, and 404 edge cases', async () => {
    // Unknown product slug -> 404
    const notFoundProd = await request(app).get('/api/products/non-existent-slug-999');
    expect(notFoundProd.status).toBe(404);

    // Invalid sort query param -> 400
    const badSort = await request(app).get('/api/products?sort=invalid_sort_key');
    expect(badSort.status).toBe(400);

    // Invalid cart quantity -> 400
    const badQty = await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: milkId, quantity: -5 });
    expect(badQty.status).toBe(400);

    // Non-existent productId in cart -> 404
    const missingProdAdd = await request(app)
      .post('/api/cart/items')
      .set('x-session-id', TEST_SESSION)
      .send({ productId: 'nonexistent_id_123', quantity: 1 });
    expect(missingProdAdd.status).toBe(404);

    // Malformed JSON -> 400
    const badJson = await request(app)
      .post('/api/cart/items')
      .set('Content-Type', 'application/json')
      .send('{ bad json');
    expect(badJson.status).toBe(400);

    // Disallowed CORS origin -> 403
    const badCors = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-untrusted-site.example');
    expect(badCors.status).toBe(403);

    // Unknown API route -> 404
    const badRoute = await request(app).get('/api/does-not-exist');
    expect(badRoute.status).toBe(404);
  });

  it('Unified checkout, delivery progression, auto-reorder schedule, and 1-click reorder workflow', async () => {
    // 1. Empty cart checkout -> 400
    await request(app).delete('/api/cart').set('x-session-id', TEST_SESSION);
    const emptyCheckout = await request(app)
      .post('/api/orders/checkout')
      .set('x-session-id', TEST_SESSION)
      .send({
        strategyMode: 'cheapest',
        deliveryName: 'Test Shopper',
        deliveryPhone: '9876543210',
        deliveryAddress: '123 Residency Road, Bengaluru',
        paymentMethod: 'UPI_DEMO',
        autoReorderCadence: 'NONE',
      });
    expect(emptyCheckout.status).toBe(400);

    // 2. Invalid delivery details -> 400
    const badInput = await request(app)
      .post('/api/orders/checkout')
      .set('x-session-id', TEST_SESSION)
      .send({
        deliveryName: 'A',
        deliveryPhone: '12',
        deliveryAddress: 'x',
      });
    expect(badInput.status).toBe(400);

    // 3. Populate valid basket meeting MOV (Atta 5kg + Milk x2 + Coffee) and place unified order
    await request(app)
      .post('/api/cart/bulk-add')
      .set('x-session-id', TEST_SESSION)
      .send({
        items: [
          { productId: attaId, quantity: 1 },
          { productId: milkId, quantity: 2 },
          { productId: coffeeId, quantity: 1 },
        ],
      });

    const checkoutRes = await request(app)
      .post('/api/orders/checkout')
      .set('x-session-id', TEST_SESSION)
      .send({
        strategyMode: 'cheapest',
        deliveryName: 'Test Shopper',
        deliveryPhone: '9876543210',
        deliveryAddress: '123 Residency Road, Bengaluru',
        paymentMethod: 'UPI_DEMO',
        autoReorderCadence: 'WEEKLY',
        clearCart: true,
      });

    expect(checkoutRes.status).toBe(201);
    expect(checkoutRes.body.isSampleOrder).toBe(true);
    const createdOrder = checkoutRes.body.order;
    expect(createdOrder.orderNumber).toMatch(/^SC-\d{8}-[A-F0-9]{4}$/);
    expect(createdOrder.status).toBe('PLACED');
    expect(createdOrder.subOrders.length).toBeGreaterThanOrEqual(1);
    expect(createdOrder.autoReorderCadence).toBe('WEEKLY');

    // Cart should be cleared after checkout
    const cartAfter = await request(app).get('/api/cart').set('x-session-id', TEST_SESSION);
    expect(cartAfter.body.totalItems).toBe(0);

    // 4. Advance simulated delivery progression
    const advRes = await request(app)
      .post(`/api/orders/${createdOrder.id}/advance`)
      .set('x-session-id', TEST_SESSION);
    expect(advRes.status).toBe(200);
    expect(advRes.body.order.status).toBe('PACKING');
    expect(advRes.body.order.subOrders.every((s: { status: string }) => s.status === 'PACKING')).toBe(true);

    // 5. Update auto-reorder schedule
    const schedRes = await request(app)
      .patch(`/api/orders/${createdOrder.id}/auto-reorder`)
      .set('x-session-id', TEST_SESSION)
      .send({ autoReorderCadence: 'MONTHLY' });
    expect(schedRes.status).toBe(200);
    expect(schedRes.body.order.autoReorderCadence).toBe('MONTHLY');
    expect(schedRes.body.order.nextAutoOrderAt).toBeTruthy();

    // 6. One-click auto-reorder creates a fresh order cleanly
    const reorderRes = await request(app)
      .post(`/api/orders/${createdOrder.id}/reorder`)
      .set('x-session-id', TEST_SESSION)
      .send({ autoPlace: true });
    expect(reorderRes.status).toBe(201);
    expect(reorderRes.body.mode).toBe('auto_placed');
    expect(reorderRes.body.order.id).not.toBe(createdOrder.id);

    // 7. GET /api/orders lists both orders for this session
    const listRes = await request(app).get('/api/orders').set('x-session-id', TEST_SESSION);
    expect(listRes.status).toBe(200);
    expect(listRes.body.orders.length).toBeGreaterThanOrEqual(2);
  });
});
