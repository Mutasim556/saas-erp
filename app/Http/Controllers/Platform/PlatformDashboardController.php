<?php

namespace App\Http\Controllers\Platform;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PlatformDashboardController extends Controller
{
    public function dashboard(Request $request): Response
    {
        $period = in_array($request->query('period', '30d'), ['7d', '30d', '90d', 'year'], true)
            ? $request->query('period', '30d')
            : '30d';

        $days = match ($period) {
            '7d' => 7,
            '90d' => 90,
            'year' => 365,
            default => 30,
        };
        $since = now()->subDays($days);

        $totalBusinesses = Schema::hasTable('businesses') ? DB::table('businesses')->count() : 0;
        $activeBusinesses = Schema::hasTable('businesses') ? DB::table('businesses')->where('status', 'active')->count() : 0;
        $pendingBusinesses = Schema::hasTable('businesses') ? DB::table('businesses')->where('status', 'pending')->count() : 0;
        $suspendedBusinesses = Schema::hasTable('businesses') ? DB::table('businesses')->where('status', 'suspended')->count() : 0;
        $registeredUsers = Schema::hasTable('users') ? DB::table('users')->count() : 0;
        $totalShops = Schema::hasTable('shops') ? DB::table('shops')->count() : 0;
        $totalWarehouses = Schema::hasTable('warehouses') ? DB::table('warehouses')->count() : 0;
        $activeAdmins = PlatformAdmin::where('status', 'active')->count();

        $bizRows = Schema::hasTable('businesses')
            ? DB::table('businesses')->where('created_at', '>=', $since)->get(['status', 'created_at'])
            : collect();

        $userRows = Schema::hasTable('users')
            ? DB::table('users')->where('created_at', '>=', $since)->get(['created_at'])
            : collect();

        $growthMap = [];
        foreach ($bizRows as $b) {
            $label = substr((string) $b->created_at, 0, 10);
            if (! isset($growthMap[$label])) {
                $growthMap[$label] = ['label' => $label, 'registrations' => 0, 'activations' => 0];
            }
            $growthMap[$label]['registrations']++;
            if ($b->status === 'active') {
                $growthMap[$label]['activations']++;
            }
        }
        ksort($growthMap);

        $userMap = [];
        foreach ($userRows as $u) {
            $label = substr((string) $u->created_at, 0, 10);
            if (! isset($userMap[$label])) {
                $userMap[$label] = ['label' => $label, 'users' => 0];
            }
            $userMap[$label]['users']++;
        }
        ksort($userMap);

        $statusDistribution = [
            ['name' => 'Active', 'value' => $activeBusinesses, 'color' => '#10B981'],
            ['name' => 'Pending', 'value' => $pendingBusinesses, 'color' => '#F0AC45'],
            ['name' => 'Suspended', 'value' => $suspendedBusinesses, 'color' => '#F43F5E'],
        ];

        $recentBusinesses = Schema::hasTable('businesses')
            ? DB::table('businesses')
                ->orderByDesc('id')
                ->limit(6)
                ->get(['id', 'name', 'slug', 'status', 'created_at'])
                ->all()
            : [];

        $recentActivity = DB::table('platform_audit_logs as l')
            ->leftJoin('platform_admins as a', 'a.id', '=', 'l.admin_id')
            ->orderByDesc('l.id')
            ->limit(10)
            ->get(['l.id', 'l.action', 'l.details', 'l.created_at', 'a.name as admin_name'])
            ->all();

        return Inertia::render('platform/pages/Dashboard', [
            'admin' => $this->currentAdminPayload(),
            'period' => $period,
            'kpis' => [
                'total_businesses' => $totalBusinesses,
                'active_businesses' => $activeBusinesses,
                'registered_users' => $registeredUsers,
                'total_shops' => $totalShops,
                'total_warehouses' => $totalWarehouses,
                'platform_admins' => $activeAdmins,
            ],
            'growthSeries' => array_values($growthMap),
            'userGrowthSeries' => array_values($userMap),
            'statusDistribution' => $statusDistribution,
            'recentBusinesses' => $recentBusinesses,
            'recentActivity' => $recentActivity,
            'health' => [
                'laravel_version' => App::version(),
                'php_version' => PHP_VERSION,
                'database' => 'Available',
                'private_storage' => is_writable(storage_path('app')) ? 'Available' : 'Unavailable',
            ],
        ]);
    }

    public function businesses(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true) ? (int) $request->query('per_page', 10) : 10;

        $query = DB::table('businesses as b')
            ->leftJoin('users as u', 'u.id', '=', 'b.created_by')
            ->when($search !== '', fn ($q) => $q->where('b.name', 'like', "%{$search}%"))
            ->orderByDesc('b.id')
            ->select(['b.id', 'b.name', 'b.slug', 'b.status', 'b.timezone', 'b.created_at', 'u.name as owner_name']);

        return Inertia::render('platform/pages/Businesses', [
            'admin' => $this->currentAdminPayload(),
            'businesses' => $query->paginate($perPage)->withQueryString(),
            'filters' => ['search' => $search],
        ]);
    }

    public function administrators(): Response
    {
        $admins = PlatformAdmin::orderByDesc('id')
            ->get(['id', 'name', 'email', 'role', 'status', 'last_login_at', 'created_at']);

        return Inertia::render('platform/pages/Administrators', [
            'admin' => $this->currentAdminPayload(),
            'administrators' => $admins,
        ]);
    }

    public function storeAdministrator(Request $request): RedirectResponse
    {
        $current = Auth::guard('platform')->user();
        if (! $current || ! $current->isSuperAdmin()) {
            abort(403, 'Only Super Administrators can create platform administrators.');
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:platform_admins,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(['super_admin', 'platform_admin', 'support_admin', 'auditor'])],
        ]);

        $created = PlatformAdmin::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'status' => 'active',
        ]);

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $current->id,
            'action' => 'platform_admin_created',
            'resource_type' => 'PlatformAdmin',
            'resource_id' => (string) $created->id,
            'details' => "Created {$created->role}: {$created->email}",
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('status', 'admin-created');
    }

    public function toggleAdministrator(Request $request, int $id): RedirectResponse
    {
        $current = Auth::guard('platform')->user();
        if (! $current || ! $current->isSuperAdmin()) {
            abort(403);
        }

        $target = PlatformAdmin::findOrFail($id);

        if ($target->isSuperAdmin() && $target->isActive()) {
            $activeSuperCount = PlatformAdmin::where('role', 'super_admin')->where('status', 'active')->count();
            if ($activeSuperCount <= 1) {
                return back()->withErrors(['status' => 'Cannot suspend the final active Super Administrator.']);
            }
        }

        $target->status = $target->isActive() ? 'suspended' : 'active';
        $target->save();

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $current->id,
            'action' => $target->isActive() ? 'platform_admin_reactivated' : 'platform_admin_suspended',
            'resource_type' => 'PlatformAdmin',
            'resource_id' => (string) $target->id,
            'details' => "Changed status of {$target->email} to {$target->status}",
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back();
    }

    public function activity(): Response
    {
        $logs = DB::table('platform_audit_logs as l')
            ->leftJoin('platform_admins as a', 'a.id', '=', 'l.admin_id')
            ->orderByDesc('l.id')
            ->limit(100)
            ->get(['l.id', 'l.action', 'l.resource_type', 'l.details', 'l.ip_address', 'l.created_at', 'a.name as admin_name'])
            ->all();

        return Inertia::render('platform/pages/Activity', [
            'admin' => $this->currentAdminPayload(),
            'logs' => $logs,
        ]);
    }

    public function settings(): Response
    {
        $rows = DB::table('platform_settings')->pluck('value', 'key');

        return Inertia::render('platform/pages/Settings', [
            'admin' => $this->currentAdminPayload(),
            'settings' => [
                'platform_name' => $rows['platform_name'] ?? 'SaaS ERP Platform',
                'support_email' => $rows['support_email'] ?? '',
                'default_language' => $rows['default_language'] ?? 'en',
            ],
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'platform_name' => ['required', 'string', 'max:120'],
            'support_email' => ['nullable', 'email', 'max:160'],
            'default_language' => ['required', Rule::in(['en', 'bn'])],
        ]);

        $admin = Auth::guard('platform')->user();

        foreach ($validated as $key => $val) {
            DB::table('platform_settings')->updateOrInsert(
                ['key' => $key],
                ['value' => (string) ($val ?? ''), 'updated_by' => $admin?->id, 'updated_at' => now(), 'created_at' => now()],
            );
        }

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $admin?->id,
            'action' => 'platform_settings_updated',
            'resource_type' => 'PlatformSetting',
            'details' => 'Updated platform presentation settings.',
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('status', 'platform-settings-updated');
    }

    private function currentAdminPayload(): ?array
    {
        $admin = Auth::guard('platform')->user();

        return $admin ? [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => $admin->role,
        ] : null;
    }
}
