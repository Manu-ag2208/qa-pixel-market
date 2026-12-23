# Data validation

Database: `data/store.db` (SQLite).

## Test data

Reset the data first (`npm run reset`, or `POST /api/reset`), then create these orders as Ana (user 1). Order 1 is part of the seed data.

| Order | Content | How |
|---|---|---|
| 2 | 3 Bubble Blasters + 2 Cloud Atlas Run | UI |
| 3 | 2 Hollow Lantern + 1 Quiet Orbit, coupon `SAVE10` | API |
| 4 | -3 Cloud Atlas Run | API |
| 5 | 1.5 Hollow Lantern | API |
| 6 | 0 Tiny Kingdoms | API |

## 1. Orders whose total does not equal SUM(quantity × unit_price) − discount

```sql
SELECT o.id,
       o.total AS stored_total,
       ROUND(COALESCE(SUM(oi.quantity * oi.unit_price), 0) - o.discount, 4) AS computed_total
FROM orders o
LEFT JOIN order_items oi ON oi.order_id = o.id
GROUP BY o.id
HAVING ABS(o.total - (COALESCE(SUM(oi.quantity * oi.unit_price), 0) - o.discount)) > 0.001;
```

| id | stored_total | computed_total |
|---|---|---|
| 5 | 29.99 | 29.985 |

Only order 5 differs, by half a cent of rounding. The cause is the fractional quantity (BUG-02): 1.5 × 19.99 = 29.985. With valid quantities the query returns no rows. The tolerance avoids false positives, because the amounts are stored as `REAL`.

**This query does not find the coupon bug.** It trusts the stored discount, and in BUG-06 the discount itself is wrong. This extra check does find it:

### 1b. Orders whose discount does not match the coupon percentage

```sql
SELECT o.id, o.coupon_code, o.subtotal,
       o.discount AS stored_discount,
       ROUND(o.subtotal * c.percent / 100.0, 2) AS expected_discount
FROM orders o
JOIN coupons c ON c.code = o.coupon_code
WHERE ABS(o.discount - o.subtotal * c.percent / 100.0) > 0.01;
```

| id | coupon_code | subtotal | stored_discount | expected_discount |
|---|---|---|---|---|
| 3 | SAVE10 | 139.98 | 4.0 | 14.0 |

## 2. Was the stock reduced correctly after an order in the UI?

The database only keeps the current stock, so I saved a copy before placing order 2:

```bash
sqlite3 data/store.db ".backup data/before.db"
```

Then, **right after placing order 2** and before creating any other order:

```sql
ATTACH 'data/before.db' AS before;

SELECT p.title,
       b.stock AS stock_before,
       SUM(oi.quantity) AS units_sold,
       b.stock - SUM(oi.quantity) AS expected_stock,
       p.stock AS actual_stock,
       CASE WHEN p.stock = b.stock - SUM(oi.quantity) THEN 'OK' ELSE 'MISMATCH' END AS result
FROM order_items oi
JOIN products p ON p.id = oi.product_id
JOIN before.products b ON b.id = p.id
WHERE oi.order_id = (SELECT MAX(id) FROM orders)
GROUP BY p.id;
```

| title | stock_before | units_sold | expected_stock | actual_stock | result |
|---|---|---|---|---|---|
| Bubble Blasters | 100 | 3 | 97 | 99 | MISMATCH |
| Cloud Atlas Run | 70 | 2 | 68 | 69 | MISMATCH |

Stock was **not** reduced correctly. It goes down by 1 per product, whatever the quantity (BUG-03).

**The timing matters.** Run for order 2 after order 4 exists, the same query reports Cloud Atlas Run as `OK`: order 4 takes one more unit, and the stock reaches 68 by coincidence.

## 3. Are there order items with a quantity ≤ 0?

```sql
SELECT oi.order_id, p.title, oi.quantity, oi.unit_price, o.total
FROM order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN products p ON p.id = oi.product_id
WHERE oi.quantity <= 0;
```

| order_id | title | quantity | unit_price | total |
|---|---|---|---|---|
| 4 | Cloud Atlas Run | -3 | 5.99 | -17.97 |
| 6 | Tiny Kingdoms | 0 | 9.99 | 0.0 |

Yes. The API accepts them and nothing in the database stops them (BUG-02). A `CHECK (quantity >= 1)` constraint would be a good second barrier. It would not stop the `1.5` in order 5, which SQLite stores as a real number even though the column is `INTEGER`.
