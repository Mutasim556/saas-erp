# Grocery POS Previous Due Allocation Architecture (G063)

## Dual-Mode Previous Due Settlement
When `V + C > 0` (`advance_applied_to_previous + payment_allocated_to_previous > 0`):
1. **Oldest-First Automatic Allocation:** Locks open/partially settled `CustomerReceivableObligation` rows ordered by `due_date ASC NULLS LAST, id ASC` (`lockForUpdate()`) and settles them sequentially.
2. **Manual Obligation Allocation:** Validates `manual_obligations` ownership (`business_id`, `customer_id`), ensures `sum(allocated_amount) === V + C`, and verifies each obligation still has sufficient `remaining_amount` under `lockForUpdate()`.

## Linked Collection Without Double-Counting Cash
- Creates one `CustomerCollection` (`collection_type = due_collection`, `sale_payment_id`, `linked_sale_invoice_id`, `total_tender_amount = C`, `applied_advance_amount = V`, `allocated_due_amount = C + V`) and `CustomerCollectionAllocation` rows.
- **Zero Cash Duplication:** `FinancialAccount` and `FinancialAccountTransaction` are recorded once by `SalesPaymentService` for the total retained tender (`M + C + E`); `POSCustomerSettlementService` does NOT create duplicate financial account movements for `C`.
