# Grocery Category Architecture

## 1. Overview
Root-level product category management lives in `Modules/Grocery` (`grocery_categories`, `Category`, `CategoryStatus`, `CreateCategoryAction`, `CategoryPolicy`, `CategoryController`).

## 2. Database Schema (`grocery_categories`)
- Business-scoped (`business_id`), shared across all shops of the same business.
- Includes nullable `parent_id` for future G012 subcategories (always `null` in G011).
- Unique composite indexes: `(business_id, code)` and `(business_id, slug)`.
- Statuses: `active`, `inactive`, `archived`.

## 3. Code, Slug, Icon & Color Conventions
- Auto-generated code format: `CAT-0001`, `CAT-0002`, etc., inside `DB::transaction` with `lockForUpdate()`.
- Unicode/Bangla-safe slug generation with `cat-<random>` fallback when `Str::slug()` is empty.
- Predefined Lucide icon registry (`StoreCategoryRequest::ALLOWED_ICONS`) and semantic color palette (`ALLOWED_COLORS`).
