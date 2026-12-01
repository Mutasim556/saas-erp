# Grocery Purchase Stock Integration & Atomic Purchase Posting Architecture (G040)

## 1. Overview
G040 connects the G037–G039 Purchase Invoice architecture with G026 (`InventoryService`), G028 (`BatchService`), G029 (`ExpiryTrackingService`), G032 (`InventoryValuationService`), G034 (`LowStockMonitoringService`), G036 (`SupplierOpeningBalanceService` / supplier account transactions), and G021/G022 (`PricingService`) inside a single atomic database transaction.

## 2. Supported Initial Scope & Blocked Scenarios
- **Supported:** Direct purchase, full `credit` settlement arrangement, BDT currency, one supplier, one authorized receiving warehouse, complete accepted quantities matching billed quantities, current (non-stale) conversion snapshots, complete acquisition costs, and complete required batch/expiry metadata.
- **Blocked:** Cash/partial settlement without G042 payment architecture, supplier advance application, unallocated expenses/taxes/discounts (G041), receiving discrepancies (G045), incomplete batch allocations, or stale conversion snapshots.

## 3. Atomic Posting Sequence (`PurchasePostingService`)
1. Lock `PurchaseInvoice` (`lockForUpdate()`), verify `business_id`, `document_version`, and `posting_idempotency_key`.
2. Revalidate supplier, warehouse, items, `PurchaseConversionService::getFinalizedConversionSummary()`, batch/expiry, and credit settlement eligibility.
3. Post physical stock movements via `InventoryService` (`purchase_receipt` movement type).
4. Post batch allocations and valuation layers/MWA updates via `BatchService` and `InventoryValuationService`.
5. Post immutable supplier payable obligation via supplier account transaction.
6. Mark `PurchaseInvoice` as `posted` with `posted_at`, `posted_by`, `received_at`, and `posting_reference`.
7. After commit (`DB::afterCommit`), trigger `LowStockMonitoringService` and `PricingService` evaluations.

## 4. Permanent Architecture Rules
1. Only authorized posted purchases may create physical purchase receipt movements.
2. Mandatory physical, batch, acquisition valuation and supplier financial effects must commit atomically.
3. Supplier-invoiced quantities and actually accepted quantities remain traceable.
4. Every acquisition retains its actual receipt-specific purchase cost.
5. The same manufacturer batch may contain multiple independent acquisition costs.
6. Posted purchase conversion snapshots and acquisition amounts remain immutable.
7. A purchase may not post when mandatory financial effects are unsupported.
8. Draft purchases do not alter inventory or supplier financial balances.
9. Duplicate posting must never duplicate stock, valuation or supplier obligations.
10. Dynamic selling price evaluation must use genuine applicable committed acquisition changes.
11. Low-stock alerts resolve only from actual eligible inventory recovery.
12. Purchase returns and corrections must preserve original posted history.
