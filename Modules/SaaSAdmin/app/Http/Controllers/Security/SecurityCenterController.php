<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\PlatformRbacService;
use Modules\SaaSAdmin\Services\Security\SecurityRetentionService;

class SecurityCenterController extends Controller
{
    public function __construct(
        private readonly PlatformRbacService $rbac,
        private readonly SecurityRetentionService $retention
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

    private function adminPayload(PlatformAdmin $actor): array
    {
        return [
            'id' => $actor->id,
            'name' => $actor->name,
            'email' => $actor->email,
            'role' => $actor->role,
            'permissions' => $this->rbac->getPermissionsForAdmin($actor),
        ];
    }

    public function overview(Request $request): Response
    {
        $actor = $this->authorizePermission('security.sessions.view');

        $incidents = DB::table('platform_security_incidents')
            ->orderByDesc('last_observed_at')
            ->limit(50)
            ->get();

        $kpis = [
            'restricted_attempts' => (int) DB::table('platform_security_incidents')->sum('attempt_count'),
            'security_incidents' => DB::table('platform_security_incidents')->count(),
            'sensitive_file_probes' => (int) DB::table('platform_security_incidents')->where('category', 'sensitive_resource')->sum('attempt_count'),
            'detected_threat_origins' => DB::table('platform_security_incidents')->whereNotNull('country_code')->distinct('country_code')->count('country_code'),
            'blocked_ips' => DB::table('platform_security_incidents')->where('outcome', 'denied')->distinct('trusted_ip')->count('trusted_ip'),
            'open_vulnerabilities' => DB::table('platform_vulnerability_findings')->where('status', 'open')->count(),
        ];

        $categoryDist = DB::table('platform_security_incidents')
            ->selectRaw('category, COUNT(*) as count')
            ->groupBy('category')
            ->get();

        $evidenceByIncident = DB::table('platform_security_evidence')
            ->whereIn('incident_id', $incidents->pluck('id'))
            ->get()
            ->keyBy('incident_id');

        return Inertia::render('platform/pages/Security/Overview', [
            'admin' => $this->adminPayload($actor),
            'kpis' => $kpis,
            'incidents' => $incidents,
            'categoryDist' => $categoryDist,
            'evidenceByIncident' => $evidenceByIncident,
        ]);
    }

    public function vulnerabilities(): Response
    {
        $actor = $this->authorizePermission('security.sessions.view');
        $findings = DB::table('platform_vulnerability_findings')->orderByDesc('id')->get();

        return Inertia::render('platform/pages/Security/Vulnerabilities', [
            'admin' => $this->adminPayload($actor),
            'findings' => $findings,
        ]);
    }

    public function loggingSettings(): Response
    {
        $actor = $this->authorizePermission('settings.view');

        return Inertia::render('platform/pages/Security/LoggingSettings', [
            'admin' => $this->adminPayload($actor),
            'loggingMode' => 'security_exceptions_only',
            'groupingWindowMinutes' => 5,
            'retentionDays' => 90,
            'cleanupPreview' => $this->retention->previewCleanup(90),
        ]);
    }

    public function runCleanup(Request $request): RedirectResponse
    {
        $this->authorizePermission('settings.update');
        $days = max(7, min(365, (int) $request->input('retention_days', 90)));
        $deleted = $this->retention->runCleanup($days);

        return back()->with('status', "Cleaned up {$deleted} expired routine incidents.");
    }
}
