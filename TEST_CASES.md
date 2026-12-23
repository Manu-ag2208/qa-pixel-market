# Test cases: cart + coupon + checkout

**Precondition for every case:** reset the data with `POST /api/reset` and sign in as Ana Gomez (user 1).

**Data:** Hollow Lantern $19.99 (stock 25), Bubble Blasters $4.99 (stock 100), Quiet Orbit $100.00 (stock 5), Starlight Courier (stock 0).

**Auto** means that the case is covered in `tests/`. **Result** is the result on the current build.

## Happy path

| ID | Case | Steps | Expected | Auto | Result |
|---|---|---|---|---|---|
| TC-01 | Buy two games | Add Bubble Blasters and Cloud Atlas Run, enter a valid email, place the order | Confirmation with total $10.98, counter at 0, order listed in My orders | Yes | Pass |
| TC-02 | Buy with a coupon | Add 1 Bubble Blasters, apply `SAVE10` | Discount $0.50, total $4.49 | Yes | Pass |
| TC-03 | Coupon in lowercase | Apply `save10` | Accepted, same as `SAVE10` | Yes | Pass |
| TC-04 | Order data is stored correctly | Order 2 Hollow Lantern and read the order | Items, unit price, subtotal and total match the cart | Yes | Pass |
| TC-05 | Stock is reduced | Order 3 Hollow Lantern | Stock goes from 25 to 22 | Yes | **Fail** (BUG-03) |
| TC-06 | Discount with several products | 2 Hollow Lantern + 1 Quiet Orbit, apply `SAVE10` | Discount $14.00, total $125.98 | Yes | **Fail** (BUG-06) |

## Boundaries

| ID | Case | Input | Expected | Auto | Result |
|---|---|---|---|---|---|
| TC-07 | Minimum quantity | 1 | Accepted | Yes | Pass |
| TC-08 | Below the minimum | 0 | Rejected with 4xx | Yes | **Fail** (BUG-02) |
| TC-09 | Quantity equal to stock | 5 Quiet Orbit | Accepted | Yes | Pass |
| TC-10 | One above stock | 6 Quiet Orbit | Rejected with 4xx | Yes | **Fail** (BUG-04) |
| TC-11 | Above stock in two steps | 3 + 3 Quiet Orbit | Second add rejected | No | **Fail** (BUG-04) |
| TC-12 | Subtotal with 2 decimals | 3 Rust & Rivets | `$2.97` | Yes | **Fail** (BUG-17) |
| TC-13 | Smallest supported phone | 375px wide, open the cart | Panel fits the screen | Yes | **Fail** (BUG-07) |

## Negative cases

| ID | Case | Input | Expected | Auto | Result |
|---|---|---|---|---|---|
| TC-14 | Negative quantity | -1 | Rejected with 4xx | Yes | **Fail** (BUG-02) |
| TC-15 | Fractional quantity | 1.5 | Rejected with 4xx | Yes | **Fail** (BUG-02) |
| TC-16 | Non-numeric quantity | "abc" | Rejected with 400 | No | Pass |
| TC-17 | Out-of-stock game, UI | Starlight Courier | Button disabled | Yes | Pass |
| TC-18 | Out-of-stock game, API | Product 7 | Rejected with 4xx | Yes | **Fail** (BUG-08) |
| TC-19 | Expired coupon | `LAUNCH50` | Rejected, total unchanged | Yes | **Fail** (BUG-05) |
| TC-20 | Unknown coupon | `NOPE` | "Coupon not found", total unchanged | Yes | Pass |
| TC-21 | Checkout with an empty cart | Valid email | Rejected with 400 | Yes | Pass |
| TC-22 | Invalid email | empty, `abc`, `a@`, `@b.com` | "Invalid email", cart kept | Yes | Pass |
| TC-23 | Malformed email | `a@b`, `a b@c.com`, `a@@b.com` | "Invalid email" | Yes | **Fail** (BUG-16) |
| TC-24 | Remove an item | Remove the only item | Cart empty, counter at 0 | Yes | **Fail** (BUG-13) |
| TC-25 | Double-click on Place order | Valid cart and email | One order and its confirmation | No | **Fail** (BUG-18) |

## Regression suite

**On every PR** (about 30 seconds today):
- All the API tests. They are fast and stable, and they cover the rules that protect money, stock and privacy: quantities, coupons, totals, stock and order ownership.
- Three UI flows: buy, invalid email and apply a coupon. They prove that the page and the API work together.
- One check of the cart at 375px, because mobile layouts break without any error.

**Left out of the PR run:**
- Firefox, WebKit and Edge: run them nightly and before a release.
- Every invalid value through the UI. The API tests already cover the rule faster.
- Cosmetic checks such as BUG-19, which cost more to maintain than they return.
- Performance, which is out of scope here.
