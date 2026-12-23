# Bug reports: Pixel Market

**19 defects: 3 Critical, 4 High, 9 Medium, 3 Low**, ordered by severity.

**Release recommendation: no-go** until BUG-01 to BUG-07 are fixed. They leak customer data, lose money or stop mobile customers from buying.

**Test environment**
- **BUG-01 to BUG-13:** reproduced by hand in Chrome 158 (158.0.8127.108) on macOS, and with curl.
- **BUG-14 to BUG-19:** found and checked with automated runs in Chrome 159 (headless, Linux), 1280×800 unless noted, and with curl.
- API: `http://localhost:3000`.
- Every report starts from a clean state: `curl -X POST localhost:3000/api/reset`.
- Test names refer to `tests/`. Run `npm run test:strict` there to see them fail.

| ID | Title | Severity |
|---|---|---|
| BUG-01 | Any user can read another user's order by ID | Critical |
| BUG-02 | Zero, negative and fractional quantities are accepted and can be ordered | Critical |
| BUG-03 | Checkout reduces stock by 1 per product, not by the quantity | Critical |
| BUG-04 | Customers can order more units than the available stock | High |
| BUG-05 | Expired coupon `LAUNCH50` is accepted | High |
| BUG-06 | Coupon discount only applies to the first product in the cart | High |
| BUG-07 | Cart panel is cut off on mobile | High |
| BUG-08 | Out-of-stock games can be added to the cart through the API | Medium |
| BUG-09 | Pagination repeats a product on the next page | Medium |
| BUG-10 | Search is case-sensitive | Medium |
| BUG-11 | Price sorting is alphabetical, not numeric | Medium |
| BUG-12 | Invalid input returns 500 with a stack trace | Medium |
| BUG-13 | Cart counter does not update after removing an item | Medium |
| BUG-14 | Open orders panel keeps the previous user's orders | Medium |
| BUG-15 | Order times are shown in UTC as if they were local time | Medium |
| BUG-16 | Checkout accepts malformed email addresses | Medium |
| BUG-17 | Cart subtotal is not formatted with 2 decimals | Low |
| BUG-18 | Double-clicking "Place order" shows an error for a successful order | Low |
| BUG-19 | "Coupon applied" message stays after checkout or a user switch | Low |

---

## BUG-01: Any user can read another user's order by ID
- **Severity:** Critical. It exposes customers' emails and purchases, and order IDs are sequential, so they are easy to guess.
- **Environment:** API

**Steps to reproduce**
1. As Ana (user 1), request order 1, which belongs to Ben (user 2):
   `curl -H "X-User-Id: 1" localhost:3000/api/orders/1`

**Expected:** `403` or `404`. Users can see only their own orders, in the list and by ID.
**Actual:** `200` with Ben's full order, including `"email":"ben@example.com"` and the items. The list endpoint `/api/orders` filters correctly.
**Evidence:** curl above; test `a user cannot read another user's order by ID`

## BUG-02: Zero, negative and fractional quantities are accepted and can be ordered
- **Severity:** Critical. It creates orders with a negative total, which corrupts revenue data and could become a payout.
- **Environment:** Chrome 158 on macOS, and API (`POST` and `PATCH /api/cart/items`)

**Steps to reproduce**
1. Add "Cloud Atlas Run" ($5.99) to the cart and open the cart.
2. Change the quantity to `-3` and press Tab.
3. Enter `a@b.com` and click **Place order**.

**Expected:** The quantity is rejected with a clear message. Only whole numbers ≥ 1 are valid.
**Actual:** The order is placed: "Order #2 placed! Total $-17.97". Quantities `0` and `1.5` are also accepted and can be ordered. Clearing the quantity field sets it to 0.
**Evidence:** `evidence/bug-02-negative-order.png`; `SQL.md` question 3; tests `rejects 0 / -1 / 1.5 when adding` and `when updating`

## BUG-03: Checkout reduces stock by 1 per product, not by the quantity
- **Severity:** Critical. Stock is wrong after every multi-unit order, so the store sells units it does not have.
- **Environment:** Chrome 158 on macOS, API and database

**Steps to reproduce**
1. Check the stock of product 1: `curl localhost:3000/api/products/1` returns `"stock":25`.
2. Add 3 units: `curl -X POST -H "X-User-Id: 1" -H "Content-Type: application/json" -d '{"productId":1,"quantity":3}' localhost:3000/api/cart/items`
3. Check out: `curl -X POST -H "X-User-Id: 1" -H "Content-Type: application/json" -d '{"email":"a@b.com"}' localhost:3000/api/checkout`
4. Check the stock again.

**Expected:** Stock is 22.
**Actual:** Stock is 24. Orders with 1 unit look correct, which hides the bug.
**Evidence:** `SQL.md` question 2; test `reduces stock by the quantity purchased`

## BUG-04: Customers can order more units than the available stock
- **Severity:** High. The store takes orders it cannot fulfil, which leads to refunds and support work.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Go to page 2 and add "Quiet Orbit" (stock 5) to the cart.
2. Open the cart, change the quantity to `999` and press Tab.
3. Enter `a@b.com` and click **Place order**.

**Expected:** The quantity is rejected because it exceeds the stock, in the cart and again at checkout.
**Actual:** The cart accepts 999 units and the order is placed for $99900.00. Adding 3 units twice also passes the limit (6 of 5).
**Evidence:** test `rejects a quantity above the stock`

## BUG-05: Expired coupon `LAUNCH50` is accepted
- **Severity:** High. Anyone who still has the code gets a 50% discount.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Add "Hollow Lantern" ($19.99) to the cart and open the cart.
2. Enter `LAUNCH50` and click **Apply**.

**Expected:** The coupon is rejected as expired. It expired on 2026-10-31.
**Actual:** "Coupon LAUNCH50 applied", with a discount of $9.99 and a total of $10.00. Tested on 2026-12-22.
**Evidence:** test `expired coupon is rejected`
**Note for the developer:** `coupons.expires_at` is stored as `DD/MM/YYYY` text (`31/10/2026`), which does not sort or compare as a date. It may be related.

## BUG-06: Coupon discount only applies to the first product in the cart
- **Severity:** High. Customers with more than one product are charged too much, and the coupon looks broken.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Add 2 units of "Hollow Lantern" ($19.99) and then 1 unit of "Quiet Orbit" ($100.00). The subtotal is $139.98.
2. Apply `SAVE10`.

**Expected:** Discount $14.00, total $125.98.
**Actual:** Discount $4.00, total $135.98. That is 10% of the first line only ($39.98), so the discount also changes with the order in which products were added.
**Evidence:** `SQL.md` extra check 1b; test `discount applies to the whole subtotal`

## BUG-07: Cart panel is cut off on mobile
- **Severity:** High. Customers on a phone cannot see which games are in the cart or read most of the form.
- **Environment:** Chrome 158 on macOS, 375px wide viewport (also checked at 390px in headless Chrome)

**Steps to reproduce**
1. Set the viewport to 375×667.
2. Add any game and open the cart.

**Expected:** The panel fits the screen. Viewports from 375px wide are supported.
**Actual:** The panel is always 520px wide and starts 145px off the left edge. Game names, total labels and the start of the coupon and email fields are hidden, and the page cannot be scrolled to reach them. The header is also partly covered.
**Evidence:** `evidence/bug-07-mobile-cart.png`; test `the cart panel fits the screen`

## BUG-08: Out-of-stock games can be added to the cart through the API
- **Severity:** Medium. It breaks a stated rule, but the UI button is disabled and checkout still blocks the purchase.
- **Environment:** API

**Steps to reproduce**
1. Add product 7, "Starlight Courier" (stock 0): `curl -i -X POST -H "X-User-Id: 1" -H "Content-Type: application/json" -d '{"productId":7,"quantity":1}' localhost:3000/api/cart/items`

**Expected:** `4xx` with an out-of-stock message.
**Actual:** `201`, and the game is in the cart. Checkout then returns `409` "Starlight Courier is out of stock".
**Evidence:** curl above; test `rejects an out-of-stock game`

## BUG-09: Pagination repeats a product on the next page
- **Severity:** Medium. The catalog looks unreliable, but every product can still be found.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Open the store with the default sorting (Title A–Z). The last game on page 1 is "Mushroom Mayhem".
2. Click **Next**.

**Expected:** Every product appears exactly once across the pages.
**Actual:** "Mushroom Mayhem" is also the first game on page 2. The same overlap between pages 1 and 2 happens with every sort option.
**Evidence:** test `every product appears exactly once across the pages`

## BUG-10: Search is case-sensitive
- **Severity:** Medium. Most people type in lowercase, so they are told that games do not exist.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Type `neon` in the search box.

**Expected:** "Neon Drift" is listed. Search is case-insensitive for title and developer.
**Actual:** "No games found." Typing `Neon` finds it. Developers behave the same way: `velocity` finds nothing and `Velocity` works.
**Evidence:** test `search is case-insensitive`

## BUG-11: Price sorting is alphabetical, not numeric
- **Severity:** Medium. The sort gives misleading results, but it does not block a purchase.
- **Environment:** Chrome 158 on macOS, and API

**Steps to reproduce**
1. Select **Price: low to high**.

**Expected:** $0.99, $4.99, $5.99, $7.49, $9.99, $12.49…
**Actual:** $0.99, $100.00, $12.49, $14.99, $19.99, $19.99… **Price: high to low** is wrong in the same way and starts with $9.99.
**Evidence:** `evidence/bug-11-price-sort.png`; test `price sorting is numeric`

## BUG-12: Invalid input returns 500 with a stack trace
- **Severity:** Medium. It reveals file paths and code structure to an attacker, but it exposes no customer data.
- **Environment:** API

**Steps to reproduce**
1. Send malformed JSON: `curl -i -X POST -H "X-User-Id: 1" -H "Content-Type: application/json" -d '{bad' localhost:3000/api/cart/items`
2. With an item in the cart, check out with a null email: `curl -i -X POST -H "X-User-Id: 1" -H "Content-Type: application/json" -d '{"email":null}' localhost:3000/api/checkout`

**Expected:** `400` with a clear message and no internal details.
**Actual:** Both return `500` with a `stack` field that contains the server's file path and line numbers.
**Evidence:** curls above; test `malformed JSON returns 4xx without internal details`

## BUG-13: Cart counter does not update after removing an item
- **Severity:** Medium. The header shows wrong information in the main flow until the cart is refreshed.
- **Environment:** Chrome 158 on macOS

**Steps to reproduce**
1. Add 3 units of "Bubble Blasters" and 1 of "Cloud Atlas Run". The counter shows 4.
2. Open the cart and remove "Bubble Blasters".

**Expected:** The counter shows 1.
**Actual:** The counter still shows 4. It is corrected after reopening the cart or reloading the page.
**Evidence:** `evidence/bug-13-cart-counter.png`; test `the cart counter updates after removing an item`

## BUG-14: Open orders panel keeps the previous user's orders
- **Severity:** Medium. One user's orders are shown under another user's name, until the panel is reopened.
- **Environment:** Chrome 159, 1280×800

**Steps to reproduce**
1. Select "Ben Carter" and click **My orders**. Order #1 is listed.
2. With the panel open, switch to "Ana Gomez".

**Expected:** The panel refreshes and shows "No orders yet."
**Actual:** Ben's order #1 is still listed while the page says "Signed in as Ana Gomez".
**Evidence:** `evidence/bug-14-orders-panel.png`; test `switching users refreshes the open orders panel`

## BUG-15: Order times are shown in UTC as if they were local time
- **Severity:** Medium. Customers outside UTC see the wrong time, and sometimes the wrong day.
- **Environment:** Chrome 159, 1280×800, time zone America/Bogota (UTC-5)

**Steps to reproduce**
1. In Bogota, place an order at 10:14:44 PM on December 22.
2. Click **My orders**.

**Expected:** 12/22/2026 10:14:44 PM.
**Actual:** 12/23/2026 3:14:44 AM. The API returns `created_at` in UTC without a time zone, and the page reads it as local time.
**Evidence:** test `order dates are shown in local time`

## BUG-16: Checkout accepts malformed email addresses
- **Severity:** Medium. The customer never gets the receipt, and the order keeps an unusable contact.
- **Environment:** Chrome 159, 1280×800, and API

**Steps to reproduce**
1. Add any game and open the cart.
2. Enter `a b@c.com` and click **Place order**.

**Expected:** "Invalid email".
**Actual:** The order is placed. `a@b` and `a@@b.com` are also accepted. `abc`, `a@` and `@b.com` are rejected correctly.
**Evidence:** tests `rejects the malformed email …`
**Note:** `a@b` has no domain extension. It is technically possible on internal networks, so the team should confirm the rule for that case.

## BUG-17: Cart subtotal is not formatted with 2 decimals
- **Severity:** Low. It is a display problem, and the total below it is correct.
- **Environment:** Chrome 159, 1280×800

**Steps to reproduce**
1. Go to page 2 and add 3 units of "Rust & Rivets" ($0.99).
2. Open the cart.

**Expected:** Subtotal `$2.97`.
**Actual:** Subtotal `$2.9699999999999998`. With one "Quiet Orbit" it shows `$100` instead of `$100.00`.
**Evidence:** `evidence/bug-17-subtotal.png`; test `the subtotal always has 2 decimals`

## BUG-18: Double-clicking "Place order" shows an error for a successful order
- **Severity:** Low. Only one order is created, but the customer may think it failed and buy again.
- **Environment:** Chrome 159, 1280×800

**Steps to reproduce**
1. Add a game, open the cart and enter a valid email.
2. Double-click **Place order**.

**Expected:** One order and its confirmation. The button should be disabled while the request is running.
**Actual:** One order is created, but the message is the error "Cart is empty".
**Evidence:** manual check; confirm the order in **My orders**

## BUG-19: "Coupon applied" message stays after checkout or a user switch
- **Severity:** Low. The totals are correct and only the message is misleading.
- **Environment:** Chrome 159, 1280×800

**Steps to reproduce**
1. Add a game, open the cart and apply `SAVE10`.
2. Place the order, or switch to another user.

**Expected:** The message and the coupon field are cleared, because the new cart has no coupon.
**Actual:** "Coupon SAVE10 applied" is still shown, with a discount of $0.00.
**Evidence:** manual check

---

## Questions for the team (not reported as bugs)

- `GET /api/products` accepts invalid parameters such as `page=-1` or `sort=foo` and returns defaults with `200`. "Invalid input returns 4xx" suggests they should be rejected. Is the fallback intended?
- A 50% discount on $19.99 is $9.995. The app rounds the discount down to $9.99, so the customer pays $10.00 instead of $9.99. What is the expected rounding rule?
- `POST /api/cart/items` treats a missing `quantity` as 1. Is that intended?

## Not covered

- Firefox, Safari and Edge.
- Two customers buying the last unit at exactly the same time.
