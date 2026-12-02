# G066.8 — Held Sales Delete, Trash and Restore Architecture

## 1. Soft Deletion & Auditability
- Migration `2026_12_02_000025_add_soft_deletes_to_grocery_held_sales_table.php` adds `deleted_at`, `deleted_by`, `delete_reason`, and `previous_status` to `grocery_held_sales`.
- `HeldSale` uses `Illuminate\Database\Eloquent\SoftDeletes`, excluding trashed records from normal queries while preserving `hold_number`, `draft_reference`, `cart_snapshot_json`, and `HeldSaleAuditLog`.

## 2. Status & Financial Protection
- **Completed / Linked Invoice**: Deletion is blocked (`422`).
- **In Progress (other cashier)**: Deletion is blocked (`409`).
- **Held / Cancelled / Expired**: Soft-deleted under `lockForUpdate()`, recording `previous_status`, `deleted_by`, `delete_reason`, and `HeldSaleAuditLog('deleted')`.
- **Restore**: `POST /grocery/pos/held-sales/{id}/restore` restores `status` from `previous_status` (preserving `cancelled` as `cancelled`) without auto-resuming into POS.
- **Bulk Delete**: `POST /grocery/pos/held-sales/bulk-delete` validates each ID under `lockForUpdate()`, skipping protected records.
