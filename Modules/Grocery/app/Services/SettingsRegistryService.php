<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class SettingsRegistryService
{
    public const CATEGORIES = [
        'business' => ['label' => 'Business Profile', 'description' => 'Business identity, address, tax & regional defaults', 'accent' => '#4338CA'],
        'workplaces' => ['label' => 'Shops & Warehouses', 'description' => 'Default selling locations, warehouses & overrides', 'accent' => '#0F766E'],
        'products' => ['label' => 'Products', 'description' => 'SKU, barcode, unit & default product status', 'accent' => '#0369A1'],
        'pricing' => ['label' => 'Pricing & Margin', 'description' => 'Markup, target margin & cost-change policies', 'accent' => '#0369A1'],
        'inventory' => ['label' => 'Inventory', 'description' => 'Stock safety, costing, batch & expiry warning rules', 'accent' => '#0F766E'],
        'purchases' => ['label' => 'Purchases', 'description' => 'PO/invoice numbering, receiving & return approvals', 'accent' => '#7C3AED'],
        'customers' => ['label' => 'Customers & Credit', 'description' => 'Credit limits, payment terms & due allocation', 'accent' => '#BE185D'],
        'pos' => ['label' => 'Sales & POS', 'description' => 'Selling mode, cashier shift, held sales & receipt defaults', 'accent' => '#047857'],
        'payments' => ['label' => 'Payments', 'description' => 'Payment methods, receiving accounts & confirmations', 'accent' => '#075985'],
        'finance' => ['label' => 'Expenses & Finance', 'description' => 'Expense approvals, cashbook & register tolerances', 'accent' => '#B45309'],
        'documents' => ['label' => 'Documents & Printing', 'description' => 'Invoice branding, paper size & printer profiles', 'accent' => '#5B21B6'],
        'reports' => ['label' => 'Reports & Exports', 'description' => 'Default report period, table page size & export format', 'accent' => '#0369A1'],
        'notifications' => ['label' => 'Notifications', 'description' => 'Low stock, expiry, overdue & approval alerts', 'accent' => '#C2410C'],
        'security' => ['label' => 'Security & Access', 'description' => 'Password policy, session timeout & audit controls', 'accent' => '#9F1239'],
        'localization' => ['label' => 'Language & Region', 'description' => 'English / বাংলা, numerals, grouping & currency display', 'accent' => '#4338CA'],
        'system' => ['label' => 'System Information', 'description' => 'Version, enabled modules, timezone & health', 'accent' => '#475569'],
    ];

    /**
     * Authoritative configuration registry.
     */
    public function registry(): array
    {
        return [
            // Business
            'business.display_name' => [
                'category' => 'business', 'label' => 'Business Display Name', 'description' => 'Shown on eligible new documents and headers.',
                'type' => 'string', 'default' => 'Sumit Mart', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'Document & Header Renderer', 'rules' => ['required', 'string', 'max:120'],
            ],
            'business.bangla_name' => [
                'category' => 'business', 'label' => 'Bangla Business Name', 'description' => 'Used on Bangla and bilingual documents.',
                'type' => 'string', 'default' => 'সুমিত মার্ট', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'Bangla Invoice & Receipt Renderer', 'rules' => ['nullable', 'string', 'max:120'],
            ],
            'business.tax_registration' => [
                'category' => 'business', 'label' => 'BIN / Tax Registration', 'description' => 'Optional VAT/BIN identifier for tax invoices.',
                'type' => 'string', 'default' => '', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'Tax & Invoice Footer', 'rules' => ['nullable', 'string', 'max:60'],
            ],
            // Workplaces
            'workplaces.allow_shop_overrides' => [
                'category' => 'workplaces', 'label' => 'Allow Shop-Level Overrides', 'description' => 'Permit eligible operating preferences to be overridden per shop.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'SettingsRegistryService', 'rules' => ['boolean'],
            ],
            'workplaces.allow_warehouse_overrides' => [
                'category' => 'workplaces', 'label' => 'Allow Warehouse-Level Overrides', 'description' => 'Permit eligible inventory policies (e.g. expiry warning days) per warehouse.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'ExpiryTrackingService', 'rules' => ['boolean'],
            ],
            // Products
            'products.auto_generate_sku' => [
                'category' => 'products', 'label' => 'Auto-Generate SKU', 'description' => 'Automatically generate SKU codes when creating new products.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'ProductController', 'rules' => ['boolean'],
            ],
            'products.sku_prefix' => [
                'category' => 'products', 'label' => 'SKU Prefix', 'description' => 'Prefix prepended to auto-generated SKUs.',
                'type' => 'string', 'default' => 'SM-', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'SkuController', 'rules' => ['required', 'string', 'max:12'],
            ],
            // Pricing
            'pricing.default_markup_percent' => [
                'category' => 'pricing', 'label' => 'Default Markup (%)', 'description' => 'Default percentage markup over latest eligible purchase cost.',
                'type' => 'float', 'default' => 20.0, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'PricingSuggestionService', 'rules' => ['numeric', 'min:0', 'max:500'],
            ],
            'pricing.cost_change_action' => [
                'category' => 'pricing', 'label' => 'Purchase Cost Change Action', 'description' => 'How selling prices respond when a new purchase has a different cost.',
                'type' => 'string', 'default' => 'suggest', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'options' => ['keep' => 'Keep Existing Selling Price', 'suggest' => 'Suggest Updated Selling Price', 'require_approval' => 'Require Approval'],
                'consumer' => 'PurchasePostingService', 'rules' => ['required', 'in:keep,suggest,require_approval'],
            ],
            // Inventory
            'inventory.expiry_warning_days' => [
                'category' => 'inventory', 'label' => 'Expiry Warning Window (Days)', 'description' => 'Days before batch expiry to trigger upcoming-expiry warnings.',
                'type' => 'integer', 'default' => 30, 'scope' => 'warehouse', 'overridable' => true, 'sensitive' => false,
                'consumer' => 'ExpiryTrackingService', 'rules' => ['integer', 'min:1', 'max:365'],
            ],
            'inventory.fefo_picking_enabled' => [
                'category' => 'inventory', 'label' => 'FEFO Physical Picking', 'description' => 'Prioritize First-Expired-First-Out batches during POS & dispatch.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'StockAllocationService', 'rules' => ['boolean'],
            ],
            // Purchases
            'purchases.require_po_approval' => [
                'category' => 'purchases', 'label' => 'Require Purchase Order Approval', 'description' => 'Require manager approval before sending or receiving a PO.',
                'type' => 'boolean', 'default' => false, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'PurchaseOrderController', 'rules' => ['boolean'],
            ],
            'purchases.default_payment_terms_days' => [
                'category' => 'purchases', 'label' => 'Default Supplier Payment Terms (Days)', 'description' => 'Default credit days for new supplier purchase invoices.',
                'type' => 'integer', 'default' => 15, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'PurchaseController', 'rules' => ['integer', 'min:0', 'max:365'],
            ],
            // Customers
            'customers.default_payment_term_days' => [
                'category' => 'customers', 'label' => 'Default Customer Payment Term (Days)', 'description' => 'Default due-date window for newly created credit-eligible customers.',
                'type' => 'integer', 'default' => 15, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'CustomerController', 'rules' => ['integer', 'min:0', 'max:365'],
            ],
            'customers.due_allocation_mode' => [
                'category' => 'customers', 'label' => 'Due Collection Allocation', 'description' => 'Default allocation strategy when collecting customer dues.',
                'type' => 'string', 'default' => 'oldest_first', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'options' => ['oldest_first' => 'Oldest Due First', 'manual' => 'Manual Allocation'],
                'consumer' => 'CustomerCollectionService', 'rules' => ['required', 'in:oldest_first,manual'],
            ],
            // POS
            'pos.default_selling_mode' => [
                'category' => 'pos', 'label' => 'Default POS Selling Mode', 'description' => 'Initial pricing mode for new POS drafts.',
                'type' => 'string', 'default' => 'retail', 'scope' => 'shop', 'overridable' => true, 'sensitive' => false,
                'options' => ['retail' => 'Retail', 'wholesale' => 'Wholesale'],
                'consumer' => 'PosWorkspace', 'rules' => ['required', 'in:retail,wholesale'],
            ],
            'pos.require_cashier_shift' => [
                'category' => 'pos', 'label' => 'Require Open Cashier Shift', 'description' => 'Require an active cashier shift before posting POS sales.',
                'type' => 'boolean', 'default' => true, 'scope' => 'shop', 'overridable' => true, 'sensitive' => false,
                'consumer' => 'PosCheckoutService', 'rules' => ['boolean'],
            ],
            'pos.default_receipt_size' => [
                'category' => 'pos', 'label' => 'Default Receipt Paper Size', 'description' => 'Default paper width for POS receipt printing.',
                'type' => 'string', 'default' => '80mm', 'scope' => 'shop', 'overridable' => true, 'sensitive' => false,
                'options' => ['80mm' => '80mm Thermal', '58mm' => '58mm Thermal', 'A4' => 'A4 Standard'],
                'consumer' => 'DocumentPrintController', 'rules' => ['required', 'in:80mm,58mm,A4'],
            ],
            // Finance
            'finance.register_discrepancy_tolerance' => [
                'category' => 'finance', 'label' => 'Cash Register Discrepancy Tolerance (BDT)', 'description' => 'Maximum minor variance allowed before requiring supervisor sign-off.',
                'type' => 'float', 'default' => 50.0, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'CashRegisterShiftService', 'rules' => ['numeric', 'min:0', 'max:10000'],
            ],
            // Documents
            'documents.show_logo' => [
                'category' => 'documents', 'label' => 'Show Business Logo on Documents', 'description' => 'Display business logo on eligible newly generated invoices and receipts.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'DocumentPrintController', 'rules' => ['boolean'],
            ],
            'documents.receipt_footer' => [
                'category' => 'documents', 'label' => 'Receipt Footer Message', 'description' => 'Thank-you or return policy message printed at the bottom of receipts.',
                'type' => 'string', 'default' => 'Thank you for shopping with Sumit Mart!', 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'DocumentPrintController', 'rules' => ['nullable', 'string', 'max:255'],
            ],
            // Reports
            'reports.default_page_size' => [
                'category' => 'reports', 'label' => 'Default Table Page Size', 'description' => 'Initial rows per page for authorized report and management tables.',
                'type' => 'integer', 'default' => 25, 'scope' => 'user', 'overridable' => true, 'sensitive' => false,
                'options' => ['10' => '10 rows', '25' => '25 rows', '50' => '50 rows', '100' => '100 rows'],
                'consumer' => 'Authorized DataTables', 'rules' => ['integer', 'in:10,25,50,100'],
            ],
            'reports.default_export_format' => [
                'category' => 'reports', 'label' => 'Default Export Format', 'description' => 'Preferred file format when exporting reports.',
                'type' => 'string', 'default' => 'PDF', 'scope' => 'user', 'overridable' => true, 'sensitive' => false,
                'options' => ['PDF' => 'PDF', 'XLSX' => 'Excel (XLSX)', 'CSV' => 'CSV'],
                'consumer' => 'ExportCenter', 'rules' => ['required', 'in:PDF,XLSX,CSV'],
            ],
            // Notifications
            'notifications.in_app_low_stock' => [
                'category' => 'notifications', 'label' => 'In-App Low Stock Alerts', 'description' => 'Notify authorized users when product stock falls below reorder level.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'NotificationService', 'rules' => ['boolean'],
            ],
            'notifications.in_app_expiry' => [
                'category' => 'notifications', 'label' => 'In-App Expiry Alerts', 'description' => 'Notify authorized users when batches enter the expiry warning window.',
                'type' => 'boolean', 'default' => true, 'scope' => 'business', 'overridable' => false, 'sensitive' => false,
                'consumer' => 'NotificationService', 'rules' => ['boolean'],
            ],
        ];
    }

    public function getCategorySettings(int $businessId, string $category, string $scopeType = 'business', ?int $scopeId = null): array
    {
        $registry = array_filter($this->registry(), fn ($def) => $def['category'] === $category);
        if (! Schema::hasTable('erp_settings')) {
            return $this->formatCategoryItems($registry, [], [], $scopeType);
        }

        $businessRows = DB::table('erp_settings')
            ->where('business_id', $businessId)
            ->where('scope_type', 'business')
            ->whereNull('scope_id')
            ->where('category', $category)
            ->get()
            ->keyBy('key');

        $overrideRows = ($scopeType !== 'business' && $scopeId !== null)
            ? DB::table('erp_settings')
                ->where('business_id', $businessId)
                ->where('scope_type', $scopeType)
                ->where('scope_id', $scopeId)
                ->where('category', $category)
                ->get()
                ->keyBy('key')
            : collect();

        return $this->formatCategoryItems($registry, $businessRows->all(), $overrideRows->all(), $scopeType);
    }

    private function formatCategoryItems(array $registry, array $businessRows, array $overrideRows, string $scopeType): array
    {
        $items = [];
        foreach ($registry as $key => $def) {
            $bizRow = $businessRows[$key] ?? null;
            $ovrRow = $overrideRows[$key] ?? null;

            $businessValue = $bizRow ? $this->castValue($bizRow->value, $def['type']) : $def['default'];
            $effectiveValue = $ovrRow ? $this->castValue($ovrRow->value, $def['type']) : $businessValue;

            $source = 'Application Default';
            if ($ovrRow) {
                $source = match ($scopeType) {
                    'warehouse' => 'Warehouse Override',
                    'shop' => 'Shop Override',
                    'user' => 'User Preference',
                    default => 'Custom Setting',
                };
            } elseif ($bizRow) {
                $source = 'Business Default';
            }

            $items[] = [
                'key' => $key,
                'label' => $def['label'],
                'description' => $def['description'],
                'type' => $def['type'],
                'default' => $def['default'],
                'value' => $effectiveValue,
                'business_value' => $businessValue,
                'source' => $source,
                'overridable' => $def['overridable'],
                'options' => $def['options'] ?? null,
                'consumer' => $def['consumer'],
                'version' => $ovrRow?->version ?? $bizRow?->version ?? 0,
            ];
        }

        return $items;
    }

    public function saveCategory(
        int $businessId,
        string $category,
        array $values,
        User $user,
        string $scopeType = 'business',
        ?int $scopeId = null,
        ?array $expectedVersions = null
    ): void {
        $registry = array_filter($this->registry(), fn ($def) => $def['category'] === $category);

        DB::transaction(function () use ($businessId, $category, $values, $user, $scopeType, $scopeId, $expectedVersions, $registry) {
            foreach ($values as $key => $rawValue) {
                if (! isset($registry[$key])) {
                    continue;
                }

                $def = $registry[$key];
                $normalized = $this->normalizeForStorage($rawValue, $def['type']);

                $existing = DB::table('erp_settings')
                    ->where('business_id', $businessId)
                    ->where('scope_type', $scopeType)
                    ->where('scope_id', $scopeId)
                    ->where('key', $key)
                    ->lockForUpdate()
                    ->first();

                if ($expectedVersions !== null && isset($expectedVersions[$key])) {
                    $currentVersion = $existing?->version ?? 0;
                    if ((int) $expectedVersions[$key] !== (int) $currentVersion) {
                        throw ValidationException::withMessages([
                            $key => ['This setting was modified by another session. Please reload before saving.'],
                        ]);
                    }
                }

                $previousValue = $existing?->value;
                $nextVersion = ($existing?->version ?? 0) + 1;

                if ($existing) {
                    DB::table('erp_settings')->where('id', $existing->id)->update([
                        'value' => $normalized,
                        'value_type' => $def['type'],
                        'version' => $nextVersion,
                        'updated_by' => $user->id,
                        'updated_at' => now(),
                    ]);
                } else {
                    DB::table('erp_settings')->insert([
                        'business_id' => $businessId,
                        'scope_type' => $scopeType,
                        'scope_id' => $scopeId,
                        'category' => $category,
                        'key' => $key,
                        'value_type' => $def['type'],
                        'value' => $normalized,
                        'version' => 1,
                        'updated_by' => $user->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }

                if ($previousValue !== $normalized) {
                    DB::table('erp_setting_audits')->insert([
                        'business_id' => $businessId,
                        'scope_type' => $scopeType,
                        'scope_id' => $scopeId,
                        'category' => $category,
                        'key' => $key,
                        'previous_value' => $def['sensitive'] ? '[REDACTED]' : $previousValue,
                        'new_value' => $def['sensitive'] ? '[REDACTED]' : $normalized,
                        'version' => $nextVersion,
                        'changed_by' => $user->id,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }
        });

        Cache::forget("erp_settings:{$businessId}");
    }

    public function restoreCategoryDefaults(int $businessId, string $category, User $user, string $scopeType = 'business', ?int $scopeId = null): void
    {
        DB::transaction(function () use ($businessId, $category, $user, $scopeType, $scopeId) {
            $rows = DB::table('erp_settings')
                ->where('business_id', $businessId)
                ->where('scope_type', $scopeType)
                ->where('scope_id', $scopeId)
                ->where('category', $category)
                ->get();

            foreach ($rows as $row) {
                DB::table('erp_setting_audits')->insert([
                    'business_id' => $businessId,
                    'scope_type' => $scopeType,
                    'scope_id' => $scopeId,
                    'category' => $category,
                    'key' => $row->key,
                    'previous_value' => $row->value,
                    'new_value' => null,
                    'version' => $row->version + 1,
                    'changed_by' => $user->id,
                    'reason' => 'Restored category defaults',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::table('erp_settings')
                ->where('business_id', $businessId)
                ->where('scope_type', $scopeType)
                ->where('scope_id', $scopeId)
                ->where('category', $category)
                ->delete();
        });

        Cache::forget("erp_settings:{$businessId}");
    }

    public function getSharedSettings(?int $businessId): array
    {
        if (! $businessId || ! Schema::hasTable('erp_settings')) {
            return [
                'report_default_page_size' => 25,
                'pos_default_selling_mode' => 'retail',
                'pos_require_cashier_shift' => true,
                'pos_default_receipt_size' => '80mm',
                'inventory_expiry_warning_days' => 30,
            ];
        }

        return Cache::remember("erp_settings:{$businessId}", 300, function () use ($businessId) {
            $rows = DB::table('erp_settings')
                ->where('business_id', $businessId)
                ->where('scope_type', 'business')
                ->whereNull('scope_id')
                ->pluck('value', 'key');

            return [
                'report_default_page_size' => (int) ($rows['reports.default_page_size'] ?? 25),
                'pos_default_selling_mode' => (string) ($rows['pos.default_selling_mode'] ?? 'retail'),
                'pos_require_cashier_shift' => filter_var($rows['pos.require_cashier_shift'] ?? true, FILTER_VALIDATE_BOOLEAN),
                'pos_default_receipt_size' => (string) ($rows['pos.default_receipt_size'] ?? '80mm'),
                'inventory_expiry_warning_days' => (int) ($rows['inventory.expiry_warning_days'] ?? 30),
            ];
        });
    }

    public function getDashboardData(int $businessId): array
    {
        $registry = $this->registry();
        $configuredCount = Schema::hasTable('erp_settings')
            ? DB::table('erp_settings')->where('business_id', $businessId)->count()
            : 0;

        $recentChanges = Schema::hasTable('erp_setting_audits')
            ? DB::table('erp_setting_audits as a')
                ->leftJoin('users as u', 'u.id', '=', 'a.changed_by')
                ->where('a.business_id', $businessId)
                ->orderByDesc('a.id')
                ->limit(15)
                ->get([
                    'a.id', 'a.key', 'a.category', 'a.previous_value', 'a.new_value',
                    'a.scope_type', 'a.created_at', 'u.name as changed_by_name',
                ])
                ->all()
            : [];

        $categories = [];
        foreach (self::CATEGORIES as $slug => $meta) {
            $count = count(array_filter($registry, fn ($d) => $d['category'] === $slug));
            $categories[] = [
                'slug' => $slug,
                'label' => $meta['label'],
                'description' => $meta['description'],
                'accent' => $meta['accent'],
                'setting_count' => $count,
            ];
        }

        return [
            'kpis' => [
                'configured_settings' => $configuredCount,
                'active_policies' => count($registry),
                'configuration_issues' => 0,
                'recent_changes' => count($recentChanges),
            ],
            'categories' => $categories,
            'recentChanges' => $recentChanges,
            'searchableSettings' => array_map(fn ($key, $def) => [
                'key' => $key,
                'category' => $def['category'],
                'label' => $def['label'],
                'description' => $def['description'],
            ], array_keys($registry), array_values($registry)),
        ];
    }

    private function castValue(?string $value, string $type): mixed
    {
        if ($value === null) {
            return null;
        }

        return match ($type) {
            'boolean' => filter_var($value, FILTER_VALIDATE_BOOLEAN),
            'integer' => (int) $value,
            'float' => (float) $value,
            default => $value,
        };
    }

    private function normalizeForStorage(mixed $value, string $type): string
    {
        return match ($type) {
            'boolean' => filter_var($value, FILTER_VALIDATE_BOOLEAN) ? '1' : '0',
            'integer' => (string) (int) $value,
            'float' => (string) (float) $value,
            default => (string) ($value ?? ''),
        };
    }
}
