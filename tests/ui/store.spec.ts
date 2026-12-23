import { test, expect, knownBug, P } from '../helpers';

test.describe('Shopping flow', () => {
  test('buys two games with a valid email', async ({ store }) => {
    await store.addToCart(P.bubbleBlasters.id);
    await store.addToCart(P.cloudAtlasRun.id);
    await store.openCart();
    await expect(store.id('total')).toHaveText('$10.98');

    await store.id('email-input').fill('ana@example.com');
    await store.id('checkout-button').click();

    await expect(store.id('checkout-message')).toHaveText(/Order #\d+ placed! Total \$10\.98/);
    await expect(store.id('cart-count')).toHaveText('0');
    await store.id('orders-button').click();
    await expect(store.id('order-row')).toHaveCount(1);
    await expect(store.id('order-row')).toContainText('$10.98');
  });

  test('shows an error for an invalid email and keeps the cart', async ({ store }) => {
    await store.addToCart(P.bubbleBlasters.id);
    await store.openCart();
    await store.id('email-input').fill('not-an-email');
    await store.id('checkout-button').click();
    await expect(store.id('checkout-message')).toHaveText('Invalid email');
    await expect(store.id('cart-item')).toHaveCount(1);
  });

  test('applies a coupon and updates the totals', async ({ store }) => {
    await store.addToCart(P.bubbleBlasters.id);
    await store.openCart();
    await store.id('coupon-input').fill('save10');
    await store.id('apply-coupon').click();
    await expect(store.id('coupon-message')).toHaveText('Coupon SAVE10 applied');
    await expect(store.id('discount')).toHaveText('-$0.50');
    await expect(store.id('total')).toHaveText('$4.49');
  });

  test('out-of-stock games cannot be added', async ({ store }) => {
    await store.id('search-input').fill('Starlight');
    await expect(store.id('product-card')).toHaveCount(1);
    await expect(store.id('out-of-stock')).toBeVisible();
    await expect(store.id('add-to-cart')).toBeDisabled();
  });
});

test.describe('Known UI bugs', () => {
  test('the cart counter updates after removing an item', async ({ store }) => {
    knownBug('BUG-13');
    await store.addToCart(P.bubbleBlasters.id);
    await store.openCart();
    await store.id('remove-item').click();
    await expect(store.id('cart-item')).toHaveCount(0);
    await expect(store.id('cart-count')).toHaveText('0');
  });

  test('search is case-insensitive', async ({ store }) => {
    knownBug('BUG-10');
    await store.id('search-input').fill('neon');
    await expect(store.id('product-title')).toHaveText(['Neon Drift']);
  });

  test('the subtotal always has 2 decimals', async ({ store, api }) => {
    knownBug('BUG-17');
    await api.add(P.rustAndRivets.id, 3);
    await store.openCart();
    await expect(store.id('total')).toHaveText('$2.97');
    await expect(store.id('subtotal')).toHaveText('$2.97');
  });

  test('switching users refreshes the open orders panel', async ({ store }) => {
    knownBug('BUG-14');
    await store.id('user-select').selectOption({ label: 'Ben Carter' });
    await store.id('orders-button').click();
    await expect(store.id('order-row')).toHaveCount(1);
    await store.id('user-select').selectOption({ label: 'Ana Gomez' });
    await expect(store.id('order-row')).toHaveCount(0);
  });
});

test.describe('In the Bogota time zone', () => {
  test.use({ timezoneId: 'America/Bogota', locale: 'en-US' });

  test('order dates are shown in local time', async ({ store }) => {
    knownBug('BUG-15');
    await store.id('user-select').selectOption({ label: 'Ben Carter' });
    await store.id('orders-button').click();
    // Stored as 18:21:07 UTC, which is 13:21:07 in Bogota (UTC-5).
    await expect(store.id('order-date')).toContainText('1:21:07');
  });
});

test.describe('On a 375px wide phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('the cart panel fits the screen', async ({ store }) => {
    knownBug('BUG-07');
    await store.addToCart(P.bubbleBlasters.id);
    await store.openCart();
    const box = await store.id('cart-panel').boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.width).toBeLessThanOrEqual(375);
  });
});
