# Grocery Product Management Architecture (G017)

## 1. Database Schema
- `grocery_products`: Business-scoped (`business_id`), `category_id`, optional `subcategory_id` & `brand_id`, `code` (`PRD-0001`), `slug`, `product_type` (`loose` | `packaged`), `base_unit_id`, optional `net_content_quantity` & `net_content_unit_id`, `track_batches`, `track_expiry`, `image`, `description`, `status` (`active` | `inactive` | `archived`), soft deletes.
- `grocery_product_units`: Product-specific purchase & sales unit configurations (`1 configured unit = numerator / denominator base units`), `is_purchase_unit`, `is_sales_unit`, `is_default_purchase_unit`, `is_default_sales_unit`.

## 2. Dynamic Pricing & Inventory Separation
- `grocery_products` intentionally has **no** `shop_id`, `warehouse_id`, `stock`, or fixed `purchase_price`/`selling_price` columns.
- Purchase costs and selling prices will be driven by transaction-specific purchase costing in future modules.

## 3. Future Extensions
- **G018 (Product Variants)**: Variants will reference `product_id` and optionally override `base_unit_id` and `grocery_product_units`.
- **G019 (SKU & Barcodes)**: Will extend `PRD-XXXX` with variant-level SKU/barcode generation.
