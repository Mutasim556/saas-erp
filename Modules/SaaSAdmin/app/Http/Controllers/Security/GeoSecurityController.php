<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Modules\SaaSAdmin\Services\Security\GeographicPolicyEvaluator;
use Modules\SaaSAdmin\Services\Security\GeoLocationService;

class GeoSecurityController extends Controller
{
    public function __construct(
        private readonly GeoLocationService $geo,
        private readonly GeographicPolicyEvaluator $evaluator,
        private readonly PlatformRbacService $rbac
    ) {
    }

    private function actor(): PlatformAdmin
    {
        /** @var PlatformAdmin|null $user */
        $user = Auth::guard('platform')->user();
        if (! $user) {
            abort(401);
        }

        return $user;
    }

    private function authorizePermission(string $permission): PlatformAdmin
    {
        $actor = $this->actor();
        if (! $this->rbac->hasPermission($actor, $permission)) {
            abort(403, "Missing required platform permission: {$permission}");
        }

        return $actor;
    }

    public function index(): Response
    {
        $actor = $this->authorizePermission('security.sessions.view');

        $policies = DB::table('platform_geo_policies')->orderBy('priority')->orderByDesc('id')->get()->map(function ($p) {
            $p->countries = json_decode($p->countries ?? '[]', true) ?: [];
            $p->ip_rules = json_decode($p->ip_rules ?? '[]', true) ?: [];

            return $p;
        });

        $logs = DB::table('platform_geo_access_logs')->orderByDesc('id')->limit(50)->get();

        $kpis = [
            'recorded_requests' => DB::table('platform_geo_access_logs')->count(),
            'allowed_requests' => DB::table('platform_geo_access_logs')->where('decision', 'allow')->count(),
            'blocked_requests' => DB::table('platform_geo_access_logs')->where('decision', 'deny')->count(),
            'detected_countries' => DB::table('platform_geo_access_logs')->whereNotNull('country_code')->distinct('country_code')->count('country_code'),
            'unknown_locations' => DB::table('platform_geo_access_logs')->whereNull('country_code')->count(),
            'active_policies' => DB::table('platform_geo_policies')->where('status', 'active')->count(),
        ];

        $trend = DB::table('platform_geo_access_logs')
            ->where('created_at', '>=', now()->subDays(14))
            ->selectRaw("DATE(created_at) as day, SUM(CASE WHEN decision = 'allow' THEN 1 ELSE 0 END) as allowed, SUM(CASE WHEN decision = 'deny' THEN 1 ELSE 0 END) as blocked, SUM(CASE WHEN decision = 'monitor' THEN 1 ELSE 0 END) as monitored")
            ->groupBy('day')
            ->orderBy('day')
            ->get();

        $decisionDist = [
            ['decision' => 'allow', 'label' => 'Allowed', 'count' => $kpis['allowed_requests'], 'color' => '#10B981'],
            ['decision' => 'deny', 'label' => 'Blocked', 'count' => $kpis['blocked_requests'], 'color' => '#F43F5E'],
            ['decision' => 'monitor', 'label' => 'Monitored', 'count' => DB::table('platform_geo_access_logs')->where('decision', 'monitor')->count(), 'color' => '#F59E0B'],
        ];

        return Inertia::render('platform/pages/Security/GeoRestrictions', [
            'admin' => [
                'id' => $actor->id,
                'name' => $actor->name,
                'email' => $actor->email,
                'role' => $actor->role,
                'permissions' => $this->rbac->getPermissionsForAdmin($actor),
            ],
            'kpis' => $kpis,
            'analytics' => [
                'trend' => $trend,
                'decision_distribution' => $decisionDist,
            ],
            'policies' => $policies,
            'logs' => $logs,
            'providerStatus' => $this->geo->getProviderStatus(),
        ]);
    }

    public function storePolicy(Request $request): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'mode' => ['required', Rule::in(['disabled', 'monitor_only', 'allowlist', 'blocklist', 'custom_rules'])],
            'scope' => ['required', Rule::in(['entire_platform', 'saas_admin', 'business_auth', 'business_workspace'])],
            'priority' => ['required', 'integer', 'min:1', 'max:1000'],
            'countries' => ['array'],
            'ip_rules' => ['array'],
            'unknown_location_action' => ['required', Rule::in(['allow_record', 'deny'])],
            'private_network_action' => ['required', Rule::in(['allow_record', 'deny'])],
        ]);

        $code = 'GEO-' . strtoupper(Str::slug($validated['name'], '-'));
        if (DB::table('platform_geo_policies')->where('code', $code)->exists()) {
            $code .= '-' . strtoupper(Str::random(4));
        }

        DB::table('platform_geo_policies')->insert([
            'code' => $code,
            'name' => $validated['name'],
            'name_bn' => $validated['name_bn'] ?? null,
            'description' => $validated['description'] ?? null,
            'mode' => $validated['mode'],
            'scope' => $validated['scope'],
            'priority' => $validated['priority'],
            'status' => 'draft',
            'version_number' => 1,
            'countries' => json_encode($validated['countries'] ?? []),
            'ip_rules' => json_encode($validated['ip_rules'] ?? []),
            'unknown_location_action' => $validated['unknown_location_action'],
            'private_network_action' => $validated['private_network_action'],
            'created_by' => $actor->id,
            'updated_by' => $actor->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('status', 'geo-policy-created');
    }

    public function activatePolicy(int $policy): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        DB::table('platform_geo_policies')->where('id', $policy)->update([
            'status' => 'active',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);

        return back()->with('status', 'geo-policy-activated');
    }

    public function disablePolicy(int $policy): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        DB::table('platform_geo_policies')->where('id', $policy)->update([
            'status' => 'disabled',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);

        return back()->with('status', 'geo-policy-disabled');
    }

    public function monitorOnlyPolicy(int $policy): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        DB::table('platform_geo_policies')->where('id', $policy)->update([
            'mode' => 'monitor_only',
            'status' => 'active',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);

        return back()->with('status', 'geo-policy-monitor-only');
    }

    public function archivePolicy(int $policy): RedirectResponse
    {
        $actor = $this->authorizePermission('settings.update');
        DB::table('platform_geo_policies')->where('id', $policy)->update([
            'status' => 'archived',
            'updated_by' => $actor->id,
            'updated_at' => now(),
        ]);

        return back()->with('status', 'geo-policy-archived');
    }

    public function simulate(Request $request): JsonResponse
    {
        $this->authorizePermission('security.sessions.view');

        $validated = $request->validate([
            'ip' => ['required', 'string', 'max:45'],
            'country_override' => ['nullable', 'string', 'max:4'],
            'route_category' => ['nullable', 'string', 'max:40'],
        ]);

        return response()->json($this->evaluator->evaluate($validated['ip'], [
            'country_override' => $validated['country_override'] ?? null,
            'route_category' => $validated['route_category'] ?? 'platform',
        ]));
    }
}
