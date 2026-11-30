# Business Architecture

## 1. Module Responsibilities
`Modules/Business` manages platform-level business profiles, ownership, user memberships (`business_users`), onboarding, business selection, and business switching. It is completely independent of industry modules (`Grocery`, future `Pharmacy`, etc.).

## 2. Database Schema
- `businesses`: `id`, `name`, `name_bn`, `slug` (unique), `email`, `phone`, `logo`, `address`, `division`, `district`, `postal_code`, `country_code` (`BD`), `currency` (`BDT`), `timezone` (`Asia/Dhaka`), `locale` (`en`), `trade_license_no`, `bin_number`, `tin_number`, `status` (`active` | `inactive` | `archived`), `created_by`, `timestamps`.
- `business_users`: `id`, `business_id`, `user_id`, `role` (`owner` | `member`), `status` (`active` | `inactive`), `joined_at`, `timestamps`, unique `(business_id, user_id)`.

## 3. Business Creation & Context
- `CreateBusinessAction`: Atomically creates `Business` + `BusinessUser` (`owner`, `active`) inside `DB::transaction`, generates a unique slug, and sets `active_business_id` in session.
- `BusinessContextService`: Request-scoped service that resolves `session('active_business_id')` (or auto-selects when a user has exactly one active business), revalidating active membership and `BusinessStatus::Active` on every request.
- `EnsureActiveBusiness` (`business.active` middleware): Redirects users without an active business to `business.onboarding`.

## 4. Authorization & Retention
- `BusinessPolicy`: Active members can `view` and `switch` active businesses; only active `owner`s can `update`.
- `ProfileController@destroy` prevents sole owners of active businesses from deleting their user account.
