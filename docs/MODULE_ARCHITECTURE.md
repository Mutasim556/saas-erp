# Module Architecture

## 1. Installed Package
- **Package:** `nwidart/laravel-modules` (`v12.0.0`)
- **Autoloading Plugin:** `wikimedia/composer-merge-plugin` (`v2.1.0`)
- **Configuration:** `config/modules.php`

## 2. Standard Module Structure
Future modules under `Modules/<ModuleName>/` follow `nwidart/laravel-modules` conventions:

```text
Modules/<ModuleName>/
├── app/
│   ├── Actions/
│   ├── Enums/
│   ├── Events/
│   ├── Http/
│   │   ├── Controllers/
│   │   └── Requests/
│   ├── Listeners/
│   ├── Models/
│   ├── Policies/
│   ├── Providers/
│   └── Services/
├── config/
├── database/
│   ├── factories/
│   ├── migrations/
│   └── seeders/
├── resources/
│   ├── js/
│   │   ├── components/
│   │   ├── pages/
│   │   └── types/
│   └── lang/
├── routes/
│   ├── web.php
│   └── api.php
├── tests/
│   ├── Feature/
│   └── Unit/
├── composer.json
└── module.json
```

## 3. Module Autoloading & Registration
- `composer.json` includes `extra.merge-plugin.include` pointing to `Modules/*/composer.json`.
- Each module defines its PSR-4 namespace (`Modules\<ModuleName>\`) in its own `composer.json` and registers its service provider in `module.json`.
- Run `composer dump-autoload` after adding a new module.

## 4. Inertia, React, Vite, TypeScript & Tailwind Integration
- **Centralized Frontend:** One Inertia app (`resources/js/app.tsx`), one Vite config (`vite.config.js`), and one `package.json`.
- **Namespaced Page Resolution:** `resources/js/app.tsx` resolves `Module::Page` (e.g. `Grocery::Dashboard/Index`) to `../../Modules/${module}/resources/js/pages/${page}.tsx` via `import.meta.glob('../../Modules/*/resources/js/pages/**/*.tsx')`, while preserving `./pages/${name}.tsx` for core pages.
- **TypeScript:** `tsconfig.json` maps `@/*` to `./resources/js/*` and `@modules/*` to `./Modules/*`, and includes `Modules/*/resources/js/**/*.ts(x)`.
- **Tailwind CSS v4:** `resources/css/app.css` includes `@source '../../Modules/*/resources/js/**/*.{ts,tsx,js,jsx}';` so utility classes in module React files are compiled.

## 5. Route & Database Conventions
- **Routes:** Module routes must use unique named route prefixes (e.g. `grocery.*`) and appropriate auth/tenant middleware.
- **Database Tables:** Module-specific tables must use module prefixes (e.g. `grocery_categories`, `grocery_products`).
- **Tenancy:** Tenant-owned records must include `business_id` (and `shop_id` where shop-scoped) and enforce server-side isolation.

## 6. Module Dependency Rules
- Shared platform functionality (`app/`, `Modules/Core/`, `Modules/Business/`) must **never** depend on industry modules (`Grocery`, `Pharmacy`, etc.).
- Industry modules must remain independent of each other (e.g. `Grocery` must not depend on `Pharmacy`).
- Industry modules reuse shared authentication, tenancy, and business infrastructure.
- Global module installation/enablement (`module:enable`) is separate from tenant subscription entitlement.

## 7. Testing Conventions
- Module tests live under `Modules/<ModuleName>/tests/Feature` and `Modules/<ModuleName>/tests/Unit`.
- Tests run against the isolated testing database configured in `phpunit.xml`.
