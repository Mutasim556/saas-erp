<?php

namespace Modules\SaaSAdmin\Services\Packages;

use Nwidart\Modules\Facades\Module;

class FeatureCatalogService
{
    public function getAvailableModules(): array
    {
        $modules = [];
        foreach (Module::all() as $module) {
            $name = $module->getName();
            if ($name === 'SaaSAdmin') {
                continue;
            }
            $modules[] = [
                'name' => $name,
                'enabled' => $module->isEnabled(),
                'available' => $module->isEnabled(),
                'description' => $name === 'Grocery'
                    ? 'Complete Grocery POS, Inventory, Purchases, Customers, Suppliers & Accounting.'
                    : "Tenant operational module ({$name}).",
                'feature_count' => count(array_filter($this->getFlatFeatures(), fn ($f) => $f['module'] === $name)),
            ];
        }

        // Future industry modules (marked unavailable until implemented)
        $modules[] = [
            'name' => 'Pharmacy',
            'enabled' => false,
            'available' => false,
            'description' => 'Future Pharmacy & Clinical Dispensing module (unavailable until implemented).',
            'feature_count' => 0,
        ];

        return $modules;
    }

    public function getFeatureCatalog(): array
    {
        return [
            [
                'group' => 'pos_sales',
                'label' => 'POS & Sales',
                'features' => [
                    ['key' => 'pos.basic', 'label' => 'Basic POS Checkout', 'label_bn' => 'বেসিক পিওএস চেকআউট', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'pos.held_invoices', 'label' => 'Held Invoices & Cart Resume', 'label_bn' => 'হোল্ড ইনভয়েস', 'module' => 'Grocery', 'requires' => ['pos.basic']],
                    ['key' => 'pos.returns', 'label' => 'Sales Returns & Credit Notes', 'label_bn' => 'বিক্রয় রিটার্ন', 'module' => 'Grocery', 'requires' => ['pos.basic']],
                    ['key' => 'pos.wholesale', 'label' => 'Wholesale & Customer Group Pricing', 'label_bn' => 'পাইকারি মূল্য নির্ধারণ', 'module' => 'Grocery', 'requires' => ['pos.basic']],
                ],
            ],
            [
                'group' => 'inventory',
                'label' => 'Inventory & Warehouses',
                'features' => [
                    ['key' => 'inventory.products', 'label' => 'Product & Variant Management', 'label_bn' => 'পণ্য ও ভ্যারিয়েন্ট', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'inventory.batch_expiry', 'label' => 'Batch & Expiry Tracking', 'label_bn' => 'ব্যাচ ও মেয়াদ ট্র্যাকিং', 'module' => 'Grocery', 'requires' => ['inventory.products']],
                    ['key' => 'inventory.multi_warehouse', 'label' => 'Multiple Warehouses & Stock Transfer', 'label_bn' => 'মাল্টি-ওয়্যারহাউস ও স্টক ট্রান্সফার', 'module' => 'Grocery', 'requires' => ['inventory.products']],
                    ['key' => 'inventory.repacking', 'label' => 'Bulk-to-Retail Repacking', 'label_bn' => 'রিপ্যাকিং', 'module' => 'Grocery', 'requires' => ['inventory.products']],
                ],
            ],
            [
                'group' => 'purchases_suppliers',
                'label' => 'Purchases & Suppliers',
                'features' => [
                    ['key' => 'purchases.orders', 'label' => 'Purchase Orders & Goods Receiving', 'label_bn' => 'পারচেজ অর্ডার ও রিসিভিং', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'suppliers.ledger', 'label' => 'Supplier Ledger & Payments', 'label_bn' => 'সাপ্লায়ার লেজার', 'module' => 'Grocery', 'requires' => ['purchases.orders']],
                ],
            ],
            [
                'group' => 'customers_finance',
                'label' => 'Customers & Finance',
                'features' => [
                    ['key' => 'customers.credit', 'label' => 'Customer Credit & Collections', 'label_bn' => 'কাস্টমার ক্রেডিট ও কালেকশন', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'finance.registers', 'label' => 'Cash Registers & Daily Closing', 'label_bn' => 'ক্যাশ রেজিস্টার', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'finance.expenses', 'label' => 'Expense & Profit/Loss Tracking', 'label_bn' => 'খরচ ও লাভ-ক্ষতি', 'module' => 'Grocery', 'requires' => []],
                ],
            ],
            [
                'group' => 'reports_security',
                'label' => 'Reports, Printing & Security',
                'features' => [
                    ['key' => 'reports.standard', 'label' => 'Standard Operational Reports', 'label_bn' => 'স্ট্যান্ডার্ড রিপোর্ট', 'module' => 'Grocery', 'requires' => []],
                    ['key' => 'reports.custom', 'label' => 'Custom Report Builder', 'label_bn' => 'কাস্টম রিপোর্ট বিল্ডার', 'module' => 'Grocery', 'requires' => ['reports.standard']],
                    ['key' => 'printing.barcode', 'label' => 'Barcode & Label Designer', 'label_bn' => 'বারকোড ডিজাইনার', 'module' => 'Grocery', 'requires' => ['inventory.products']],
                    ['key' => 'security.roles', 'label' => 'Employee Roles & Permissions', 'label_bn' => 'কর্মচারী রোল ও পারমিশন', 'module' => 'Grocery', 'requires' => []],
                ],
            ],
        ];
    }

    public function getFlatFeatures(): array
    {
        $flat = [];
        foreach ($this->getFeatureCatalog() as $group) {
            foreach ($group['features'] as $f) {
                $f['group'] = $group['group'];
                $f['group_label'] = $group['label'];
                $flat[] = $f;
            }
        }

        return $flat;
    }

    public function getAllFeatureKeys(): array
    {
        return array_column($this->getFlatFeatures(), 'key');
    }

    public function validateDependencies(array $selectedFeatures): array
    {
        $flat = collect($this->getFlatFeatures())->keyBy('key');
        $missing = [];
        foreach ($selectedFeatures as $key) {
            $def = $flat->get($key);
            if (! $def) {
                continue;
            }
            foreach ($def['requires'] as $req) {
                if (! in_array($req, $selectedFeatures, true)) {
                    $missing[] = "{$def['label']} requires {$flat->get($req)['label']} ({$req}).";
                }
            }
        }

        return $missing;
    }
}
