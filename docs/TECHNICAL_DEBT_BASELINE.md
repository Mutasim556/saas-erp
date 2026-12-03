# TypeScript and ESLint technical debt baseline

**2026-12-03.** The CODEX001 baseline and G064.2 rerun both recorded 272 TypeScript diagnostics and 406 ESLint errors plus 31 warnings. Checks used `tsc --noEmit --pretty false` and read-only `eslint . -f json`; the package lint script applies fixes and was bypassed.

## Triage

- Treat invalid component props, nullable accesses and incompatible data shapes as potential runtime issues when they touch enabled actions. Prioritize sales returns, POS, valuation, expenses and customer/supplier settlements. A TypeScript diagnostic alone does not prove incorrect accounting.
- Review shared DataTable inference and Inertia option mismatches before changing individual consumers. Fix unsafe types first where the values carry amounts, quantities, IDs or settlement state.
- Review React hooks for stale or inconsistent dialog, context and filter state. Unused variables and imports have lower first-pass priority. Assess formatting-only findings separately.
- The inventory below reports source diagnostics by file and rule/code. The area column groups files by their owning module or shared frontend. Risk prioritization uses the file's domain and rule, with confirmation deferred to the corrective task.

| Area | Source file | TypeScript codes | ESLint rules |
| --- | --- | --- | --- |
| Business | Modules/Business/resources/js/pages/Warehouses/Index.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 |  |
| Business | Modules/Business/vite.config.js |  | @typescript-eslint/no-unused-vars (error) ×6, no-undef (error) ×2 |
| Grocery | Modules/Grocery/resources/js/components/CustomerCollections/CollectionReceiptModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/CustomerCollections/CustomerCollectionForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/CustomerGroups/CustomerGroupForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/components/CustomerLedger/CustomerCollectionModal.tsx | TS2322 ×1, TS2561 ×1 | @typescript-eslint/no-explicit-any (error) ×10 |
| Grocery | Modules/Grocery/resources/js/components/CustomerLedger/CustomerLedgerModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×6 |
| Grocery | Modules/Grocery/resources/js/components/CustomerLedger/CustomerStatementModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×3, @typescript-eslint/no-unused-vars (error) ×2 |
| Grocery | Modules/Grocery/resources/js/components/CustomerOpeningBalances/CustomerOpeningBalanceForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/Customers/CustomerForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/damaged-stock/DamagedStockDetailsDialog.tsx | TS2322 ×4 | @typescript-eslint/no-explicit-any (error) ×5, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/expiry-write-offs/ExpiryWriteOffDetailsDialog.tsx | TS2322 ×4 | @typescript-eslint/no-explicit-any (error) ×5, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/Inventory/BatchForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/Inventory/OpeningStockForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/Inventory/StockTransferForm.tsx | TS2322 ×1 | @typescript-eslint/no-explicit-any (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/HeldSaleDeleteDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/HeldSalePreviewDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/components/pos/PosCartPanel.tsx |  | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×4 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSCartRepriceDialog.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/components/pos/POSCustomerFinancialModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×4, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSDiscountApprovalDialog.tsx | TS2322 ×1 | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/PosHeldSalesModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×6, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSLineDiscountDialog.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/components/pos/PosPaymentModal.tsx |  | @typescript-eslint/no-explicit-any (error) ×7, react-hooks/exhaustive-deps (warning) ×3 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSPriceDetailsDialog.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/components/pos/POSPriceOverrideDialog.tsx | TS2322 ×1 | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSSalesUnitDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/components/pos/POSTaxBreakdownDialog.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/components/pos/PosTypes.ts |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/pos/usePOSCart.ts | TS2339 ×2, TS2352 ×1 | @typescript-eslint/no-explicit-any (error) ×11, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×2 |
| Grocery | Modules/Grocery/resources/js/components/printing/DocumentPrintDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×4, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/sales/HeldSaleDetailsDialog.tsx | TS2322 ×5 | @typescript-eslint/no-explicit-any (error) ×4, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/sales/SalesInvoiceDetailsDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×13, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/sales/SalesPaymentDetailsDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/components/sales/SalesReturnDetailsDialog.tsx | TS2322 ×4 | @typescript-eslint/no-explicit-any (error) ×15, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/components/sales/SalesReturnPreviewDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/components/Suppliers/SupplierForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/components/Units/UnitConversionForm.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Attributes/Index.tsx | TS2322 ×2 |  |
| Grocery | Modules/Grocery/resources/js/pages/BarcodeLabels/Designer.tsx |  | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/BarcodeLabels/Index.tsx | TS2322 ×7, TS7006 ×2 | @typescript-eslint/no-explicit-any (error) ×6 |
| Grocery | Modules/Grocery/resources/js/pages/BarcodeLabels/Reports.tsx | TS2322 ×4 |  |
| Grocery | Modules/Grocery/resources/js/pages/Barcodes/Index.tsx | TS2322 ×2 |  |
| Grocery | Modules/Grocery/resources/js/pages/Batch/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×5, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Brands/Create.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Brands/Edit.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/CashRegisters/History.tsx | TS2741 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/CashRegisters/Index.tsx | TS2322 ×6 |  |
| Grocery | Modules/Grocery/resources/js/pages/CashRegisters/Movements.tsx | TS2741 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Categories/Create.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Categories/Edit.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/CurrentStock/Index.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 | @typescript-eslint/no-explicit-any (error) ×4 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCollections/Create.tsx |  | @typescript-eslint/no-explicit-any (error) ×6 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCollections/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×9 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCollections/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×4 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCollections/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCreditLimits/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×6 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerCreditLimits/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×4 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerGroups/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerGroups/Index.tsx | TS2322 ×2 | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerGroups/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×5 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerOpeningBalances/Create.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerOpeningBalances/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerOpeningBalances/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/CustomerOpeningBalances/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Customers/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Customers/Index.tsx | TS2322 ×2 | @typescript-eslint/no-explicit-any (error) ×9 |
| Grocery | Modules/Grocery/resources/js/pages/Customers/Ledger/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×16, @typescript-eslint/no-unused-vars (error) ×2, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Customers/Show.tsx | TS2345 ×2 | @typescript-eslint/no-explicit-any (error) ×5 |
| Grocery | Modules/Grocery/resources/js/pages/Customers/Statements/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×5 |
| Grocery | Modules/Grocery/resources/js/pages/DamagedStock/Create.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/DamagedStock/Index.tsx | TS2322 ×6 | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Dashboard/Index.tsx |  | @typescript-eslint/no-unused-vars (error) ×5 |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/Categories.tsx | TS2322 ×6, TS2741 ×1 | @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/Create.tsx | TS2322 ×1 | @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/DailyRegister.tsx | TS2322 ×6, TS2741 ×1 | @typescript-eslint/no-unused-vars (error) ×5 |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/Index.tsx | TS2322 ×6, TS2741 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/Reports.tsx | TS2322 ×6 |  |
| Grocery | Modules/Grocery/resources/js/pages/Expenses/Templates.tsx | TS2322 ×4 |  |
| Grocery | Modules/Grocery/resources/js/pages/ExpiryWriteOffs/Create.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/ExpiryWriteOffs/Index.tsx | TS2322 ×6 | @typescript-eslint/no-explicit-any (error) ×1, @typescript-eslint/no-unused-vars (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/HeldSales/Index.tsx | TS2304 ×5, TS2561 ×2 | @typescript-eslint/no-explicit-any (error) ×4, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/InTransit/Index.tsx | TS18046 ×1, TS2322 ×6, TS7006 ×1 | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Inventory/Balances.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Inventory/Movements.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Inventory/Reconciliation.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/LowStock/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×6, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/OpeningStock/Index.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Pos/Index.tsx | TS2339 ×1, TS2367 ×1 | @typescript-eslint/no-explicit-any (error) ×6, react-hooks/exhaustive-deps (warning) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Products/Create.tsx | TS2344 ×1 | @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Products/Edit.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Products/Index.tsx | TS2322 ×2 |  |
| Grocery | Modules/Grocery/resources/js/pages/Products/Show.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Purchases/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Purchases/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Purchases/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Reorder/Create.tsx | TS2322 ×2 | @typescript-eslint/no-unused-vars (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Reorder/Index.tsx | TS2322 ×7, TS7006 ×2 | @typescript-eslint/no-explicit-any (error) ×6 |
| Grocery | Modules/Grocery/resources/js/pages/Reorder/Reports.tsx | TS2322 ×6 | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Repacking/Create.tsx |  | @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Repacking/Index.tsx | TS2322 ×7, TS7006 ×2 | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/Repacking/RepackingDetailsDialog.tsx | TS2322 ×1 | @typescript-eslint/no-explicit-any (error) ×5, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Repacking/RepackingTemplatesDialog.tsx | TS2322 ×4 | @typescript-eslint/no-explicit-any (error) ×3, @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Repacking/Reports.tsx | TS2322 ×6 |  |
| Grocery | Modules/Grocery/resources/js/pages/SalesInvoices/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/SalesPayments/Index.tsx | TS2322 ×6, TS2741 ×1 | @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/SalesPayments/Reports.tsx | TS2322 ×6 |  |
| Grocery | Modules/Grocery/resources/js/pages/SalesReturns/Create.tsx |  | @typescript-eslint/no-explicit-any (error) ×14, @typescript-eslint/no-unused-vars (error) ×3, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/SalesReturns/Index.tsx | TS2322 ×6 | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Settings/Payments/Index.tsx | TS2322 ×6, TS2345 ×3, TS2769 ×2, TS7006 ×4 | @typescript-eslint/no-explicit-any (error) ×11, react-hooks/exhaustive-deps (warning) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/Settings/Printing/Index.tsx | TS2322 ×4 | @typescript-eslint/no-explicit-any (error) ×7 |
| Grocery | Modules/Grocery/resources/js/pages/Settings/Tax/Index.tsx | TS2322 ×6, TS2769 ×1 | react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/StockAdjustments/Create.tsx |  | react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/StockAdjustments/Index.tsx | TS18046 ×1, TS2322 ×6, TS7006 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/StockCounts/Count.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/StockCounts/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×4, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/StockLedger/Index.tsx | TS18046 ×1, TS2322 ×1, TS7006 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/StockSafety/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×2, @typescript-eslint/no-unused-vars (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/StockTransfers/Create.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/StockTransfers/Edit.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/StockTransfers/Index.tsx | TS2322 ×1, TS2561 ×1 | @typescript-eslint/no-explicit-any (error) ×7, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Subcategories/Create.tsx | TS2344 ×1, TS2345 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Subcategories/Edit.tsx | TS2344 ×1, TS2345 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/SupplierOpeningBalance/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/SupplierOpeningBalance/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Suppliers/Edit.tsx |  | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/Suppliers/Index.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Suppliers/Show.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/resources/js/pages/UnitConversions/Index.tsx | TS2322 ×2 |  |
| Grocery | Modules/Grocery/resources/js/pages/Units/Create.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Units/Edit.tsx | TS2344 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Units/Index.tsx | TS2322 ×2 |  |
| Grocery | Modules/Grocery/resources/js/pages/Units/Show.tsx | TS2322 ×1 |  |
| Grocery | Modules/Grocery/resources/js/pages/Valuation/Index.tsx | TS18046 ×1, TS2322 ×1, TS2741 ×2, TS7006 ×1 | @typescript-eslint/no-explicit-any (error) ×7 |
| Grocery | Modules/Grocery/resources/js/pages/Wastage/Index.tsx | TS2322 ×7, TS7006 ×2 | @typescript-eslint/no-explicit-any (error) ×3 |
| Grocery | Modules/Grocery/resources/js/pages/Wastage/WastageDetailsDialog.tsx | TS2322 ×1 | @typescript-eslint/no-explicit-any (error) ×5, @typescript-eslint/no-unused-vars (error) ×1, react-hooks/exhaustive-deps (warning) ×1 |
| Grocery | Modules/Grocery/resources/js/pages/Wastage/WasteReasonsDialog.tsx |  | @typescript-eslint/no-explicit-any (error) ×2 |
| Grocery | Modules/Grocery/vite.config.js |  | @typescript-eslint/no-unused-vars (error) ×6, no-undef (error) ×2 |
| Shared / tooling | resources/js/components/app-sidebar.tsx |  | @typescript-eslint/no-unused-vars (error) ×1 |
| Shared / tooling | resources/js/components/data-table/DataTable.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Shared / tooling | resources/js/components/data-table/DataTableToolbar.tsx |  | @typescript-eslint/no-explicit-any (error) ×1 |
| Shared / tooling | resources/js/components/FinancialWorkspaceDialog.tsx |  | @typescript-eslint/no-unused-vars (error) ×1 |
| Shared / tooling | resources/js/components/MetricCard.tsx |  | react-hooks/exhaustive-deps (warning) ×1 |
| Shared / tooling | resources/js/components/password-input.tsx |  | @typescript-eslint/no-empty-object-type (error) ×1 |
| Shared / tooling | resources/js/pages/auth/login.tsx | TS2344 ×1 |  |
| Shared / tooling | resources/js/pages/auth/register.tsx | TS2344 ×1 |  |
| Shared / tooling | resources/js/pages/auth/reset-password.tsx | TS2344 ×1 |  |
| Shared / tooling | resources/js/pages/welcome.tsx | TS2322 ×1 |  |
| Shared / tooling | scripts/inv_audit002.mjs |  | no-undef (error) ×1 |
| Shared / tooling | vite-module-loader.js |  | @typescript-eslint/no-unused-vars (error) ×1, no-undef (error) ×2 |
