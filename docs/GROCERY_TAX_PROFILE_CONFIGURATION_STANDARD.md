# Grocery Tax Profile Configuration Standard (G059)

## 1. Classifications
- `standard_taxable`: Standard VAT/Tax rate
- `reduced_rate`: Reduced statutory rate
- `zero_rated`: Taxable at `0%` (distinct from exempt)
- `exempt`: Exempt from VAT/Tax (distinct from zero-rated)
- `outside_scope`: Outside VAT/Tax scope
- `unresolved`: Missing/inactive configuration (distinct from exempt)

## 2. Effective-Date Versioning (`grocery_tax_rate_versions`)
- Overlapping active date windows (`effective_from` .. `effective_until`) are rejected.
- Adding a new version with a later `effective_from` closes the prior open-ended version cleanly at `effective_from - 1s`, preserving historical rate lookup by transaction date.
- All settings, profile, and rate version changes are logged to `grocery_tax_audit_logs` and restricted to `Owner` (`Gate::allows('create', Product::class)`).
