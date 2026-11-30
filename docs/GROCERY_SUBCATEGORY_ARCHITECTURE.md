# Grocery Subcategory Architecture

## 1. Two-Level Hierarchy
- Reuses `grocery_categories` (`parent_id` nullable self-referencing FK) — no separate `grocery_subcategories` table.
- Level 1: Root Category (`parent_id = null`).
- Level 2: Subcategory (`parent_id` -> active root category in the same `business_id`).
- 3rd-level nesting, self-parenting, circular references, and cross-business parents are rejected.

## 2. Effective Availability
- `Category::isEffectivelyActive()` returns `true` only when both the subcategory and its parent category have `status === 'active'`.
- Deactivating a parent does not overwrite child stored statuses; children cannot be reactivated while their parent is inactive/archived.
