import { test as base, expect, APIRequestContext, Page } from '@playwright/test';

export const ANA = 1;
export const BEN = 2;

/** Seed products used by the tests. */
export const P = {
  hollowLantern: { id: 1, price: 19.99, stock: 25 },
  bubbleBlasters: { id: 6, price: 4.99, stock: 100 },
  starlightCourier: { id: 7, price: 29.99, stock: 0 },
  quietOrbit: { id: 10, price: 100, stock: 5 },
  rustAndRivets: { id: 11, price: 0.99, stock: 250 },
  cloudAtlasRun: { id: 13, price: 5.99, stock: 70 },
};

/**
 * Marks a test that fails today because of a bug documented in BUGS.md.
 * Playwright turns red when the bug is fixed, which is the cue to remove the mark.
 * Run with STRICT=1 to see the real failures.
 */
export function knownBug(id: string) {
  test.info().annotations.push({ type: 'bug', description: `${id} (see BUGS.md)` });
  if (!process.env.STRICT) test.fail(true, id);
}

/** Thin API client that sends the X-User-Id header. */
export class Api {
  constructor(private request: APIRequestContext, private userId: number) {}
  private opts(data?: unknown) {
    return { headers: { 'X-User-Id': String(this.userId) }, data };
  }
  as(userId: number) { return new Api(this.request, userId); }
  add(productId: number, quantity: unknown = 1) {
    return this.request.post('/api/cart/items', this.opts({ productId, quantity }));
  }
  setQty(productId: number, quantity: unknown) {
    return this.request.patch(`/api/cart/items/${productId}`, this.opts({ quantity }));
  }
  coupon(code: string) { return this.request.post('/api/cart/coupon', this.opts({ code })); }
  checkout(email: unknown = 'qa@example.com') {
    return this.request.post('/api/checkout', this.opts({ email }));
  }
  async cart() { return (await this.request.get('/api/cart', this.opts())).json(); }
  orders() { return this.request.get('/api/orders', this.opts()); }
  order(id: number) { return this.request.get(`/api/orders/${id}`, this.opts()); }
  async stock(productId: number): Promise<number> {
    return (await (await this.request.get(`/api/products/${productId}`)).json()).stock;
  }
}

/** Page object for the single-page store. */
export class Store {
  constructor(public page: Page) {}
  id(testId: string) { return this.page.getByTestId(testId); }
  async open() {
    await this.page.goto('/');
    await expect(this.id('product-card').first()).toBeVisible();
  }
  async addToCart(productId: number) {
    const before = Number(await this.id('cart-count').innerText());
    await this.page.locator(`[data-product-id="${productId}"]`).getByTestId('add-to-cart').click();
    await expect(this.id('cart-count')).toHaveText(String(before + 1));
  }
  async openCart() {
    await this.id('cart-button').click();
    await expect(this.id('cart-item').first()).toBeVisible();
  }
}

export const test = base.extend<{ api: Api; store: Store }>({
  // Resetting here keeps every test independent, whatever ran before it.
  api: [
    async ({ request }, use) => {
      expect((await request.post('/api/reset')).ok()).toBeTruthy();
      await use(new Api(request, ANA));
    },
    { auto: true },
  ],
  store: async ({ page, api }, use) => {
    const store = new Store(page);
    await store.open();
    await use(store);
  },
});

export { expect };
