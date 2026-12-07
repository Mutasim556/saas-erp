<?php

namespace Modules\SaaSAdmin\Services\Packages;

use App\Models\PlatformAdmin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PackageManagementService
{
    public function __construct(private readonly FeatureCatalogService $catalog)
    {
    }

    public function calculateAnnualSavings(float $monthly, float $yearly): array
    {
        if ($monthly <= 0 || $yearly <= 0) {
            return ['savings_amount' => 0.0, 'savings_percent' => 0.0, 'monthly_equivalent' => $yearly > 0 ? round($yearly / 12, 2) : 0.0];
        }
        $twelveMonths = $monthly * 12;
        $savings = max(0.0, round($twelveMonths - $yearly, 2));
        $percent = $twelveMonths > 0 ? round(($savings / $twelveMonths) * 100, 2) : 0.0;

        return [
            'savings_amount' => $savings,
            'savings_percent' => $percent,
            'monthly_equivalent' => round($yearly / 12, 2),
        ];
    }

    public function getDashboardData(array $filters = []): array
    {
        $packages = DB::table('platform_packages as p')
            ->leftJoin('platform_package_versions as v', 'v.id', '=', 'p.current_version_id')
            ->orderBy('p.display_order')
            ->orderByDesc('p.id')
            ->get([
                'p.*',
                'v.version_number',
                'v.currency',
                'v.is_free',
                'v.prices',
                'v.modules',
                'v.features',
                'v.resource_limits',
                'v.trial_enabled',
                'v.trial_days',
                'v.published_at',
            ])
            ->map(function ($row) {
                $prices = json_decode($row->prices ?? '[]', true) ?: [];
                $modules = json_decode($row->modules ?? '[]', true) ?: [];
                $features = json_decode($row->features ?? '[]', true) ?: [];
                $limits = json_decode($row->resource_limits ?? '[]', true) ?: [];

                $monthly = (float) ($prices['monthly']['price'] ?? 0);
                $yearly = (float) ($prices['yearly']['price'] ?? 0);

                return [
                    'id' => $row->id,
                    'code' => $row->code,
                    'name' => $row->name,
                    'name_bn' => $row->name_bn,
                    'short_description' => $row->short_description,
                    'description' => $row->description,
                    'icon' => $row->icon,
                    'accent_color' => $row->accent_color,
                    'badge_text' => $row->badge_text,
                    'display_order' => (int) $row->display_order,
                    'visibility' => $row->visibility,
                    'status' => $row->status,
                    'is_featured' => (bool) $row->is_featured,
                    'version_number' => (int) ($row->version_number ?? 1),
                    'currency' => $row->currency ?? 'BDT',
                    'is_free' => (bool) $row->is_free,
                    'prices' => $prices,
                    'monthly_price' => $monthly,
                    'yearly_price' => $yearly,
                    'annual_savings' => $this->calculateAnnualSavings($monthly, $yearly),
                    'modules' => $modules,
                    'features' => $features,
                    'feature_count' => count($features),
                    'resource_limits' => $limits,
                    'trial_enabled' => (bool) $row->trial_enabled,
                    'trial_days' => (int) ($row->trial_days ?? 14),
                    'published_at' => $row->published_at,
                    'updated_at' => $row->updated_at,
                ];
            });

        $kpis = [
            'total_packages' => $packages->count(),
            'published_packages' => $packages->where('status', 'published')->count(),
            'draft_packages' => $packages->where('status', 'draft')->count(),
            'paid_packages' => $packages->where('is_free', false)->count(),
            'free_packages' => $packages->where('is_free', true)->count(),
            'archived_packages' => $packages->where('status', 'archived')->count(),
        ];

        $filtered = $packages;
        if (! empty($filters['search'])) {
            $q = strtolower((string) $filters['search']);
            $filtered = $filtered->filter(fn ($p) => str_contains(strtolower($p['name']), $q) || str_contains(strtolower($p['code']), $q));
        }
        if (! empty($filters['status'])) {
            $filtered = $filtered->where('status', $filters['status']);
        }
        if (! empty($filters['visibility'])) {
            $filtered = $filtered->where('visibility', $filters['visibility']);
        }

        $lifecycleDist = [
            ['status' => 'published', 'label' => 'Published', 'count' => $kpis['published_packages'], 'color' => '#10B981'],
            ['status' => 'draft', 'label' => 'Draft', 'count' => $kpis['draft_packages'], 'color' => '#F59E0B'],
            ['status' => 'archived', 'label' => 'Archived', 'count' => $kpis['archived_packages'], 'color' => '#F43F5E'],
        ];

        $priceComparison = $packages->map(fn ($p) => [
            'name' => $p['name'],
            'monthly' => $p['monthly_price'],
            'yearly' => $p['yearly_price'],
        ])->values()->all();

        return [
            'kpis' => $kpis,
            'packages' => $filtered->values()->all(),
            'analytics' => [
                'lifecycle_distribution' => $lifecycleDist,
                'price_comparison' => $priceComparison,
            ],
        ];
    }

    public function saveDraft(?int $packageId, array $data, PlatformAdmin $actor, ?string $ipAddress = null): int
    {
        $depErrors = $this->catalog->validateDependencies($data['features'] ?? []);
        if (! empty($depErrors)) {
            throw ValidationException::withMessages(['features' => $depErrors]);
        }

        return DB::transaction(function () use ($packageId, $data, $actor, $ipAddress) {
            $code = ! empty($data['code'])
                ? strtoupper(Str::slug($data['code'], '-'))
                : 'PKG-' . strtoupper(Str::slug($data['name'], '-'));

            if (! $packageId) {
                if (DB::table('platform_packages')->where('code', $code)->exists()) {
                    $code .= '-' . strtoupper(Str::random(4));
                }

                $packageId = DB::table('platform_packages')->insertGetId([
                    'code' => $code,
                    'name' => $data['name'],
                    'name_bn' => $data['name_bn'] ?? null,
                    'short_description' => $data['short_description'] ?? null,
                    'description' => $data['description'] ?? null,
                    'icon' => $data['icon'] ?? 'Package',
                    'accent_color' => $data['accent_color'] ?? '#6366F1',
                    'badge_text' => $data['badge_text'] ?? null,
                    'display_order' => (int) ($data['display_order'] ?? 0),
                    'visibility' => $data['visibility'] ?? 'public',
                    'status' => 'draft',
                    'is_featured' => (bool) ($data['is_featured'] ?? false),
                    'created_by' => $actor->id,
                    'updated_by' => $actor->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                $versionId = DB::table('platform_package_versions')->insertGetId([
                    'platform_package_id' => $packageId,
                    'version_number' => 1,
                    'status' => 'draft',
                    'currency' => $data['currency'] ?? 'BDT',
                    'is_free' => (bool) ($data['is_free'] ?? false),
                    'prices' => json_encode($data['prices'] ?? []),
                    'modules' => json_encode($data['modules'] ?? []),
                    'features' => json_encode($data['features'] ?? []),
                    'resource_limits' => json_encode($data['resource_limits'] ?? []),
                    'trial_enabled' => (bool) ($data['trial_enabled'] ?? false),
                    'trial_days' => (int) ($data['trial_days'] ?? 14),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                DB::table('platform_packages')->where('id', $packageId)->update(['current_version_id' => $versionId]);
                $this->recordAudit($actor, 'package_created', $packageId, "Created draft package {$data['name']} ({$code})", $ipAddress);
            } else {
                $pkg = DB::table('platform_packages')->where('id', $packageId)->lockForUpdate()->first();
                if (! $pkg) {
                    abort(404, 'Package not found.');
                }

                DB::table('platform_packages')->where('id', $packageId)->update([
                    'name' => $data['name'],
                    'name_bn' => $data['name_bn'] ?? null,
                    'short_description' => $data['short_description'] ?? null,
                    'description' => $data['description'] ?? null,
                    'icon' => $data['icon'] ?? 'Package',
                    'accent_color' => $data['accent_color'] ?? '#6366F1',
                    'badge_text' => $data['badge_text'] ?? null,
                    'display_order' => (int) ($data['display_order'] ?? 0),
                    'visibility' => $data['visibility'] ?? 'public',
                    'is_featured' => (bool) ($data['is_featured'] ?? false),
                    'updated_by' => $actor->id,
                    'updated_at' => now(),
                ]);

                if ($pkg->status === 'published') {
                    // Preserve historical published version; create new version
                    $maxVer = (int) DB::table('platform_package_versions')->where('platform_package_id', $packageId)->max('version_number');
                    $versionId = DB::table('platform_package_versions')->insertGetId([
                        'platform_package_id' => $packageId,
                        'version_number' => $maxVer + 1,
                        'status' => 'draft',
                        'currency' => $data['currency'] ?? 'BDT',
                        'is_free' => (bool) ($data['is_free'] ?? false),
                        'prices' => json_encode($data['prices'] ?? []),
                        'modules' => json_encode($data['modules'] ?? []),
                        'features' => json_encode($data['features'] ?? []),
                        'resource_limits' => json_encode($data['resource_limits'] ?? []),
                        'trial_enabled' => (bool) ($data['trial_enabled'] ?? false),
                        'trial_days' => (int) ($data['trial_days'] ?? 14),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                    DB::table('platform_packages')->where('id', $packageId)->update(['current_version_id' => $versionId]);
                    $this->recordAudit($actor, 'package_version_created', $packageId, "Created v" . ($maxVer + 1) . " for {$data['name']}", $ipAddress);
                } else {
                    DB::table('platform_package_versions')->where('id', $pkg->current_version_id)->update([
                        'currency' => $data['currency'] ?? 'BDT',
                        'is_free' => (bool) ($data['is_free'] ?? false),
                        'prices' => json_encode($data['prices'] ?? []),
                        'modules' => json_encode($data['modules'] ?? []),
                        'features' => json_encode($data['features'] ?? []),
                        'resource_limits' => json_encode($data['resource_limits'] ?? []),
                        'trial_enabled' => (bool) ($data['trial_enabled'] ?? false),
                        'trial_days' => (int) ($data['trial_days'] ?? 14),
                        'updated_at' => now(),
                    ]);
                    $this->recordAudit($actor, 'package_draft_updated', $packageId, "Updated draft package {$data['name']}", $ipAddress);
                }
            }

            return $packageId;
        });
    }

    public function publishPackage(int $packageId, PlatformAdmin $actor, ?string $ipAddress = null): void
    {
        DB::transaction(function () use ($packageId, $actor, $ipAddress) {
            $pkg = DB::table('platform_packages')->where('id', $packageId)->lockForUpdate()->first();
            if (! $pkg) {
                abort(404);
            }

            DB::table('platform_package_versions')
                ->where('platform_package_id', $packageId)
                ->where('status', 'published')
                ->update(['status' => 'superseded', 'updated_at' => now()]);

            DB::table('platform_package_versions')
                ->where('id', $pkg->current_version_id)
                ->update([
                    'status' => 'published',
                    'published_at' => now(),
                    'published_by' => $actor->id,
                    'updated_at' => now(),
                ]);

            DB::table('platform_packages')->where('id', $packageId)->update([
                'status' => 'published',
                'updated_by' => $actor->id,
                'updated_at' => now(),
            ]);

            $this->recordAudit($actor, 'package_published', $packageId, "Published package {$pkg->name} ({$pkg->code})", $ipAddress);
        });
    }

    public function duplicatePackage(int $packageId, PlatformAdmin $actor, ?string $ipAddress = null): int
    {
        $pkg = DB::table('platform_packages')->where('id', $packageId)->first();
        $ver = $pkg ? DB::table('platform_package_versions')->where('id', $pkg->current_version_id)->first() : null;
        if (! $pkg || ! $ver) {
            abort(404);
        }

        return $this->saveDraft(null, [
            'name' => $pkg->name . ' (Copy)',
            'name_bn' => $pkg->name_bn,
            'code' => $pkg->code . '-COPY-' . strtoupper(Str::random(3)),
            'short_description' => $pkg->short_description,
            'description' => $pkg->description,
            'icon' => $pkg->icon,
            'accent_color' => $pkg->accent_color,
            'badge_text' => $pkg->badge_text,
            'display_order' => $pkg->display_order + 1,
            'visibility' => 'internal',
            'is_featured' => false,
            'currency' => $ver->currency,
            'is_free' => (bool) $ver->is_free,
            'prices' => json_decode($ver->prices, true) ?: [],
            'modules' => json_decode($ver->modules, true) ?: [],
            'features' => json_decode($ver->features, true) ?: [],
            'resource_limits' => json_decode($ver->resource_limits, true) ?: [],
            'trial_enabled' => (bool) $ver->trial_enabled,
            'trial_days' => (int) $ver->trial_days,
        ], $actor, $ipAddress);
    }

    public function archivePackage(int $packageId, PlatformAdmin $actor, ?string $ipAddress = null): void
    {
        DB::table('platform_packages')->where('id', $packageId)->update([
            'status' => 'archived',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);
        $this->recordAudit($actor, 'package_archived', $packageId, "Archived package #{$packageId}", $ipAddress);
    }

    public function restorePackage(int $packageId, PlatformAdmin $actor, ?string $ipAddress = null): void
    {
        DB::table('platform_packages')->where('id', $packageId)->update([
            'status' => 'draft',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);
        $this->recordAudit($actor, 'package_restored', $packageId, "Restored package #{$packageId} to draft", $ipAddress);
    }

    private function recordAudit(PlatformAdmin $actor, string $action, int $packageId, string $details, ?string $ipAddress): void
    {
        DB::table('platform_audit_logs')->insert([
            'admin_id' => $actor->id,
            'action' => $action,
            'resource_type' => 'PlatformPackage',
            'resource_id' => (string) $packageId,
            'details' => $details,
            'result' => 'success',
            'correlation_id' => (string) Str::uuid(),
            'ip_address' => $ipAddress,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
