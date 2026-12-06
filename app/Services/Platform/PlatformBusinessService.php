<?php

namespace App\Services\Platform;

use App\Models\PlatformAdmin;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Modules\Business\Models\Business;

class PlatformBusinessService
{
    public function getDirectoryData(array $filters = []): array
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $status = trim((string) ($filters['status'] ?? ''));
        $businessType = trim((string) ($filters['business_type'] ?? ''));
        $period = trim((string) ($filters['period'] ?? '30d'));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;
        $sortBy = in_array($filters['sort_by'] ?? '', ['id', 'name', 'status', 'created_at'], true) ? $filters['sort_by'] : 'id';
        $sortDir = ($filters['sort_dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';

        $periodStart = match ($period) {
            'today' => now()->startOfDay(),
            'yesterday' => now()->subDay()->startOfDay(),
            '7d' => now()->subDays(7),
            '90d' => now()->subDays(90),
            'this_month' => now()->startOfMonth(),
            'this_year' => now()->startOfYear(),
            'all' => null,
            default => now()->subDays(30),
        };

        $hasTypeCol = Schema::hasColumn('businesses', 'business_type');
        $hasCodeCol = Schema::hasColumn('businesses', 'code');
        $hasLogoCol = Schema::hasColumn('businesses', 'logo_path');

        $query = DB::table('businesses as b')
            ->leftJoin('users as u', 'u.id', '=', 'b.created_by')
            ->when($search !== '', function ($q) use ($search, $hasCodeCol) {
                $q->where(function ($sub) use ($search, $hasCodeCol) {
                    $sub->where('b.name', 'like', "%{$search}%")
                        ->orWhere('u.name', 'like', "%{$search}%")
                        ->orWhere('u.email', 'like', "%{$search}%");
                    if ($hasCodeCol) {
                        $sub->orWhere('b.code', 'like', "%{$search}%");
                    }
                });
            })
            ->when($status !== '', fn ($q) => $q->where('b.status', $status))
            ->when($businessType !== '' && $hasTypeCol, fn ($q) => $q->where('b.business_type', $businessType))
            ->when($periodStart !== null, fn ($q) => $q->where('b.created_at', '>=', $periodStart))
            ->orderBy("b.{$sortBy}", $sortDir);

        $selectCols = [
            'b.id',
            'b.name',
            'b.slug',
            'b.status',
            'b.timezone',
            'b.created_at',
            'u.name as owner_name',
            'u.email as owner_email',
        ];
        if ($hasTypeCol) $selectCols[] = 'b.business_type';
        if ($hasCodeCol) $selectCols[] = 'b.code';
        if ($hasLogoCol) $selectCols[] = 'b.logo_path';
        if (Schema::hasColumn('businesses', 'phone')) $selectCols[] = 'b.phone';
        if (Schema::hasColumn('businesses', 'email')) $selectCols[] = 'b.email';
        if (Schema::hasColumn('businesses', 'address')) $selectCols[] = 'b.address';
        if (Schema::hasColumn('businesses', 'country')) $selectCols[] = 'b.country';

        $paginated = $query->select($selectCols)->paginate($perPage)->withQueryString();

        $shopCounts = Schema::hasTable('shops')
            ? DB::table('shops')->selectRaw('business_id, count(*) as cnt')->groupBy('business_id')->pluck('cnt', 'business_id')
            : collect();
        $whCounts = Schema::hasTable('warehouses')
            ? DB::table('warehouses')->selectRaw('business_id, count(*) as cnt')->groupBy('business_id')->pluck('cnt', 'business_id')
            : collect();

        $paginated->getCollection()->transform(function ($row) use ($shopCounts, $whCounts) {
            $row->shop_count = (int) ($shopCounts[$row->id] ?? 0);
            $row->warehouse_count = (int) ($whCounts[$row->id] ?? 0);
            $row->business_type = $row->business_type ?? 'grocery';
            $row->onboarding_progress = ($row->owner_email ? 50 : 0) + ($row->shop_count > 0 ? 25 : 0) + ($row->status === 'active' ? 25 : 0);
            return $row;
        });

        $total = DB::table('businesses')->count();
        $active = DB::table('businesses')->where('status', 'active')->count();
        $pending = DB::table('businesses')->whereIn('status', ['pending', 'inactive'])->count();
        $suspended = DB::table('businesses')->where('status', 'suspended')->count();
        $newRegs = DB::table('businesses')->when($periodStart !== null, fn ($q) => $q->where('created_at', '>=', $periodStart))->count();
        $owners = DB::table('businesses')->whereNotNull('created_by')->distinct('created_by')->count('created_by');

        $growthSeries = DB::table('businesses')
            ->selectRaw("DATE(created_at) as day, count(*) as registrations, sum(case when status = 'active' then 1 else 0 end) as activations")
            ->when($periodStart !== null, fn ($q) => $q->where('created_at', '>=', $periodStart))
            ->groupBy('day')
            ->orderBy('day')
            ->limit(30)
            ->get()
            ->map(fn ($r) => [
                'date' => $r->day,
                'registrations' => (int) $r->registrations,
                'activations' => (int) $r->activations,
            ])
            ->all();

        $categoryRanking = $hasTypeCol
            ? DB::table('businesses')
                ->selectRaw("coalesce(business_type, 'grocery') as category, count(*) as count")
                ->groupBy('category')
                ->orderByDesc('count')
                ->get()
                ->map(fn ($r) => [
                    'category' => ucfirst((string) $r->category),
                    'key' => (string) $r->category,
                    'count' => (int) $r->count,
                    'percentage' => $total > 0 ? round(($r->count / $total) * 100, 1) : 0,
                ])
                ->all()
            : [['category' => 'Grocery', 'key' => 'grocery', 'count' => $total, 'percentage' => $total > 0 ? 100 : 0]];

        $locationDistribution = DB::table('businesses as b')
            ->orderByDesc('b.id')
            ->limit(6)
            ->get(['b.id', 'b.name'])
            ->map(fn ($b) => [
                'name' => Str::limit($b->name, 16),
                'shops' => (int) ($shopCounts[$b->id] ?? 0),
                'warehouses' => (int) ($whCounts[$b->id] ?? 0),
            ])
            ->all();

        $ownerGrowth = DB::table('businesses')
            ->selectRaw('DATE(created_at) as day, count(distinct created_by) as owners')
            ->when($periodStart !== null, fn ($q) => $q->where('created_at', '>=', $periodStart))
            ->groupBy('day')
            ->orderBy('day')
            ->limit(30)
            ->get()
            ->map(fn ($r) => ['date' => $r->day, 'owners' => (int) $r->owners])
            ->all();

        $recentLifecycle = Schema::hasTable('platform_audit_logs')
            ? DB::table('platform_audit_logs as l')
                ->leftJoin('platform_admins as a', 'a.id', '=', 'l.admin_id')
                ->where('l.resource_type', 'Business')
                ->orderByDesc('l.id')
                ->limit(8)
                ->get(['l.id', 'l.action', 'l.resource_id', 'l.details', 'l.created_at', 'a.name as actor_name'])
                ->all()
            : [];

        return [
            'kpis' => [
                'total_businesses' => $total,
                'active_businesses' => $active,
                'pending_activation' => $pending,
                'suspended_businesses' => $suspended,
                'new_registrations' => $newRegs,
                'business_owners' => $owners,
            ],
            'businesses' => $paginated,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'business_type' => $businessType,
                'period' => $period,
                'per_page' => $perPage,
                'sort_by' => $sortBy,
                'sort_dir' => $sortDir,
            ],
            'analytics' => [
                'growthSeries' => $growthSeries,
                'lifecycleDistribution' => [
                    ['name' => 'Active', 'key' => 'active', 'value' => $active, 'color' => '#10B981'],
                    ['name' => 'Pending Activation', 'key' => 'inactive', 'value' => $pending, 'color' => '#F59E0B'],
                    ['name' => 'Suspended', 'key' => 'suspended', 'value' => $suspended, 'color' => '#F43F5E'],
                ],
                'categoryRanking' => $categoryRanking,
                'onboardingStages' => [
                    ['stage' => 'Registered', 'count' => $total],
                    ['stage' => 'Owner Assigned', 'count' => $owners],
                    ['stage' => 'Locations Configured', 'count' => $shopCounts->filter(fn ($c) => $c > 0)->count()],
                    ['stage' => 'Activated', 'count' => $active],
                ],
                'locationDistribution' => $locationDistribution,
                'ownerGrowth' => $ownerGrowth,
                'recentLifecycle' => $recentLifecycle,
            ],
        ];
    }

    public function updateBusiness(int $id, array $data, PlatformAdmin $admin): void
    {
        DB::transaction(function () use ($id, $data, $admin) {
            $business = Business::findOrFail($id);
            $updates = [
                'name' => $data['name'],
                'timezone' => $data['timezone'] ?? $business->timezone,
            ];
            foreach (['name_bn', 'business_type', 'phone', 'email', 'address'] as $col) {
                if (array_key_exists($col, $data) && Schema::hasColumn('businesses', $col)) {
                    $updates[$col] = $data[$col];
                }
            }
            $business->update($updates);

            if (Schema::hasTable('platform_audit_logs')) {
                $nextAuditId = (int) (DB::table('platform_audit_logs')->max('id') ?? 0) + 1;
                DB::table('platform_audit_logs')->insert([
                    'id' => $nextAuditId,
                    'admin_id' => $admin->id,
                    'action' => 'business_updated',
                    'resource_type' => 'Business',
                    'resource_id' => (string) $business->id,
                    'details' => "Updated metadata for {$business->name}",
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        });
    }

    public function exportBusinessesCsv(array $filters = []): string
    {
        $data = $this->getDirectoryData(array_merge($filters, ['per_page' => 100]));
        $rows = $data['businesses']->items();
        $escape = static function (?string $val): string {
            $v = (string) ($val ?? '');
            if ($v !== '' && in_array($v[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
                $v = "'" . $v;
            }
            return '"' . str_replace('"', '""', $v) . '"';
        };

        $lines = ['ID,Name,Type,Owner,Email,Shops,Warehouses,Status,Created At'];
        foreach ($rows as $r) {
            $lines[] = implode(',', [
                $r->id,
                $escape($r->name),
                $escape($r->business_type ?? 'grocery'),
                $escape($r->owner_name),
                $escape($r->owner_email),
                $r->shop_count ?? 0,
                $r->warehouse_count ?? 0,
                $escape((string) $r->status),
                $escape((string) $r->created_at),
            ]);
        }

        return implode("\n", $lines);
    }

    public function getEligibleOwners(): array
    {
        return User::query()
            ->select(['id', 'name', 'email'])
            ->withCount('businesses')
            ->orderBy('name')
            ->limit(100)
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'businesses_count' => (int) ($u->businesses_count ?? 0),
            ])
            ->all();
    }

    public function registerBusiness(array $data, PlatformAdmin $admin): array
    {
        return DB::transaction(function () use ($data, $admin) {
            $ownerMode = $data['owner_mode'] ?? 'new';

            if ($ownerMode === 'existing') {
                $owner = User::find((int) ($data['owner_id'] ?? 0));
                if (! $owner) {
                    throw ValidationException::withMessages([
                        'owner_id' => 'Selected existing owner account was not found.',
                    ]);
                }
                $invitationStatus = 'Assigned existing account';
            } else {
                $existing = User::where('email', $data['owner_email'])->first();
                if ($existing) {
                    throw ValidationException::withMessages([
                        'owner_email' => 'An account with this email already exists. Switch to "Assign Existing Owner" to link it.',
                    ]);
                }
                $nextUserId = (int) (DB::table('users')->max('id') ?? 0) + 1;
                $owner = User::forceCreate([
                    'id' => $nextUserId,
                    'name' => $data['owner_name'],
                    'email' => $data['owner_email'],
                    'password' => Hash::make(Str::random(24)),
                    'email_verified_at' => now(),
                ]);
                $invitationStatus = 'Owner account provisioned (password setup required)';
            }

            $baseSlug = Str::slug($data['name']);
            $slug = $baseSlug . '-' . strtolower(Str::random(4));
            $canActivate = in_array($admin->role ?? '', ['super_admin', 'platform_admin', 'admin'], true);
            $activateNow = $canActivate && (bool) ($data['activate_immediately'] ?? false);
            $status = $activateNow ? 'active' : 'inactive';

            $ownerId = $owner->id ?: $nextUserId ?? 0;

            $businessAttributes = [
                'name' => $data['name'],
                'slug' => $slug,
                'created_by' => $ownerId,
                'status' => $status,
                'timezone' => $data['timezone'] ?? 'Asia/Dhaka',
            ];

            $optionalColumns = [
                'code' => $data['code'] ?? ('BIZ-' . strtoupper(Str::random(6))),
                'name_bn' => $data['name_bn'] ?? null,
                'business_type' => $data['business_type'] ?? 'grocery',
                'phone' => $data['phone'] ?? null,
                'email' => $data['email'] ?? null,
                'address' => $data['address'] ?? null,
                'district' => $data['district'] ?? null,
                'country' => $data['country'] ?? 'Bangladesh',
                'description' => $data['description'] ?? null,
                'currency' => $data['currency'] ?? 'BDT',
                'language' => $data['language'] ?? 'en',
                'logo_path' => $data['logo_path'] ?? null,
            ];

            foreach ($optionalColumns as $col => $val) {
                if (Schema::hasColumn('businesses', $col)) {
                    $businessAttributes[$col] = $val;
                }
            }

            if (Schema::hasColumn('businesses', 'settings')) {
                $businessAttributes['settings'] = json_encode([
                    'date_display' => $data['date_display'] ?? 'date',
                    'date_format' => $data['date_format'] ?? 'd M Y',
                    'initial_theme' => $data['initial_theme'] ?? 'emerald',
                    'language' => $data['language'] ?? 'en',
                ]);
            }

            $business = Business::create($businessAttributes);

            $owner->businesses()->attach($business->id, [
                'role' => 'owner',
                'status' => 'active',
            ]);

            $createdShopIds = [];
            $shops = $data['shops'] ?? [];
            if (Schema::hasTable('shops')) {
                $nextShopId = (int) (DB::table('shops')->max('id') ?? 0);
                foreach ($shops as $index => $shop) {
                    $nextShopId++;
                    DB::table('shops')->insert([
                        'id' => $nextShopId,
                        'business_id' => $business->id,
                        'created_by' => $ownerId,
                        'name' => $shop['name'],
                        'slug' => Str::slug($shop['name']) . '-' . strtolower(Str::random(4)),
                        'code' => ! empty($shop['code']) ? $shop['code'] : ('SHP-' . strtoupper(Str::random(4))),
                        'is_primary' => $index === 0,
                        'status' => $shop['status'] ?? 'active',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    $createdShopIds[$index] = $nextShopId;
                }
            }

            $warehouses = $data['warehouses'] ?? [];
            if (Schema::hasTable('warehouses')) {
                $nextWhId = (int) (DB::table('warehouses')->max('id') ?? 0);
                foreach ($warehouses as $wh) {
                    $nextWhId++;
                    $whPayload = [
                        'id' => $nextWhId,
                        'business_id' => $business->id,
                        'created_by' => $ownerId,
                        'name' => $wh['name'],
                        'code' => ! empty($wh['code']) ? $wh['code'] : ('WH-' . strtoupper(Str::random(4))),
                        'status' => $wh['status'] ?? 'active',
                        'created_at' => now(),
                        'updated_at' => now(),
                    ];
                    if (isset($wh['shop_index'], $createdShopIds[$wh['shop_index']]) && Schema::hasColumn('warehouses', 'shop_id')) {
                        $whPayload['shop_id'] = $createdShopIds[$wh['shop_index']];
                    }
                    DB::table('warehouses')->insert($whPayload);
                }
            }

            $nextAuditId = (int) (DB::table('platform_audit_logs')->max('id') ?? 0) + 1;
            DB::table('platform_audit_logs')->insert([
                'id' => $nextAuditId,
                'admin_id' => $admin->id,
                'action' => 'business_registered',
                'resource_type' => 'Business',
                'resource_id' => (string) $business->id,
                'details' => "Registered {$business->name} (" . ($business->status->value ?? $business->status) . ") for owner {$owner->email}",
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return [
                'business_id' => $business->id,
                'reference' => $optionalColumns['code'],
                'name' => $business->name,
                'owner_name' => $owner->name,
                'owner_email' => $owner->email,
                'shop_count' => count($createdShopIds),
                'warehouse_count' => count($warehouses),
                'status' => $status,
                'invitation_status' => $invitationStatus,
            ];
        });
    }

    public function transitionStatus(int $businessId, string $targetStatus, string $reason, PlatformAdmin $admin): Business
    {
        $business = Business::findOrFail($businessId);
        $current = $business->status instanceof \BackedEnum ? $business->status->value : (string) $business->status;

        $allowed = match ($current) {
            'pending' => ['active', 'suspended'],
            'active' => ['suspended'],
            'suspended' => ['active'],
            default => [],
        };

        if (! in_array($targetStatus, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => ["Cannot transition business from {$current} to {$targetStatus}."],
            ]);
        }

        $business->status = $targetStatus;
        $business->save();

        $action = match ($targetStatus) {
            'suspended' => 'business_suspended',
            'active' => $current === 'suspended' ? 'business_reactivated' : 'business_activated',
            default => 'business_status_changed',
        };

        DB::table('platform_audit_logs')->insert([
            'admin_id' => $admin->id,
            'action' => $action,
            'resource_type' => 'Business',
            'resource_id' => (string) $business->id,
            'details' => "{$business->name}: {$current} -> {$targetStatus}. Reason: {$reason}",
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return $business;
    }

    public function getLifecycleHistory(array $filters = []): array
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $businessId = trim((string) ($filters['business_id'] ?? ''));
        $action = trim((string) ($filters['action'] ?? ''));
        $adminId = trim((string) ($filters['admin_id'] ?? ''));
        $period = trim((string) ($filters['period'] ?? '30d'));
        $perPage = in_array((int) ($filters['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) ($filters['per_page'] ?? 10) : 10;

        $periodStart = match ($period) {
            'today' => now()->startOfDay(),
            'yesterday' => now()->subDay()->startOfDay(),
            '7d' => now()->subDays(7),
            '90d' => now()->subDays(90),
            'this_month' => now()->startOfMonth(),
            'this_year' => now()->startOfYear(),
            'all' => null,
            default => now()->subDays(30),
        };

        $baseQuery = DB::table('platform_audit_logs as l')
            ->leftJoin('platform_admins as a', 'a.id', '=', 'l.admin_id')
            ->leftJoin('businesses as b', function ($join) {
                $join->on(DB::raw('CAST(b.id AS CHAR)'), '=', 'l.resource_id');
            })
            ->where('l.resource_type', 'Business')
            ->when($periodStart !== null, fn ($q) => $q->where('l.created_at', '>=', $periodStart))
            ->when($businessId !== '', fn ($q) => $q->where('l.resource_id', $businessId))
            ->when($action !== '', fn ($q) => $q->where('l.action', $action))
            ->when($adminId !== '', fn ($q) => $q->where('l.admin_id', (int) $adminId))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('l.details', 'like', "%{$search}%")
                        ->orWhere('b.name', 'like', "%{$search}%")
                        ->orWhere('a.name', 'like', "%{$search}%")
                        ->orWhere('l.action', 'like', "%{$search}%");
                });
            });

        $paginated = (clone $baseQuery)
            ->orderByDesc('l.id')
            ->select([
                'l.id',
                'l.action',
                'l.resource_id',
                'l.details',
                'l.created_at',
                'a.id as admin_id',
                'a.name as admin_name',
                'a.role as admin_role',
                'b.name as business_name',
            ])
            ->paginate($perPage)
            ->withQueryString();

        $paginated->getCollection()->transform(function ($row) {
            $row->event_ref = 'EVT-' . str_pad((string) $row->id, 6, '0', STR_PAD_LEFT);
            $row->business_name = $row->business_name ?? "Business #{$row->resource_id}";
            $row->result = 'Completed';
            [$prev, $next] = match ($row->action) {
                'business_registered' => ['None', 'Registered'],
                'business_activated' => ['Pending', 'Active'],
                'business_suspended' => ['Active', 'Suspended'],
                'business_reactivated' => ['Suspended', 'Active'],
                default => ['Active', 'Active'],
            };
            $row->previous_status = $prev;
            $row->new_status = $next;
            return $row;
        });

        $allCounts = DB::table('platform_audit_logs')
            ->where('resource_type', 'Business')
            ->when($periodStart !== null, fn ($q) => $q->where('created_at', '>=', $periodStart))
            ->selectRaw('action, count(*) as cnt')
            ->groupBy('action')
            ->pluck('cnt', 'action');

        $registrations = (int) ($allCounts['business_registered'] ?? 0);
        $activations = (int) ($allCounts['business_activated'] ?? 0);
        $suspensions = (int) ($allCounts['business_suspended'] ?? 0);
        $reactivations = (int) ($allCounts['business_reactivated'] ?? 0);
        $adminChanges = (int) ($allCounts['business_updated'] ?? 0);
        $totalEvents = $registrations + $activations + $suspensions + $reactivations + $adminChanges;

        $activityTrend = DB::table('platform_audit_logs')
            ->where('resource_type', 'Business')
            ->when($periodStart !== null, fn ($q) => $q->where('created_at', '>=', $periodStart))
            ->selectRaw("DATE(created_at) as day,
                sum(case when action = 'business_registered' then 1 else 0 end) as registrations,
                sum(case when action = 'business_activated' then 1 else 0 end) as activations,
                sum(case when action = 'business_suspended' then 1 else 0 end) as suspensions,
                sum(case when action = 'business_reactivated' then 1 else 0 end) as reactivations")
            ->groupBy('day')
            ->orderBy('day')
            ->limit(30)
            ->get()
            ->map(fn ($r) => [
                'date' => $r->day,
                'registrations' => (int) $r->registrations,
                'activations' => (int) $r->activations,
                'suspensions' => (int) $r->suspensions,
                'reactivations' => (int) $r->reactivations,
            ])
            ->all();

        $adminRanking = DB::table('platform_audit_logs as l')
            ->leftJoin('platform_admins as a', 'a.id', '=', 'l.admin_id')
            ->where('l.resource_type', 'Business')
            ->when($periodStart !== null, fn ($q) => $q->where('l.created_at', '>=', $periodStart))
            ->selectRaw("coalesce(a.name, 'System') as name, l.admin_id, count(*) as count")
            ->groupBy('l.admin_id', 'a.name')
            ->orderByDesc('count')
            ->limit(6)
            ->get()
            ->map(fn ($r) => ['name' => $r->name, 'admin_id' => $r->admin_id, 'count' => (int) $r->count])
            ->all();

        return [
            'kpis' => [
                'total_events' => $totalEvents,
                'registrations' => $registrations,
                'activations' => $activations,
                'suspensions' => $suspensions,
                'reactivations' => $reactivations,
                'admin_changes' => $adminChanges,
            ],
            'events' => $paginated,
            'analytics' => [
                'activityTrend' => $activityTrend,
                'eventDistribution' => [
                    ['name' => 'Registered', 'key' => 'business_registered', 'value' => $registrations, 'color' => '#38BDF8'],
                    ['name' => 'Activated', 'key' => 'business_activated', 'value' => $activations, 'color' => '#10B981'],
                    ['name' => 'Suspended', 'key' => 'business_suspended', 'value' => $suspensions, 'color' => '#F43F5E'],
                    ['name' => 'Reactivated', 'key' => 'business_reactivated', 'value' => $reactivations, 'color' => '#2DD4BF'],
                    ['name' => 'Updated', 'key' => 'business_updated', 'value' => $adminChanges, 'color' => '#818CF8'],
                ],
                'adminRanking' => $adminRanking,
                'statusTransitions' => [
                    ['label' => 'Pending → Active', 'count' => $activations],
                    ['label' => 'Active → Suspended', 'count' => $suspensions],
                    ['label' => 'Suspended → Active', 'count' => $reactivations],
                ],
            ],
            'filterOptions' => [
                'businesses' => DB::table('businesses')->orderBy('name')->get(['id', 'name'])->all(),
                'administrators' => DB::table('platform_admins')->orderBy('name')->get(['id', 'name'])->all(),
            ],
            'filters' => [
                'search' => $search,
                'business_id' => $businessId,
                'action' => $action,
                'admin_id' => $adminId,
                'period' => $period,
                'per_page' => $perPage,
            ],
        ];
    }

    public function exportLifecycleHistoryCsv(array $filters = []): string
    {
        $data = $this->getLifecycleHistory(array_merge($filters, ['per_page' => 100]));
        $rows = $data['events']->items();
        $escape = static function (?string $val): string {
            $v = (string) ($val ?? '');
            if ($v !== '' && in_array($v[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
                $v = "'" . $v;
            }
            return '"' . str_replace('"', '""', $v) . '"';
        };

        $lines = ['Event Ref,Business,Action,Previous Status,New Status,Performed By,Timestamp,Details'];
        foreach ($rows as $r) {
            $lines[] = implode(',', [
                $escape($r->event_ref),
                $escape($r->business_name),
                $escape($r->action),
                $escape($r->previous_status),
                $escape($r->new_status),
                $escape($r->admin_name ?? 'System'),
                $escape((string) $r->created_at),
                $escape($r->details),
            ]);
        }

        return implode("\n", $lines);
    }
}
