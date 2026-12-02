# Grocery POS Layout Architecture (G060.1)

## Root Cause Corrected
Previously, `<aside>` in `Modules/Grocery/resources/js/components/pos/PosCartPanel.tsx` was a direct child of `<div className="grid min-h-0 flex-1 lg:grid-cols-12">` in `Pos/Index.tsx` without `min-h-0`, `h-full`, or `overflow-hidden`. Because CSS Grid items default to `min-height: auto`, adding cart items expanded `<aside>` vertically past `100dvh`, causing the root `h-dvh overflow-hidden` container to clip the financial summary and action buttons outside the viewport.

## Corrected Viewport & Panel Hierarchy
```
PosRoot (flex h-dvh flex-col overflow-hidden)
├── PosHeader (shrink-0)
└── POSWorkspace (grid min-h-0 flex-1 overflow-hidden lg:grid-cols-12)
    ├── ProductCatalogPanel (<section> flex min-h-0 min-w-0 flex-col overflow-hidden lg:col-span-7)
    │   ├── Fixed Search, Barcode, View Density & Availability Filter Toolbar (shrink-0)
    │   ├── Independently Scrollable Catalog Grid/List (erp-scroll-region min-h-0 flex-1 overflow-y-auto)
    │   └── Server-Side Pagination Footer (shrink-0)
    └── ShoppingCartPanel (<aside> flex h-full min-h-0 min-w-0 flex-col overflow-hidden lg:static lg:col-span-5)
        ├── Fixed Unified Customer Combobox, Financial Strip & Segmented Pricing Mode (shrink-0)
        ├── Independently Scrollable Cart Product Rows (erp-scroll-region min-h-0 flex-1 overflow-y-auto)
        └── Permanent Checkout Footer (shrink-0, data-pos-cart-footer="true")
            ├── Collapsible Note & Invoice Discount Bar
            ├── 4 Compact UI011 Gradient KPI Cards (min-h-[44px])
            ├── Final Draft Payable Gradient Card (min-h-[54px], data-pos-final-payable="true")
            └── Action Buttons (Save Draft/Update, Preview, Clear, Hold, Checkout)
```

## Key Design Improvements
1. **Unified Customer Combobox:** Consolidated separate search input and dropdown into one searchable combobox supporting EN/BN name, code, BD phone normalization, Walk-in, and Quick Add.
2. **Compact Customer Financial Strip:** Displays `Prev Due · আগের বাকি`, `Advance · অগ্রিম`, and `Account` modal trigger in a single compact row.
3. **Compact Segmented Pricing Mode:** `Auto · স্বয়ংক্রিয়`, `Retail · খুচরা`, and `Wholesale · পাইকারি` in one segmented bar.
4. **Compact Cart Rows & Organized Actions:** Direct `- / qty / +`, Discount (`%`), and Remove (`Trash2`) actions plus a `MoreHorizontal` `DropdownMenu` for Change Sales Unit, Price & Tax Details, Override Price, and Line Note. Rows wrap cleanly on narrow viewports (`1024px` 40% pane, `390px` mobile).
5. **Catalog Density & Availability Filters:** `Comfortable Grid`, `Compact Grid`, and `Compact List` (`PosProductTable`), plus `All`, `Available for Sale`, `Out of Stock`, `Price Not Configured`, and `Stock Not Initialized` filters and `Available First` sorting.
6. **Standardized 2-Decimal BDT Formatting:** `formatBdt()` / `formatBdtNumber()` in `PosTypes.ts` standardize displayed currency totals to 2 decimal places (`৳258.90`, `৳630.00`).
