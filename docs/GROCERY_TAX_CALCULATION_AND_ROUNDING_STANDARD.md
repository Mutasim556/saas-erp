# Grocery Tax Calculation & Rounding Standard (G059)

## 1. Calculation Formulas (`SalesTaxCalculationService`, `bcmath` scale `6` + half-up 2-decimal paisa)
- **Tax Exclusive:**
  - `Tax = round2(TaxableConsideration × Rate / 100)`
  - `NetSales = TaxableConsideration`
  - `FinalPayable = TaxableConsideration + Tax`
- **Tax Inclusive:**
  - `Tax = round2(TaxableConsideration × Rate / (100 + Rate))`
  - `NetSales = TaxableConsideration - Tax`
  - `FinalPayable = TaxableConsideration` (included tax is never added again)
- **Zero-Rated / Exempt / Outside Scope:**
  - `Tax = 0.00`, `NetSales = TaxableConsideration`, `FinalPayable = TaxableConsideration`, aggregated separately in `exempt_sales`, `zero_rated_sales`, and `outside_scope_sales`.

## 2. Stale Tax Rate Detection
When recovering a draft (`PosDraftService::loadAndRevalidateDraft`), `previous_tax_rate_version_id` is compared against the newly resolved `tax_rate_version_id`. Any mismatch flags `tax_rate_changed` for explicit review.
