# Grocery Customer Management Architecture (G046)

## 1. Business-Level Multi-Tenancy
- Customers belong to a `Business` (`business_id` via `BelongsToBusiness`), not an individual shop.
- Optional `registration_shop_id` and `preferred_shop_id` attribute customers to shops without duplicating customer records across branches.
- Every query, route model binding, contact, address, document, and audit log enforces `(int) $customer->business_id === $businessId`.

## 2. Database Schema
- `grocery_customers`: Core identity (`CUS-000001`), `identity_type` (`individual` | `organization`), `customer_type` (`retail`, `wholesale`, `corporate`, `vip`), `is_walk_in`, `preferred_language` (`en` | `bn`), `pricing_preference` (`retail` | `wholesale`), `credit_eligibility_requested`, `status` (`active`, `inactive`, `archived`).
- `grocery_customer_contacts`: Multiple contacts per customer with `is_primary` conflict resolution.
- `grocery_customer_addresses`: Multiple addresses (`residential`, `business`, `billing`, `delivery`, `other`) with Bangladesh division/district/upazila/area/postal_code and `is_primary` conflict resolution.
- `grocery_customer_documents`: Private supporting documents stored on the `local` disk (`grocery/customers/{businessId}/{customerId}/...`) and served only through authorized controller endpoints.
- `grocery_customer_audit_logs`: Immutable audit trail for customer creation, updates, status changes, contacts, addresses, and documents.

## 3. Concurrency-Safe Numbering & Walk-in Protection
- `CustomerService::generateCustomerCodeLocked()` uses `lockForUpdate()` inside `DB::transaction()` to generate `CUS-000001` without consuming numbers during form previews.
- `CustomerService::ensureWalkInCustomer()` idempotently provisions a single protected walk-in customer (`is_walk_in = true`) per business with credit disabled and archival blocked.

## 4. Personal Data Protection & Duplicate Phone Warnings
- `CustomerPolicy::viewPersonalData()` restricts unmasked phone, email, NID, DOB, address, notes, and CSV/XLSX export to active business owners. Non-owner members receive masked PII (`pii_masked = true`).
- `PhoneNormalizer` normalizes Bangladesh mobile numbers (`+8801XXXXXXXXX`). Duplicate phone numbers generate a non-blocking warning (`warning` session flash / import warning) rather than merging or blocking households/organizations.

## 5. Create/Edit Reuse, Import/Export & Demo Data
- `CustomerForm.tsx` is shared between `Customers/Create.tsx` and `Customers/Edit.tsx` with an 8-column form and 4-column live preview on desktop.
- `CustomerImportExportService` supports XLSX/CSV template download, dry-run validation, create/update modes, Bangla text, leading-zero phone preservation, and formula-injection sanitization.
- `GroceryCustomerDemoSeeder` (`grocery:seed-customer-demo --dry-run`) seeds 50 fictional customers idempotently.

## 6. Future Integration Points
- `G047` Customer Groups, `G048` Opening Receivable, `G049` Credit Limits & Enforcement, `G050` Customer Ledger, `G051` Due Collection, `G052` Customer Statements, and Phase 06 POS Sales.
