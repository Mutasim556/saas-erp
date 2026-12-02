# Grocery Dynamic Purchase-Based Pricing Architecture (G016 / G021 / G057)

> **Status:** Implemented for G021 (Business Pricing), G022 (Shop Pricing), and G057 (POS Retail, Wholesale & Dynamic Selling Price Management). Cost basis is provided by `InventoryPricingCostProvider` backed by `InventoryValuationBalance`, `InventoryCostLayer`, and posted `PurchaseInvoiceItem` records.

## 1. Permanent Dynamic Purchase Cost Requirement
- Purchase prices are transaction-specific and may change for every purchase (different dates, suppliers, quantities, units, discounts, and landed expenses).
- The product master must never rely on a single fixed purchase price as the authoritative historical or inventory cost.
- Every posted purchase line must preserve: `product_id`/`variant_id`, `supplier_id`, `business_id`, `location_id`, `purchase_date`, `purchase_quantity`, `purchase_unit_id`, `conversion_ratio_snapshot`, `base_quantity`, `unit_price`, `discount`, `tax`, `allocated_expenses`, `effective_landed_cost`, and `cost_per_base_unit` using exact `DECIMAL` arithmetic (BDT).

## 2. Future Selling Price Methods & Formulas
- Supported methods: Manual, Cost + Fixed Profit, Cost + Markup %, Target Gross Margin %, Batch-specific.
- **Markup-based price**: `Selling price = Cost × (1 + Markup % / 100)`
- **Margin-based price**: `Selling price = Cost / (1 - Margin % / 100)` (target gross margin must be `< 100%`).
- **Default cost basis**: Weighted average landed inventory cost.

## 3. Price Change & Historical Snapshot Rules
- Only posted/finalized purchases affect live cost and suggested selling prices.
- Historical sales must retain their original selling price and cost snapshot and must never be recalculated using future purchase prices.
