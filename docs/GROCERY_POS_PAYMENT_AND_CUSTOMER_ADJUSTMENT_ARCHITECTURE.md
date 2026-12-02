# Grocery POS Payment & Customer Account Adjustment Architecture (G061–G063)

## 1. Payment Tenders (`G061`)
- Supported business-configured methods: **Cash**, **bKash**, **Nagad**, **Rocket**, **Bank Transfer**, **Card**, and other active `PaymentMethod` records.
- Each tender captures: `payment_method_id`, receiving `financial_account_id`, `amount`, optional `transaction_reference`, and `confirmation_status`.
- Electronic/mobile tenders are **recorded tenders** (separate from live payment-gateway webhooks); unconfirmed/intended amounts are never booked as received cash/bank inflows.

## 2. Credit Sales & Walk-in Protection (`G062`)
- Registered customers may incur `new_invoice_due` only when authorized by G049 `CustomerCreditValidationService` (`credit_limit`, `available_credit`, suspension/overdue rules).
- Generic **Walk-in Customer** is permanently blocked from credit sales (`new_invoice_due` must be `0.00`).

## 3. Previous Due Collection & Customer Advance Application (`G063`)
- **Previous Due Collection:** Cashiers may collect `0`, partial, or full previous dues during checkout using oldest-first or manual invoice-wise allocation via `CustomerCollectionService` (`G051`).
  - *Example:* Invoice A (`BDT 250`) + Invoice B (`BDT 250`), collect `BDT 300` → Invoice A settled `250`, Invoice B settled `50`, remaining previous due `200`.
- **Existing Advance:** Cashiers explicitly choose: (A) apply to current invoice, (B) apply to previous dues, (C) split across both, or (D) do not use advance.
  - Advance application **never** creates a new `FinancialAccountTransaction` (cash/bank receipt) and **never** reduces net customer balance twice.
- **Overpayment & Change:** Excess confirmed money received above `(current_settlement + previous_due_collection)` offers explicit options:
  - Return **cash change** (only against cash tender), OR
  - Record excess as a **new customer advance** (when authorized for registered customers), OR
  - Correct the entered tender amount.

## 4. Mandatory Financial Reconciliation Example
| Component | Amount (BDT) | Accounting / Ledger Rule |
| :--- | ---: | :--- |
| Current Invoice Total | `800.00` | Recognized as **New Sales Revenue** (`800.00`, NEVER `1,100.00`) |
| Previous Gross Outstanding | `500.00` | Existing receivable before checkout |
| Available Advance | `200.00` | Existing unapplied advance credit |
| Advance Applied to Current Invoice | `200.00` | Reduces current invoice unpaid balance (`800 - 200 = 600`) |
| Cash Received | `500.00` | Actual tender inflow (`500.00`) |
| bKash Received | `200.00` | Actual tender inflow (`200.00`) |
| **Total New Money Received** | **`700.00`** | `500 + 200` (split: `400` to current invoice + `300` to previous due) |
| **Previous Due Settled** | **`300.00`** | Linked `CustomerCollection` (`500 - 300 = 200` remaining) |
| **New Invoice Due** | **`200.00`** | `800 - 200 (advance) - 400 (cash/bKash) = 200` |
| **Final Gross Outstanding** | **`400.00`** | `200 (remaining previous) + 200 (new invoice due)` |
| **Remaining Advance** | **`0.00`** | `200 - 200` |
