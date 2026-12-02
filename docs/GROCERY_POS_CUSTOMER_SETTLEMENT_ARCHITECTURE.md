# Grocery POS Customer Settlement Architecture (G063)

## Overview
G063 completes customer account settlement directly inside POS checkout by integrating:
- Current invoice settlement (full paid, partial credit, full credit, advance-only, mixed payments)
- Previous receivable obligation settlement (oldest-first automatic or manual obligation allocation)
- Existing customer advance consumption (`CustomerAdvanceCredit`)
- Authorized excess payment conversion to new customer advance (`CustomerAdvanceCredit`)
- Real-time server-authoritative settlement preview (`POST /grocery/pos/settlement/preview`)
- Paginated open obligations lookup (`GET /grocery/pos/customers/{customer}/obligations`)

## Canonical Arithmetic (`POSSettlementPreviewService`)
All monetary math runs in integer poisha (`1 BDT = 100 poisha`):
- `S`: Current invoice net payable total (`final_total`)
- `D`: Previous customer gross outstanding (`sum(remaining_amount)` on `open` / `partially_settled` obligations)
- `A`: Available customer advance (`sum(remaining_amount)` on `available` / `partially_used` advances)
- `U`: Existing advance applied to current invoice (`0 <= U <= min(A, S)`)
- `V`: Existing advance applied to previous dues (`0 <= V <= min(A - U, D)`)
- `C`: New cash/electronic money allocated to previous dues (`0 <= C <= min(NetRetained, D - V)`)
- `M`: New cash/electronic money allocated to current invoice (`min(NetRetained - C, S - U)`)
- `E`: Excess money retained converted to new customer advance (`NetRetained - C - M` when `excess_resolution === 'create_advance'`)
- `New Invoice Outstanding = S - U - M`
- `Remaining Previous Outstanding = D - V - C`
- `Final Gross Outstanding = New Invoice Outstanding + Remaining Previous Outstanding`
- `Remaining Advance After = A - U - V + E`

## Key Artifacts
- Migration: `Modules/Grocery/database/migrations/2026_12_02_000008_create_grocery_sales_settlement_tables.php`
- Models: `SaleInvoiceSettlementSnapshot`, `CustomerAdvanceApplication`, `SaleInvoice`, `CustomerCollection`
- Services: `POSSettlementPreviewService`, `POSCustomerSettlementService`, `PosCheckoutService`
- UI: `PosPaymentModal.tsx`, `Pos/Index.tsx`, `SalesInvoiceDetailsDialog.tsx`
