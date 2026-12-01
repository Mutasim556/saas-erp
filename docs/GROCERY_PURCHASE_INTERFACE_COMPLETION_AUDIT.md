# Grocery Purchase Interface Completion Audit (G045.5)

## 1. Root Causes Resolved
1. **New Purchase Placeholder & Missing Workflow (`Purchases/Create.tsx`):** Replaced the outdated G038 placeholder (`"Invoice line items will be enabled in G038"`) and basic 3-field form with the complete purchasing workflow:
   - Complete Purchase Header (Supplier, Purchasing Shop, Receiving Warehouse, Invoice Date, Due Date, Supplier Invoice #, Payment Arrangement, Notes).
   - Searchable Product/Variant Selector + Purchase Unit (`variant_unit_id`) selector with live converted base-quantity preview and `PurchaseConversionCalculatorDialog`.
   - Line Discounts (`none`, `fixed`, `percentage`, `per_unit`), Bonus Quantities, and Batch/Expiry inputs.
   - Invoice-Level Discounts, Configurable Tax (`exclusive`/`inclusive`, `rate %`, `recoverable`/`nonrecoverable`/`exempt`), and Add/Remove Acquisition Expenses (`supplier_billed`/`third_party`/`internal`, `capitalizable`/`operating`).
   - Live `PurchaseLandedCostSummary` panel.
2. **Purchase Details Posting Integration (`Purchases/Show.tsx`):** Mounted `PurchasePostingReviewDialog` for draft invoices so drafts can be reviewed and atomically posted directly from Purchase Details.
3. **Sidebar `Dashboard` Active-State Fix (`resources/js/components/app-sidebar.tsx`):** Updated `isRouteMatch()` to require exact match for `/`, `/dashboard`, and `/grocery`, preventing `Dashboard` from highlighting on `/grocery/purchases/create`.
