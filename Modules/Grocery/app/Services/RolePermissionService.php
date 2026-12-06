<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class RolePermissionService
{
    public function permissionRegistry(): array
    {
        return [
            ['module' => 'Products', 'key' => 'grocery.products.view', 'label' => 'View Products', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Products', 'key' => 'grocery.products.create', 'label' => 'Create Products', 'group' => 'Draft Management', 'sensitive' => false],
            ['module' => 'Products', 'key' => 'grocery.products.edit', 'label' => 'Edit Products', 'group' => 'Draft Management', 'sensitive' => false],
            ['module' => 'Products', 'key' => 'grocery.products.pricing', 'label' => 'Manage Selling Prices', 'group' => 'Administration', 'sensitive' => true],
            ['module' => 'Products', 'key' => 'grocery.products.cost', 'label' => 'View Acquisition Costs', 'group' => 'Sensitive Data', 'sensitive' => true],
            ['module' => 'Inventory', 'key' => 'grocery.inventory.view', 'label' => 'View Stock & Movements', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Inventory', 'key' => 'grocery.inventory.valuation', 'label' => 'View Inventory Valuation', 'group' => 'Sensitive Data', 'sensitive' => true],
            ['module' => 'Inventory', 'key' => 'grocery.inventory.transfer', 'label' => 'Request & Receive Transfers', 'group' => 'Draft Management', 'sensitive' => false],
            ['module' => 'Inventory', 'key' => 'grocery.inventory.adjust', 'label' => 'Post Stock Adjustments', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Inventory', 'key' => 'grocery.inventory.losses', 'label' => 'Manage Damage & Expiry', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Purchases', 'key' => 'grocery.purchases.view', 'label' => 'View Purchases', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Purchases', 'key' => 'grocery.purchases.create', 'label' => 'Create Draft Purchase', 'group' => 'Draft Management', 'sensitive' => false],
            ['module' => 'Purchases', 'key' => 'grocery.purchases.approve', 'label' => 'Approve Purchase', 'group' => 'Approval', 'sensitive' => true],
            ['module' => 'Purchases', 'key' => 'grocery.purchases.post', 'label' => 'Post Purchases', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Purchases', 'key' => 'grocery.purchases.return', 'label' => 'Create Purchase Returns', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Suppliers', 'key' => 'grocery.suppliers.view', 'label' => 'View Suppliers', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Suppliers', 'key' => 'grocery.suppliers.payables', 'label' => 'View Supplier Payables', 'group' => 'Sensitive Data', 'sensitive' => true],
            ['module' => 'Suppliers', 'key' => 'grocery.suppliers.payment', 'label' => 'Make Supplier Payment', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Customers', 'key' => 'grocery.customers.view', 'label' => 'View Customers', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Customers', 'key' => 'grocery.customers.credit', 'label' => 'Approve Customer Credit', 'group' => 'Approval', 'sensitive' => true],
            ['module' => 'Customers', 'key' => 'grocery.customers.collect', 'label' => 'Collect Customer Payment', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.access', 'label' => 'Access POS', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.post', 'label' => 'Post POS Sale', 'group' => 'Financial Posting', 'sensitive' => false],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.discount', 'label' => 'Apply POS Discounts', 'group' => 'Approval', 'sensitive' => true],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.price_override', 'label' => 'Override Selling Price', 'group' => 'Approval', 'sensitive' => true],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.credit_sale', 'label' => 'Post Credit Sale', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Sales & POS', 'key' => 'grocery.pos.return', 'label' => 'Approve Sales Return & Refund', 'group' => 'Approval', 'sensitive' => true],
            ['module' => 'Cash Registers', 'key' => 'grocery.registers.shift', 'label' => 'Open & Close Own Shift', 'group' => 'Financial Posting', 'sensitive' => false],
            ['module' => 'Cash Registers', 'key' => 'grocery.registers.manage', 'label' => 'Approve Other Shift Closures', 'group' => 'Administration', 'sensitive' => true],
            ['module' => 'Expenses', 'key' => 'grocery.expenses.view', 'label' => 'View Operating Expenses', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Expenses', 'key' => 'grocery.expenses.post', 'label' => 'Post & Approve Expenses', 'group' => 'Financial Posting', 'sensitive' => true],
            ['module' => 'Finance', 'key' => 'grocery.finance.view', 'label' => 'View Profit & Loss & Cash Flow', 'group' => 'Sensitive Data', 'sensitive' => true],
            ['module' => 'Finance', 'key' => 'grocery.finance.cashbook', 'label' => 'View Cashbook & Accounts', 'group' => 'Sensitive Data', 'sensitive' => true],
            ['module' => 'Reports', 'key' => 'grocery.reports.center', 'label' => 'Access Report Center & Builder', 'group' => 'Read Access', 'sensitive' => false],
            ['module' => 'Reports', 'key' => 'grocery.reports.export', 'label' => 'Export & Download Reports', 'group' => 'Administration', 'sensitive' => true],
            ['module' => 'Employees & Roles', 'key' => 'grocery.employees.manage', 'label' => 'Manage Employees & Workplaces', 'group' => 'Administration', 'sensitive' => true],
            ['module' => 'Employees & Roles', 'key' => 'grocery.roles.manage', 'label' => 'Manage Roles & Permissions', 'group' => 'Administration', 'sensitive' => true],
        ];
    }

    public function roleTemplates(): array
    {
        return [
            ['id' => 'tpl_shop_manager', 'name' => 'Shop Manager', 'description' => 'Full shop operations, POS approvals, purchases, and staff supervision.', 'permissions' => ['grocery.products.view', 'grocery.inventory.view', 'grocery.purchases.view', 'grocery.purchases.create', 'grocery.purchases.approve', 'grocery.pos.access', 'grocery.pos.post', 'grocery.pos.discount', 'grocery.pos.return', 'grocery.registers.shift', 'grocery.registers.manage', 'grocery.reports.center']],
            ['id' => 'tpl_senior_cashier', 'name' => 'Senior Cashier', 'description' => 'POS sales, discounts, customer collections, and own shift management.', 'permissions' => ['grocery.products.view', 'grocery.customers.view', 'grocery.customers.collect', 'grocery.pos.access', 'grocery.pos.post', 'grocery.pos.discount', 'grocery.registers.shift']],
            ['id' => 'tpl_junior_cashier', 'name' => 'Junior Cashier', 'description' => 'Standard POS sales and own shift operations without discount overrides.', 'permissions' => ['grocery.products.view', 'grocery.customers.view', 'grocery.pos.access', 'grocery.pos.post', 'grocery.registers.shift']],
            ['id' => 'tpl_inventory_manager', 'name' => 'Inventory Manager', 'description' => 'Stock movements, transfers, adjustments, and damage/expiry management.', 'permissions' => ['grocery.products.view', 'grocery.inventory.view', 'grocery.inventory.valuation', 'grocery.inventory.transfer', 'grocery.inventory.adjust', 'grocery.inventory.losses']],
            ['id' => 'tpl_accountant', 'name' => 'Accountant', 'description' => 'Financial statements, expenses, payables, receivables, and exports.', 'permissions' => ['grocery.suppliers.payables', 'grocery.suppliers.payment', 'grocery.customers.collect', 'grocery.expenses.view', 'grocery.expenses.post', 'grocery.finance.view', 'grocery.finance.cashbook', 'grocery.reports.center', 'grocery.reports.export']],
            ['id' => 'tpl_read_only', 'name' => 'Read-Only Auditor', 'description' => 'View-only access across products, inventory, purchases, and reports.', 'permissions' => ['grocery.products.view', 'grocery.inventory.view', 'grocery.purchases.view', 'grocery.suppliers.view', 'grocery.customers.view', 'grocery.expenses.view', 'grocery.reports.center']],
        ];
    }

    public function listRoles(int $businessId): array
    {
        return DB::table('grocery_roles')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get()
            ->map(function ($r) {
                $perms = json_decode($r->permissions ?? '[]', true) ?: [];
                $empCount = DB::table('grocery_employees')->where('role_id', $r->id)->count();
                return [
                    'id' => (int) $r->id,
                    'name' => $r->name,
                    'slug' => $r->slug,
                    'description' => $r->description,
                    'is_system' => (bool) $r->is_system,
                    'permissions' => $perms,
                    'permission_count' => count($perms),
                    'employee_count' => $empCount,
                ];
            })
            ->all();
    }

    public function createRole(int $businessId, array $data): int
    {
        $slug = Str::slug($data['name']) . '-' . substr(uniqid(), -4);

        return DB::table('grocery_roles')->insertGetId([
            'business_id' => $businessId,
            'name' => $data['name'],
            'slug' => $slug,
            'description' => $data['description'] ?? null,
            'is_system' => false,
            'permissions' => json_encode(array_values($data['permissions'] ?? [])),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
