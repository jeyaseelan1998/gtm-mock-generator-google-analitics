# Adding an "In Cart" Column Alongside "Purchased" in GA4

### IMC Learning Materials Checkout — GA4 Exploration Guide
*Prepared 6 August 2026*

---

## 1. The Problem

The current Exploration shows the **purchased** product. We want a second column showing the product that was **in the cart**.

The obstacle is that `item_name` is a **single item-scoped dimension**. It cannot be added to a table twice and filtered differently per column — Explorations have no per-column filters. So "purchased product" and "in-cart product" cannot both exist as text columns sourced from `item_name`.

The workaround is to **pivot**: put `Event name` in the Columns shelf. GA4 renders one column per event, and each cell shows that product's quantity at that funnel stage.

---

## 2. Why the Cart Side Doesn't Work Natively

The IMC dataLayer uses custom event names throughout:

| dataLayer event | GA4 standard name? |
|---|---|
| `view_add_learning_materials` | No — custom |
| `view_your_details` | No — custom |
| `view_survey_questions` | No — custom |
| `view_checkout_summary` | No — custom |
| `view_payment_details` | Renamed to `add_payment_info` in GTM* |
| `view_payment_success` | Renamed to `purchase` in GTM* |

\* **Verify this.** Check GA4 Realtime or the Events report to confirm the GTM tags actually rename these. If they pass through unrenamed, substitute the raw names everywhere below.

GA4 only populates the item-scoped metrics `Items added to cart`, `Items checked out`, and `Items viewed` when it receives the **standard** event names (`add_to_cart`, `begin_checkout`, `view_item`). Because the cart-stage events are custom, those metrics stay empty.

`purchase` **is** a recognised name — which is exactly why the purchased side already works.

---

## 3. Route A — Pivot on Event Name (works today, no re-instrumentation)

### Steps

1. **Explore → Free-form → Blank**

2. **Variables → Dimensions → `+`** — import:
   - `Item name`
   - `Event name`

3. **Variables → Metrics → `+`** — import:
   - `Item quantity`
   - `Items purchased` *(optional)*
   - `Item revenue` *(optional)*

4. **Tab Settings:**

   | Shelf | Value |
   |---|---|
   | Rows | `Item name` |
   | **Columns** | **`Event name`** ← the whole trick |
   | Values | `Item quantity` |
   | Show rows | `25` (default 10 truncates the 8 products + postage items) |

5. **Filters** → `Event name` · *matches regex* ·

   ```
   ^(view_checkout_summary|purchase)$
   ```

### Expected output

```
Item name                                  view_checkout_summary   purchase
IMC OTM Volume 1: Investment Environment            412                287
IMC OTM Volume 2: Investment Practice               388                301
Certificate in Impact Investing Bundle              145                 96
Certificate in Impact Investing Exam                203                178
```

### Two decisions in step 5

**Which event counts as "in cart".** `view_checkout_summary` is the best proxy — it's the last state before payment. Use `view_add_learning_materials` instead if you want top-of-funnel cart contents.

**Confirm the purchase event name.** Swap `purchase` for `view_payment_success` if GTM isn't renaming.

### Critical: use `Item quantity`, not `Event count`

`Event count` is **event-scoped**. Pairing it with an item-scoped dimension counts the whole event once per item in the cart, which inflates every number. `Item quantity` is item-scoped and reads `quantity` directly from `items[]`.

---

## 4. Route B — Native Metrics (the proper fix)

Add a second GA4 event tag in GTM firing **`add_to_cart`** (or `begin_checkout`) on the `view_checkout_summary` dataLayer trigger, passing the same `items[]` payload.

You then get a flat table with no pivot required:

| Item name | Items added to cart | Items purchased |
|---|---|---|
| IMC OTM Volume 1 | 412 | 287 |
| IMC OTM Volume 2 | 388 | 301 |

### Trade-offs

| Pro | Con |
|---|---|
| Clean two-metric table, one row per product | Extra event volume in the property |
| Unlocks GA4's built-in item-lifecycle reports | Keep the custom event too if existing funnels depend on it |
| No regex filter to maintain | Requires a GTM change + QA cycle |

---

## 5. What Is Not Possible

### One row per transaction showing both

If the requirement is *"cart contained X, purchased Y"* on a **single transaction-level row**, Explorations cannot do it. Two item-scoped dimensions sourced from different events cannot be cross-tabbed onto one row.

Options:

- **Custom event-scoped parameter** — send `cart_items` as a concatenated string (e.g. `"Volume 1|Volume 2"`), register it under Admin → Custom definitions → Custom dimensions. Counts against the 50 event-scoped dimension limit.
- **BigQuery export** — the only way to do a genuine per-transaction join across events.

### Cart-to-purchase ratio

Explorations cannot compute ratios between two metrics. Build that in **Looker Studio** with a calculated field if you need a live percentage.

---

## 6. Recommended Sequence

1. Verify the real GA4 event names in Realtime / DebugView.
2. Build **Route A** now — it answers the question immediately with zero engineering cost.
3. If the report becomes a standing dashboard, implement **Route B** so it survives on native metrics.
4. Only reach for `cart_items` or BigQuery if transaction-level pairing turns out to be the actual requirement.
