import { test, expect, knownBug, ANA, BEN } from '../helpers';

const BEN_SEED_ORDER = 1;

test.describe('Orders', () => {
  test('requires a user', async ({ request }) => {
    expect((await request.get('/api/orders')).status()).toBe(401);
  });

  test('the list only contains the current user\'s orders', async ({ api }) => {
    expect(await (await api.as(ANA).orders()).json()).toEqual([]);
    const bens = await (await api.as(BEN).orders()).json();
    expect(bens.map((o: { id: number }) => o.id)).toEqual([BEN_SEED_ORDER]);
  });

  test('a user cannot read another user\'s order by ID', async ({ api }) => {
    knownBug('BUG-01');
    const res = await api.as(ANA).order(BEN_SEED_ORDER);
    expect([403, 404]).toContain(res.status());
  });
});

test.describe('Catalog', () => {
  test('every product appears exactly once across the pages', async ({ request }) => {
    knownBug('BUG-09');
    const ids: number[] = [];
    for (const page of [1, 2, 3]) {
      const body = await (await request.get('/api/products', { params: { page, pageSize: 6 } })).json();
      ids.push(...body.data.map((p: { id: number }) => p.id));
    }
    expect([...ids].sort((a, b) => a - b)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
  });

  test('price sorting is numeric', async ({ request }) => {
    knownBug('BUG-11');
    const res = await request.get('/api/products', { params: { sort: 'price', order: 'asc', pageSize: 50 } });
    const prices = (await res.json()).data.map((p: { price: number }) => p.price);
    expect(prices).toHaveLength(14);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
});

test.describe('API errors', () => {
  test('malformed JSON returns 4xx without internal details', async ({ request }) => {
    knownBug('BUG-12');
    const res = await request.post('/api/cart/items', {
      headers: { 'X-User-Id': '1', 'Content-Type': 'application/json' },
      data: Buffer.from('{bad'),
    });
    expect.soft(await res.text()).not.toContain('stack');
    expect(res.status()).toBe(400);
  });
});
