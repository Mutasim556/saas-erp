# Authentication Architecture

## 1. Platform-Level Shared Authentication
- Authentication is centralized at the platform level using Laravel's `web` session guard and `App\Models\User`.
- Industry modules (`Grocery`, future `Pharmacy`, etc.) never define separate `users` tables or separate authentication guards.

## 2. User Model & Bangladesh Phone Normalization
- `users` table fields: `id`, `name`, `email` (unique), `phone` (`string(20)->nullable()`), `email_verified_at`, `password`, `remember_token`, `timestamps`.
- `App\Support\PhoneNormalizer` normalizes Bangladesh mobile numbers (`01XXXXXXXXX` / `8801XXXXXXXXX` / `+8801XXXXXXXXX`) to `+8801XXXXXXXXX` on registration and profile updates.
- Phone is optional and unverified; it is not used as proof of identity.
- No `business_id` or `shop_id` is stored on `users` (business memberships and shop assignments will be implemented in G007–G010).

## 3. Security & Flows
- **Login:** Rate-limited via `LoginRequest`, regenerates session on success, preserves intended URL.
- **Registration:** Server-side validation, unique lowercase email, optional normalized Bangladesh phone, password confirmation, `Registered` event.
- **Password Recovery:** Laravel's built-in password broker (`password_reset_tokens`), no account enumeration.
- **Email Verification:** Signed URLs, resend rate limiting, re-verification required when email changes in profile settings.
- **Logout:** Session invalidation and CSRF token regeneration.

## 4. UI & Shared Components
- `resources/js/layouts/auth-layout.tsx` -> `auth-split-layout.tsx` provides a two-panel desktop layout (SaaS ERP branding left, form + `AppearanceToggleDropdown` right) and a single-column mobile layout.
- `resources/js/components/password-input.tsx` provides an accessible show/hide password toggle.

## 5. Production Requirements
- Enforce HTTPS (`APP_URL=https://...`), `SESSION_SECURE_COOKIE=true`, and a production mail driver (SMTP/SES/Postmark) before launch.
