# Grocery Supplier Interface Completion Audit (G045.6)

## 1. Root Causes Resolved
1. **Supplier Creation Form (`Suppliers/Create.tsx`):** Added `Supplier Type` (`supplier_type_id`), `Preferred Supplier` (`is_preferred`) toggle, and conditional `Credit Period (Days)` & `Agreed Credit Limit (BDT)` fields alongside Contact & Address sections.
2. **Supplier Demo Data (`GroceryPurchaseSupplierDemoSeeder.php`):** Seeded 5 `SupplierType`s (`DIST`, `WHOL`, `MFG`, `IMP`, `FARM`), updated all 15 suppliers (`SUP-DEMO-01`–`15`) with varied payment/credit terms (`credit`, `cash_and_credit`, `cash`, `advance`), 6 preferred suppliers, and 90 `SupplierProduct` mappings across existing `Sumit Mart` variants.
3. **Sidebar Single-Leaf Highlighting (`resources/js/components/app-sidebar.tsx`):** Updated `AppSidebar` to compute a single canonical `globalActiveGroupKey` and `globalBestHref` across all groups, preventing `Purchases -> Suppliers` and `Relationships -> Suppliers -> Supplier List` from highlighting simultaneously.
