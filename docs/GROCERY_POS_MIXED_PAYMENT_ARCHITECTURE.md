# Grocery POS Mixed Payment & Cash Change Architecture (G062)

## Exact Poisha Arithmetic (`SalesPaymentCalculationService`)
- All calculations execute in integer poisha (`1 BDT = 100 poisha`) before formatting to 2-decimal BDT strings:
  1. `net_electronic_retained = min(total_electronic_confirmed, invoice_payable)`
  2. `electronic_excess_amount = max(0, total_electronic_confirmed - invoice_payable)` (never returned as cash; blocked in G062 until G063 advance handling).
  3. `remaining_after_electronic = max(0, invoice_payable - net_electronic_retained)`
  4. `net_cash_retained = min(total_cash_tendered, remaining_after_electronic)`
  5. `cash_change_amount = max(0, total_cash_tendered - net_cash_retained)` (strictly bounded to `total_cash_tendered`).
  6. `net_total_retained = net_cash_retained + net_electronic_retained`
  7. `remaining_unpaid_amount = max(0, invoice_payable - net_total_retained)` (must be `0.00` for G062 fully-paid checkout; partial/due sales arrive in G063).
