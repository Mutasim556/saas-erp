# Grocery POS Payment Architecture (G062)

## Overview
G062 implements dynamic payment methods, receiving account resolution, mixed cash + electronic payments, cash change, manual external payment confirmation, atomic fully-paid POS checkout (`PosCheckoutService`), and the `Sales Payments` management workspace (`SalesPayments/Index.tsx`).

## Payment Document Structure
- `grocery_sale_payments` (`SalePayment`): Header storing `payment_reference` (`PAY-XXXXXX`), `invoice_payable_amount`, `total_cash_tendered`, `total_electronic_entered`, `total_electronic_confirmed`, `cash_change_amount`, `net_cash_retained`, `net_electronic_retained`, `net_total_retained`, `allocated_to_invoice_amount`, `electronic_excess_amount`, `remaining_unpaid_amount`, `confirmation_status`, `posting_status`, and `idempotency_key`.
- `grocery_sale_payment_tenders` (`SalePaymentTender`): Individual tender lines with method & account snapshots, `tendered_amount`, `cash_change_amount`, `net_retained_amount`, `external_reference` (case/leading-zero preserved, unique per `(business_id, payment_method_id, financial_account_id, external_reference)`), `confirmation_status`, `confirmation_source`, and `financial_account_transaction_id`.
- `grocery_sale_payment_allocations` (`SalePaymentAllocation`): Settlement allocation to `current_invoice` (ready for G063 previous due & advance allocations).
- `grocery_sale_payment_audit_logs` (`SalePaymentAuditLog`): Append-only payment audit history.

## External Integration Boundary
No external payment gateway API is connected in G062; electronic payments (bKash, Nagad, Rocket, Bank, Card) use explicitly labeled **manual verification** (`manual_verified`) with required transaction references and receiving accounts—never fabricated gateway confirmations.
