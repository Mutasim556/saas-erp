# Grocery Brand Architecture

## 1. Overview
Business-level product brand management lives in `Modules/Grocery` (`grocery_brands`, `Brand`, `CreateBrandAction`, `BrandPolicy`, `BrandController`, `BangladeshBrandTemplates`, `GroceryBrandSeeder`).

## 2. Database Schema (`grocery_brands`)
- Business-scoped (`business_id`), unique `(business_id, code)` and `(business_id, slug)`.
- Auto-generated code format: `BRD-0001`, `BRD-0002`, etc., inside `DB::transaction` with `lockForUpdate()`.
- Statuses: `active`, `inactive`, `archived` (`CategoryStatus`).

## 3. Bangladesh Brand Template
- `BangladeshBrandTemplates` provides 21 Bangladeshi grocery brands (including `Unbranded`) reused by both `GroceryBrandSeeder` and `BrandController@importTemplate`.
