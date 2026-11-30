# Security Checklist (All Future Modules)

- [ ] Tenant-owned tables include `business_id` (and `shop_id` / `warehouse_id` where applicable) with foreign keys and composite indexes.
- [ ] `business_id`, `created_by`, and ownership fields are never mass-assigned from untrusted request input.
- [ ] All queries, searches, filters, and pagination are scoped to the authorized `Business` (and `Shop` where applicable).
- [ ] Route-bound models are verified against the active `Business` and authorized via Laravel Policies.
- [ ] Stale-tab context (`business.context.verify`) is enforced on state-changing routes.
- [ ] Cache keys, file storage paths, and queued jobs include explicit `business_id`.
- [ ] Cross-tenant isolation tests (User A vs User B) are included and passing.
