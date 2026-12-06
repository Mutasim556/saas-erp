# G102 — ERP Localization (`en` / `bn`) Verification Report

- **Date:** 2026-12-06
- **Status:** VERIFIED COMPLETE
- **Scope:** Authoritative localization preferences (`locale`, `numeral_style`, `number_grouping`, `currency_display`, `document_language`), Inertia shared `localization` payload, React `useLocalization()` hook, `/settings/localization` page, and topbar `LanguageSwitcher`.

## Implemented Files
- [2026_12_06_000001_create_localization_preferences_table.php](file:///d:/laragon/www/saas-erp/database/migrations/2026_12_06_000001_create_localization_preferences_table.php)
- [LocalizationService.php](file:///d:/laragon/www/saas-erp/app/Services/LocalizationService.php)
- [LocalizationController.php](file:///d:/laragon/www/saas-erp/app/Http/Controllers/Settings/LocalizationController.php)
- [HandleInertiaRequests.php](file:///d:/laragon/www/saas-erp/app/Http/Middleware/HandleInertiaRequests.php)
- [settings.php](file:///d:/laragon/www/saas-erp/routes/settings.php)
- [layout.tsx](file:///d:/laragon/www/saas-erp/resources/js/layouts/settings/layout.tsx)
- [use-localization.ts](file:///d:/laragon/www/saas-erp/resources/js/hooks/use-localization.ts)
- [localization.tsx](file:///d:/laragon/www/saas-erp/resources/js/pages/settings/localization.tsx)
- [language-switcher.tsx](file:///d:/laragon/www/saas-erp/resources/js/components/language-switcher.tsx)
- [app-sidebar-header.tsx](file:///d:/laragon/www/saas-erp/resources/js/components/app-sidebar-header.tsx)
- [LocalizationPreferencesTest.php](file:///d:/laragon/www/saas-erp/tests/Feature/Settings/LocalizationPreferencesTest.php)

## Verification Results
- `php artisan test tests/Feature/Settings/LocalizationPreferencesTest.php`: **4 passed (8 assertions)**
- `npx.cmd tsc --noEmit`: **0 errors**
- `npm.cmd run build`: **Passed** (`✓ built in 14.04s`)
- **Browser Verification (`http://127.0.0.1:8000/settings/localization`):**
  - Verified `/settings/localization` renders all sections, saves `bn` + `bengali` digits, updates Live Preview in real time, and persists across reloads.
  - Verified topbar `LanguageSwitcher` switches between `en` and `bn` and persists across reloads.
  - 0 console errors, 0 HTTP >= 400 responses.
