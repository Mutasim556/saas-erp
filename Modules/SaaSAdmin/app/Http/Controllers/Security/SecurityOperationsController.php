<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SecurityOperationsController extends Controller
{
    public function liveMonitoring(): Response
    {
        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->orderByDesc('last_observed_at')->limit(30)->get()
            : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'live-monitoring',
            'title' => 'Live Threat Monitoring',
            'incidents' => $incidents,
        ]);
    }

    public function liveFeed(): JsonResponse
    {
        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->orderByDesc('last_observed_at')->limit(25)->get()
            : collect();

        return response()->json(['incidents' => $incidents, 'refreshed_at' => now()->toIso8601String()]);
    }

    public function threatMap(Request $request): Response
    {
        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->orderByDesc('last_observed_at')->limit(100)->get()
            : collect();

        $classifyIp = static function (string $ip, ?string $countryCode): string {
            if (in_array($ip, ['127.0.0.1', '::1'], true) || str_starts_with($ip, '127.')) {
                return 'Loopback';
            }
            if (preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/', $ip)) {
                return 'Private LAN';
            }
            if (! empty($countryCode)) {
                return 'Public IP — Geographic Location Resolved';
            }

            return 'Public IP — Geographic Location Unknown';
        };

        $classCounts = [
            'Loopback' => 0,
            'Private LAN' => 0,
            'Public IP — Geographic Location Resolved' => 0,
            'Public IP — Geographic Location Unknown' => 0,
        ];
        $countryStats = [];
        $totalAttempts = 0;

        foreach ($incidents as $inc) {
            $attempts = (int) ($inc->attempt_count ?? 1);
            $totalAttempts += $attempts;
            $cls = $classifyIp((string) $inc->trusted_ip, $inc->country_code);
            $classCounts[$cls] = ($classCounts[$cls] ?? 0) + $attempts;
            $inc->network_classification = $cls;

            if ($cls === 'Public IP — Geographic Location Resolved' && ! empty($inc->country_code)) {
                $cc = strtoupper((string) $inc->country_code);
                if (! isset($countryStats[$cc])) {
                    $countryStats[$cc] = ['country_code' => $cc, 'incidents' => 0, 'attempts' => 0];
                }
                $countryStats[$cc]['incidents']++;
                $countryStats[$cc]['attempts'] += $attempts;
            }
        }

        $countryDb = storage_path('app/private/geoip/GeoLite2-Country.mmdb');
        $geoipReady = file_exists($countryDb) && is_readable($countryDb);

        return Inertia::render('platform/pages/Security/ThreatMap', [
            'admin' => Auth::guard('platform')->user(),
            'kpis' => [
                'restricted_attempts' => $totalAttempts,
                'grouped_incidents' => $incidents->count(),
                'resolved_countries' => count($countryStats),
                'localhost_attempts' => $classCounts['Loopback'],
                'private_lan_attempts' => $classCounts['Private LAN'],
                'unresolved_public_attempts' => $classCounts['Public IP — Geographic Location Unknown'],
            ],
            'geoipReady' => $geoipReady,
            'byCountry' => array_values($countryStats),
            'networkClassification' => collect($classCounts)->map(fn ($v, $k) => ['name' => $k, 'value' => $v])->values(),
            'incidents' => $incidents,
        ]);
    }

    public function incidents(Request $request): Response
    {
        $query = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->orderByDesc('last_observed_at')
            : null;

        if ($query && $request->filled('severity')) {
            $query->where('severity', $request->input('severity'));
        }
        if ($query && $request->filled('category')) {
            $query->where('category', $request->input('category'));
        }
        if ($query && $request->filled('search')) {
            $s = '%' . $request->input('search') . '%';
            $query->where(function ($q) use ($s) {
                $q->where('incident_reference', 'like', $s)
                    ->orWhere('target_path', 'like', $s)
                    ->orWhere('trusted_ip', 'like', $s);
            });
        }

        $incidents = $query ? $query->limit(100)->get() : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'incidents',
            'title' => 'Security Incident Directory',
            'incidents' => $incidents,
            'filters' => $request->only(['severity', 'category', 'search']),
        ]);
    }

    public function restrictedActivity(): Response
    {
        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->where('outcome', 'denied')->orderByDesc('last_observed_at')->limit(50)->get()
            : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'restricted-activity',
            'title' => 'Restricted Activity',
            'incidents' => $incidents,
        ]);
    }

    public function sensitiveFileAttempts(): Response
    {
        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->where('category', 'sensitive_resource')->orderByDesc('last_observed_at')->limit(50)->get()
            : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'sensitive-file-attempts',
            'title' => 'Sensitive File Attempts',
            'incidents' => $incidents,
        ]);
    }

    public function userInvestigations(Request $request): Response
    {
        $users = Schema::hasTable('users')
            ? DB::table('users')->select('id', 'name', 'email', 'role', 'business_id')->orderBy('name')->limit(50)->get()
            : collect();

        $incidents = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')
                ->where('actor_type', 'tenant_user')
                ->orderByDesc('last_observed_at')
                ->limit(50)
                ->get()
            : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'user-investigations',
            'title' => 'Authenticated User Investigation Center',
            'users' => $users,
            'incidents' => $incidents,
        ]);
    }

    public function networkIntelligence(Request $request): Response
    {
        $query = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')
                ->select('trusted_ip', 'address_type', 'country_code', DB::raw('COUNT(*) as incidents'), DB::raw('SUM(attempt_count) as attempts'), DB::raw('MAX(last_observed_at) as last_seen'))
                ->groupBy('trusted_ip', 'address_type', 'country_code')
                ->orderByDesc('attempts')
            : null;

        if ($query && $request->filled('ip')) {
            $query->where('trusted_ip', 'like', '%' . $request->input('ip') . '%');
        }

        $networks = $query ? $query->limit(50)->get() : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'network-intelligence',
            'title' => 'Network Intelligence Workspace',
            'networks' => $networks,
        ]);
    }

    public function analytics(): Response
    {
        $bySeverity = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->select('severity', DB::raw('COUNT(*) as count'))->groupBy('severity')->get()
            : collect();

        $byCategory = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->select('category', DB::raw('COUNT(*) as count'), DB::raw('SUM(attempt_count) as attempts'))->groupBy('category')->get()
            : collect();

        $topTargets = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->select('target_path', DB::raw('SUM(attempt_count) as attempts'))->groupBy('target_path')->orderByDesc('attempts')->limit(10)->get()
            : collect();

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'analytics',
            'title' => 'Security Analytics',
            'bySeverity' => $bySeverity,
            'byCategory' => $byCategory,
            'topTargets' => $topTargets,
        ]);
    }

    public function reports(): Response
    {
        $summary = [
            'total_incidents' => Schema::hasTable('platform_security_incidents') ? DB::table('platform_security_incidents')->count() : 0,
            'total_attempts' => Schema::hasTable('platform_security_incidents') ? (int) DB::table('platform_security_incidents')->sum('attempt_count') : 0,
            'denied_attempts' => Schema::hasTable('platform_security_incidents') ? (int) DB::table('platform_security_incidents')->where('outcome', 'denied')->sum('attempt_count') : 0,
            'evidence_count' => Schema::hasTable('platform_security_evidence') ? DB::table('platform_security_evidence')->count() : 0,
            'notifications_count' => Schema::hasTable('platform_security_notifications') ? DB::table('platform_security_notifications')->count() : 0,
        ];

        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'reports',
            'title' => 'Security Reports Center',
            'summary' => $summary,
        ]);
    }

    public function exportCsv(): StreamedResponse
    {
        $rows = Schema::hasTable('platform_security_incidents')
            ? DB::table('platform_security_incidents')->orderByDesc('id')->limit(500)->get()
            : collect();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Reference', 'Category', 'Severity', 'Target Path', 'Source IP', 'Outcome', 'Attempts', 'Status', 'Last Observed']);
            foreach ($rows as $r) {
                $safePath = preg_match('/^[=+\-@]/', (string) $r->target_path) ? "'" . $r->target_path : $r->target_path;
                fputcsv($out, [
                    $r->incident_reference,
                    $r->category,
                    $r->severity,
                    $safePath,
                    $r->trusted_ip,
                    $r->outcome,
                    $r->attempt_count,
                    $r->investigation_status,
                    $r->last_observed_at,
                ]);
            }
            fclose($out);
        }, 'security-incidents-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    public function health(): Response
    {
        $report = app(\Modules\SaaSAdmin\Services\Security\SecurityHealthCheckService::class)->evaluateAll();

        return Inertia::render('platform/pages/Security/Health', [
            'admin' => Auth::guard('platform')->user(),
            'report' => $report,
        ]);
    }

    public function runHealthCheck(): RedirectResponse
    {
        app(\Modules\SaaSAdmin\Services\Security\SecurityHealthCheckService::class)->evaluateAll();

        return back()->with('success', 'Security health check completed.');
    }

    public function settings(): Response
    {
        return Inertia::render('platform/pages/Security/Operations', [
            'admin' => Auth::guard('platform')->user(),
            'mode' => 'settings',
            'title' => 'Security Configuration Directory',
        ]);
    }

    public function updateIncidentStatus(Request $request, int $id): RedirectResponse
    {
        $data = $request->validate([
            'investigation_status' => 'required|string|in:open,under_review,investigating,awaiting_info,resolved,false_positive,escalated',
        ]);

        DB::table('platform_security_incidents')->where('id', $id)->update([
            'investigation_status' => $data['investigation_status'],
            'updated_at' => now(),
        ]);

        return back()->with('success', 'Incident status updated.');
    }
}
