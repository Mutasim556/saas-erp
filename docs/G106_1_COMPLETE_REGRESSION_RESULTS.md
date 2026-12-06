# G106.1 — Complete Regression Results

- **Command:** `php artisan test`
- **Duration:** `8.63s`
- **Summary:** **54 passed, 1 failed (163 assertions)**
- **Passing Suites:**
  - `Tests\Unit\ExampleTest` (1/1)
  - `Tests\Feature\Auth\*` (18/18)
  - `Tests\Feature\Grocery\AccessReviewTest` (3/3)
  - `Tests\Feature\Grocery\BackupCenterTest` (3/3)
  - `Tests\Feature\Grocery\G106ReconciliationRegressionTest` (3/3)
  - `Tests\Feature\Grocery\G107EndToEndAcceptanceTest` (1/1)
  - `Tests\Feature\Grocery\SecurityAndAuditTest` (3/3)
  - `Tests\Feature\Grocery\SecurityHardeningTest` (2/2)
  - `Tests\Feature\Grocery\SettingsCenterTest` (3/3)
  - `Tests\Feature\Settings\*` (17/17)
- **Failing Test:**
  - `Tests\Feature\DashboardTest > authenticated users can visit the dashboard`: Expected `200`, received `302` (user without business redirected to onboarding).
