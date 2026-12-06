<?php

namespace Modules\Grocery\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class EmployeeManagementService
{
    public function dashboard(int $businessId): array
    {
        $total = DB::table('grocery_employees')->where('business_id', $businessId)->count();
        $active = DB::table('grocery_employees')->where('business_id', $businessId)->where('status', 'active')->count();
        $loginEnabled = DB::table('grocery_employees')->where('business_id', $businessId)->where('login_enabled', true)->count();
        $suspended = DB::table('grocery_employees')->where('business_id', $businessId)->where('status', 'suspended')->count();

        $activeShifts = Schema::hasTable('grocery_cashier_shifts')
            ? DB::table('grocery_cashier_shifts')->where('business_id', $businessId)->where('status', 'open')->count()
            : 0;

        $recent = $this->list($businessId, ['per_page' => 5])['rows'];

        return [
            'kpis' => [
                'total_employees' => $total,
                'active_employees' => $active,
                'login_enabled' => $loginEnabled,
                'active_shifts' => $activeShifts,
                'pending_invitations' => 0,
                'suspended_accounts' => $suspended,
            ],
            'recent_employees' => $recent,
        ];
    }

    public function list(int $businessId, array $filters = []): array
    {
        $q = DB::table('grocery_employees as e')
            ->leftJoin('grocery_roles as r', 'r.id', '=', 'e.role_id')
            ->leftJoin('shops as s', 's.id', '=', 'e.primary_shop_id')
            ->where('e.business_id', $businessId);

        if (!empty($filters['search'])) {
            $term = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($term) {
                $w->where('e.name', 'like', $term)
                    ->orWhere('e.employee_code', 'like', $term)
                    ->orWhere('e.mobile', 'like', $term)
                    ->orWhere('e.email', 'like', $term);
            });
        }
        if (!empty($filters['status'])) {
            $q->where('e.status', $filters['status']);
        }

        $total = (clone $q)->count();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $rows = $q->select([
            'e.id',
            'e.employee_code',
            'e.name',
            'e.mobile',
            'e.email',
            'e.designation',
            'e.department',
            'e.employment_type',
            'e.joining_date',
            'e.login_enabled',
            'e.status',
            'r.name as role_name',
            's.name as shop_name',
        ])
            ->orderByDesc('e.id')
            ->offset(($page - 1) * $perPage)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => (array) $r)
            ->all();

        return [
            'rows' => $rows,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function formOptions(int $businessId): array
    {
        $roles = DB::table('grocery_roles')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name', 'description'])
            ->map(fn ($r) => (array) $r)
            ->all();

        $shops = Schema::hasTable('shops')
            ? DB::table('shops')->where('business_id', $businessId)->orderBy('name')->get(['id', 'name'])->map(fn ($r) => (array) $r)->all()
            : [];

        return [
            'roles' => $roles,
            'shops' => $shops,
        ];
    }

    public function create(int $businessId, array $data): int
    {
        $userId = null;
        if (!empty($data['login_enabled']) && !empty($data['email'])) {
            $user = User::where('email', $data['email'])->first();
            if (!$user) {
                $user = User::create([
                    'name' => $data['name'],
                    'email' => $data['email'],
                    'password' => Hash::make($data['password'] ?? Str::random(16)),
                ]);
            }
            $userId = $user->id;

            $existsMembership = DB::table('business_users')
                ->where('business_id', $businessId)
                ->where('user_id', $userId)
                ->exists();

            if (!$existsMembership) {
                DB::table('business_users')->insert([
                    'business_id' => $businessId,
                    'user_id' => $userId,
                    'role' => 'staff',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        $code = $data['employee_code'] ?? ('EMP-' . str_pad((string) (DB::table('grocery_employees')->where('business_id', $businessId)->count() + 1), 4, '0', STR_PAD_LEFT));

        return DB::table('grocery_employees')->insertGetId([
            'business_id' => $businessId,
            'user_id' => $userId,
            'role_id' => !empty($data['role_id']) ? (int) $data['role_id'] : null,
            'employee_code' => $code,
            'name' => $data['name'],
            'mobile' => $data['mobile'] ?? null,
            'email' => $data['email'] ?? null,
            'designation' => $data['designation'] ?? null,
            'department' => $data['department'] ?? null,
            'employment_type' => $data['employment_type'] ?? 'full_time',
            'joining_date' => $data['joining_date'] ?? now()->toDateString(),
            'primary_shop_id' => !empty($data['primary_shop_id']) ? (int) $data['primary_shop_id'] : null,
            'login_enabled' => !empty($data['login_enabled']),
            'status' => $data['status'] ?? 'active',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
