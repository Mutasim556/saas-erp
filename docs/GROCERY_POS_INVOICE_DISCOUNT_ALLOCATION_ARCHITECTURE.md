# Grocery POS Invoice Discount Allocation Architecture (G058)

## 1. Deterministic Largest-Remainder Algorithm (`InvoiceDiscountAllocationService`)
1. Convert `invoiceDiscountAmount` and each eligible line's `net_before_invoice_discount` (> `0.00` and not `discount_excluded`) to integer poisha (`amount × 100`).
2. Cap target poisha at `totalEligiblePoisha` so total allocation never exceeds the eligible base.
3. Compute each eligible line's floor share: `floor((targetPoisha * lineNetPoisha) / totalEligiblePoisha)` and remainder `(targetPoisha * lineNetPoisha) % totalEligiblePoisha`.
4. Distribute remaining poisha `+1` at a time to lines sorted by:
   - Descending remainder, then
   - Ascending `draft_line_id` (`strcmp`) as a deterministic tie-breaker.
5. Convert each line's integer poisha share back to 2-decimal BDT strings.

## 2. Guarantees
- `sum(allocated_invoice_discount) === invoice_discount_amount` (e.g., `75.00` across `375`, `350`, `150` allocates `32.14`, `30.00`, `12.86`; `0.01` across three equal lines allocates `0.01` to the first `draft_line_id` and `0.00` to the others).
- Excluded and zero-value lines always receive `0.00`.
- Snapshots (`net_before_invoice_discount`, `allocated_invoice_discount`, `final_line_amount`) are persisted on `grocery_pos_draft_items` for G059 tax, G060 invoice posting, G064 partial returns, and G065 printing.
