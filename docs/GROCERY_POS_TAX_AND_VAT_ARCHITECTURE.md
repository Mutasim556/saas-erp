# Grocery POS Tax & VAT Architecture (G059)

## 1. Overview
G059 adds configurable, effective-dated, auditable sales tax and VAT calculation to POS (`SalesTaxCalculationService`, `TaxResolutionService`, `TaxProfileService`), integrated seamlessly after G058 line & invoice discount allocation.

## 2. Tax Resolution Precedence (`TaxResolutionService`)
1. Explicit `ProductVariant->tax_profile_id`
2. Explicit `Product->tax_profile_id`
3. `Category->tax_profile_id`
4. `BusinessTaxSetting->default_tax_profile_id`
5. Otherwise `unresolved` (never auto-treated as exempt; blocks checkout when `require_tax_configured_for_sale = true`).

Inclusion mode (`exclusive` vs `inclusive`) resolves from `variant->tax_inclusion_override` -> `product->tax_inclusion_override` -> `category->tax_inclusion_override` -> `TaxProfile->price_inclusion_mode` -> `BusinessTaxSetting->default_inclusion_mode`.

## 3. Bangladesh Compliance Posture
- Tax profiles store `jurisdiction = 'BD'`, `official_reference` (NBR SRO / Act), and `requires_compliance_review`.
- No arbitrary statutory VAT rates are hardcoded or assigned to existing operational products during migration.
- Generic POS receipts are not labeled as statutory NBR VAT invoices (`Mushak-6.3`) without dedicated statutory formatting in G065.

## 4. Customer, Inventory & Snapshot Protections
- Previous customer dues and available customer advances are never included in taxable sales or mutated by tax calculations.
- Output tax on sales is kept separate from `PurchaseLandedCostService` input tax.
- `tax_snapshot_json` on `grocery_pos_draft_items` and `tax_summary_json` on `grocery_pos_drafts` prepare immutable snapshots for G060 invoice posting, G064 partial returns, and G065 printing.
