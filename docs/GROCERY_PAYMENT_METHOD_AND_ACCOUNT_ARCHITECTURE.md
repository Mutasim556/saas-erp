# Grocery Payment Method & Receiving Account Architecture (G062)

## Dynamic Payment Methods (`grocery_payment_methods`)
- Managed via `PaymentSettingsService`, `PaymentSettingsController` (`/grocery/settings/payments`), and `Settings/Payments/Index.tsx`.
- Supports `cash`, `mobile_banking`, `bank`, `card`, and `other` with EN/BN names, `requires_reference`, `requires_confirmation`, `requires_receiving_account`, `default_financial_account_id`, `allowed_shop_ids`, `display_order`, and active/inactive status.
- Inactive methods or methods restricted from the active shop are excluded from POS and rejected server-side.

## Receiving Accounts (`grocery_financial_accounts`)
- Supports `cash`, `mobile_wallet`, `bank`, and `card_settlement` accounts scoped by `business_id` and optional `shop_id`.
- `SalesPaymentService` locks `FinancialAccount` rows in deterministic ID order and posts incoming `FinancialAccountTransaction` (`transaction_type = 'credit'`) **once** per confirmed retained tender amount.
- `SalesPaymentService::reconcileSalesPayment()` verifies tenders, financial account transactions, and invoice allocations reconcile cleanly.
