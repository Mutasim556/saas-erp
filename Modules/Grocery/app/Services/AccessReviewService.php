<?php

namespace Modules\Grocery\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AccessReviewService
{
    public const ACTIONS = [
        ['key' => 'products.view', 'module' => 'Products', 'label' => 'View Products', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'products.create', 'module' => 'Products', 'label' => 'Create Products', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'products.edit', 'module' => 'Products', 'label' => 'Edit Products', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'pos.access', 'module' => 'Sales & POS', 'label' => 'Access POS', 'requires_shop' => true, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'pos.post_sale', 'module' => 'Sales & POS', 'label' => 'Post Sale', 'requires_shop' => true, 'requires_warehouse' => false, 'requires_shift' => true],
        ['key' => 'pos.apply_discount', 'module' => 'Sales & POS', 'label' => 'Apply Discount', 'requires_shop' => true, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'inventory.adjust', 'module' => 'Inventory', 'label' => 'Post Stock Adjustment', 'requires_shop' => false, 'requires_warehouse' => true, 'requires_shift' => false],
        ['key' => 'purchases.create', 'module' => 'Purchases', 'label' => 'Post Purchase', 'requires_shop' => false, 'requires_warehouse' => true, 'requires_shift' => false],
        ['key' => 'finance.pay_supplier', 'module' => 'Finance', 'label' => 'Pay Supplier', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'reports.profit', 'module' => 'Reports', 'label' => 'View Profit Reports', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'employees.manage', 'module' => 'Employees', 'label' => 'Manage Employees', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
        ['key' => 'roles.manage', 'module' => 'Roles & Access', 'label' => 'Manage Roles', 'requires_shop' => false, 'requires_warehouse' => false, 'requires_shift' => false],
    ];

    public function getDashboardKpis(int $businessId): array
    {
        if (! Schema::hasTable('grocery_employees')) {
            return [
                'total_employees' => 0,
                'login_enabled' => 0,
                'assigned_roles' => 0,
                'workplace_assigned' => 0,
                'suspended' => 0,
                'access_issues' => 0,
            ];
        }

        $rows = DB::table('grocery_employees')
            ->where('business_id', $businessId)
            ->get(['id', 'status', 'user_id', 'role_id', 'primary_shop_id']);

        $total = $rows->count();
        $loginEnabled = $rows->whereNotNull('user_id')->count();
        $assignedRoles = $rows->whereNotNull('role_id')->count();
        $workplaceAssigned = $rows->whereNotNull('primary_shop_id')->count();
        $suspended = $rows->where('status', 'suspended')->count();
        $accessIssues = $rows->filter(fn ($r) => $r->status === 'active' && (! $r->role_id || ! $r->primary_shop_id))->count();

        return [
            'total_employees' => $total,
            'login_enabled' => $loginEnabled,
            'assigned_roles' => $assignedRoles,
            'workplace_assigned' => $workplaceAssigned,
            'suspended' => $suspended,
            'access_issues' => $accessIssues,
        ];
    }

    public function evaluate(int $businessId, int $employeeId, string $actionKey, array $context = []): array
    {
        $actionMeta = collect(self::ACTIONS)->firstWhere('key', $actionKey);
        if (! $actionMeta) {
            return [
                'employeeId' => (string) $employeeId,
                'actionKey' => $actionKey,
                'decision' => 'unavailable',
                'checks' => [],
                'evaluatedAt' => now()->toIso8601String(),
                'contextSummary' => [],
            ];
        }

        $employee = DB::table('grocery_employees')
            ->where('business_id', $businessId)
            ->where('id', $employeeId)
            ->first();

        if (! $employee) {
            abort(404, 'Employee not found in this business.');
        }

        $checks = [];
        $hasFailure = false;
        $needsContext = false;

        // 1. Business Membership
        $checks[] = [
            'key' => 'business_membership',
            'label' => 'Business Membership',
            'status' => 'passed',
            'explanation' => 'Employee belongs to the active business.',
            'sourceLabel' => 'Business Membership',
        ];

        // 2. Employee Status
        $isActive = ($employee->status ?? 'inactive') === 'active';
        if (! $isActive) {
            $hasFailure = true;
        }
        $checks[] = [
            'key' => 'employee_status',
            'label' => 'Employee Status',
            'status' => $isActive ? 'passed' : 'failed',
            'explanation' => $isActive ? 'Employee account is active.' : 'Employee account is ' . ($employee->status ?? 'inactive') . '.',
            'sourceLabel' => 'Employee Profile',
        ];

        // 3. Login Access
        $hasLogin = ! empty($employee->user_id);
        if (! $hasLogin) {
            $hasFailure = true;
        }
        $checks[] = [
            'key' => 'login_access',
            'label' => 'Login Access',
            'status' => $hasLogin ? 'passed' : 'failed',
            'explanation' => $hasLogin ? 'Independent ERP login account is linked.' : 'Profile-only employee without an active login account.',
            'sourceLabel' => 'Authentication Guard',
        ];

        // 4. Required Permission
        $hasPermission = false;
        $roleName = 'Unassigned';
        if (! empty($employee->role_id) && Schema::hasTable('grocery_roles')) {
            $role = DB::table('grocery_roles')->where('id', $employee->role_id)->first();
            if ($role) {
                $roleName = $role->name;
                $perms = json_decode($role->permissions ?? '[]', true) ?: [];
                $hasPermission = in_array($actionKey, $perms, true) || in_array('*', $perms, true);
            }
        }
        if (! $hasPermission) {
            $hasFailure = true;
        }
        $checks[] = [
            'key' => 'required_permission',
            'label' => 'Required Permission',
            'status' => $hasPermission ? 'passed' : 'failed',
            'explanation' => $hasPermission ? "Granted via role: {$roleName}." : "Missing permission ({$actionKey}) on role: {$roleName}.",
            'sourceLabel' => "Role: {$roleName}",
        ];

        // 5. Shop Assignment
        $shopId = ! empty($context['shop_id']) ? (int) $context['shop_id'] : null;
        if ($actionMeta['requires_shop']) {
            if (! $shopId) {
                $needsContext = true;
                $checks[] = [
                    'key' => 'shop_assignment',
                    'label' => 'Shop Assignment',
                    'status' => 'not_evaluated',
                    'explanation' => 'Select a target shop to evaluate workplace authorization.',
                    'sourceLabel' => 'Workplace Context',
                ];
            } else {
                $authorizedShop = ((int) ($employee->primary_shop_id ?? 0) === $shopId);
                if (! $authorizedShop && Schema::hasTable('grocery_employee_shops')) {
                    $authorizedShop = DB::table('grocery_employee_shops')
                        ->where('employee_id', $employee->id)
                        ->where('shop_id', $shopId)
                        ->exists();
                }
                if (! $authorizedShop) {
                    $hasFailure = true;
                }
                $checks[] = [
                    'key' => 'shop_assignment',
                    'label' => 'Shop Assignment',
                    'status' => $authorizedShop ? 'passed' : 'failed',
                    'explanation' => $authorizedShop ? 'Employee is authorized for the selected shop.' : 'Employee is not assigned to the selected shop.',
                    'sourceLabel' => 'Workplace Assignment',
                ];
            }
        } else {
            $checks[] = [
                'key' => 'shop_assignment',
                'label' => 'Shop Assignment',
                'status' => 'not_applicable',
                'explanation' => 'Selected action does not require a shop context.',
                'sourceLabel' => null,
            ];
        }

        // 6. Cashier Shift
        if ($actionMeta['requires_shift']) {
            $hasOpenShift = false;
            if (! empty($employee->user_id) && Schema::hasTable('grocery_cashier_shifts')) {
                $hasOpenShift = DB::table('grocery_cashier_shifts')
                    ->where('business_id', $businessId)
                    ->where('user_id', $employee->user_id)
                    ->where('status', 'open')
                    ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
                    ->exists();
            }
            if (! $hasOpenShift) {
                $hasFailure = true;
            }
            $checks[] = [
                'key' => 'cashier_shift',
                'label' => 'Cashier Shift',
                'status' => $hasOpenShift ? 'passed' : 'failed',
                'explanation' => $hasOpenShift ? 'Employee has an eligible open cashier shift.' : 'No open cashier shift found for this employee.',
                'sourceLabel' => 'G079 Cashier Shift',
            ];
        } else {
            $checks[] = [
                'key' => 'cashier_shift',
                'label' => 'Cashier Shift',
                'status' => 'not_applicable',
                'explanation' => 'Selected action does not require an open cashier shift.',
                'sourceLabel' => null,
            ];
        }

        $decision = 'allowed';
        if ($hasFailure) {
            $decision = 'denied';
        } elseif ($needsContext) {
            $decision = 'context_required';
        }

        return [
            'employeeId' => (string) $employee->id,
            'actionKey' => $actionKey,
            'decision' => $decision,
            'checks' => $checks,
            'evaluatedAt' => now()->toIso8601String(),
            'contextSummary' => [
                'shop_id' => $shopId ? (string) $shopId : null,
                'warehouse_id' => ! empty($context['warehouse_id']) ? (string) $context['warehouse_id'] : null,
            ],
        ];
    }
}
