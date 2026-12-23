import { test, expect, knownBug, P } from '../helpers';

test.describe('Cart quantity', () => {
  for (const quantity of [1, P.quietOrbit.stock]) {
    test(`accepts the valid boundary ${quantity}`, async ({ api }) => {
      const res = await api.add(P.quietOrbit.id, quantity);
      expect(res.status()).toBe(201);
      expect((await res.json()).items[0].quantity).toBe(quantity);
    });
  }

  for (const quantity of [0, -1, 1.5]) {
    test(`rejects ${quantity} when adding`, async ({ api }) => {
      knownBug('BUG-02');
      expect((await api.add(P.hollowLantern.id, quantity)).status()).toBe(400);
    });

    test(`rejects ${quantity} when updating`, async ({ api }) => {
      knownBug('BUG-02');
      await api.add(P.hollowLantern.id);
      expect((await api.setQty(P.hollowLantern.id, quantity)).status()).toBe(400);
    });
  }

  test('rejects a quantity above the stock', async ({ api }) => {
    knownBug('BUG-04');
    const res = await api.add(P.quietOrbit.id, P.quietOrbit.stock + 1);
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test('rejects an out-of-stock game', async ({ api }) => {
    knownBug('BUG-08');
    const res = await api.add(P.starlightCourier.id);
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });
});

test.describe('Coupons', () => {
  for (const [code, discount] of [['SAVE10', 10], ['save10', 10], ['WELCOME5', 5]] as const) {
    test(`${code} discounts a single-line cart`, async ({ api }) => {
      await api.add(P.quietOrbit.id, 1);
      const res = await api.coupon(code);
      expect(res.status()).toBe(200);
      expect(await res.json()).toMatchObject({ subtotal: 100, discount, total: 100 - discount });
    });
  }

  test('discount applies to the whole subtotal', async ({ api }) => {
    knownBug('BUG-06');
    await api.add(P.hollowLantern.id, 2);
    await api.add(P.quietOrbit.id, 1);
    const cart = await (await api.coupon('SAVE10')).json();
    expect(cart.subtotal).toBeCloseTo(139.98, 2);
    expect(cart.discount).toBeCloseTo(14.0, 2);
  });

  test('expired coupon is rejected', async ({ api }) => {
    knownBug('BUG-05');
    await api.add(P.hollowLantern.id);
    const res = await api.coupon('LAUNCH50');
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test('unknown coupon is rejected and changes nothing', async ({ api }) => {
    await api.add(P.hollowLantern.id);
    expect((await api.coupon('NOPE')).status()).toBe(404);
    expect(await api.cart()).toMatchObject({ coupon: null, discount: 0, total: 19.99 });
  });
});

test.describe('Checkout', () => {
  test('creates the order and empties the cart', async ({ api }) => {
    await api.add(P.hollowLantern.id, 2);
    const res = await api.checkout();
    expect(res.status()).toBe(201);
    const { orderId } = await res.json();

    const order = await (await api.order(orderId)).json();
    expect(order).toMatchObject({ subtotal: 39.98, discount: 0, total: 39.98 });
    expect(order.items).toMatchObject([{ product_id: P.hollowLantern.id, quantity: 2, unit_price: 19.99 }]);
    expect((await api.cart()).items).toEqual([]);
  });

  test('reduces stock by the quantity purchased', async ({ api }) => {
    knownBug('BUG-03');
    await api.add(P.hollowLantern.id, 3);
    expect((await api.checkout()).status()).toBe(201);
    expect(await api.stock(P.hollowLantern.id)).toBe(P.hollowLantern.stock - 3);
  });

  test('rejects an empty cart', async ({ api }) => {
    expect((await api.checkout()).status()).toBe(400);
  });

  for (const email of ['', 'abc', 'a@', '@b.com']) {
    test(`rejects the email "${email}"`, async ({ api }) => {
      await api.add(P.hollowLantern.id);
      expect((await api.checkout(email)).status()).toBe(400);
    });
  }

  for (const email of ['a@b', 'a b@c.com', 'a@@b.com']) {
    test(`rejects the malformed email "${email}"`, async ({ api }) => {
      knownBug('BUG-16');
      await api.add(P.hollowLantern.id);
      expect((await api.checkout(email)).status()).toBe(400);
    });
  }
});
