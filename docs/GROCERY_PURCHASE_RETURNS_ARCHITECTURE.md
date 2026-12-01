# Grocery Purchase Returns, Supplier Refunds & Product Replacement Architecture (G044)

## 1. Overview
G044 implements complete purchase return management (`PR-000001`) with independent document, physical dispatch, supplier acceptance, financial settlement, and replacement lifecycles.

## 2. Permanent Return Rules
1. Physical return and financial settlement are independent events.
2. Supplier acceptance must not be fabricated.
3. Original acquisitions remain immutable.
4. Refunds must not duplicate previously recognized credits.
5. Replacement promises do not create available inventory.
6. Replacement receipts require actual quantity and costing validation.
7. All mandatory effects of each posted business event are atomic.
8. Supplier return valuation and refund entitlement are separate concepts.
