<?php

namespace Modules\SaaSAdmin\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Modules\SaaSAdmin\Services\Security\GeographicPolicyEvaluator;
use Modules\SaaSAdmin\Services\Security\SecurityIncidentRecorder;
use Modules\SaaSAdmin\Services\Security\TrustedClientIpResolver;
use Symfony\Component\HttpFoundation\Response;

class EnforceGeographicPolicy
{
    public function __construct(
        private readonly TrustedClientIpResolver $ipResolver,
        private readonly GeographicPolicyEvaluator $evaluator,
        private readonly SecurityIncidentRecorder $recorder
    ) {
    }

    public function handle(Request $request, Closure $next): Response
    {
        if (! Schema::hasTable('platform_geo_policies')) {
            return $next($request);
        }

        $hasActive = DB::table('platform_geo_policies')->where('status', 'active')->exists();
        if (! $hasActive) {
            return $next($request);
        }

        $ipInfo = $this->ipResolver->resolve($request);
        $routeCategory = str_starts_with($request->getPathInfo(), '/admin') ? 'saas_admin' : 'platform';
        $eval = $this->evaluator->evaluate($ipInfo['ip'], ['route_category' => $routeCategory]);
        $decision = $eval['decision'];

        // SEC004.2: Never persist normal allowed requests; record security exceptions only
        if ($decision === 'deny' || $decision === 'monitor') {
            $this->recorder->record([
                'category' => 'geographic_restriction',
                'subtype' => $decision === 'monitor' ? 'monitor_only_would_block' : 'geographic_policy_denied',
                'severity' => $decision === 'deny' ? 'medium' : 'informational',
                'detection_source' => 'geographic_middleware',
                'trusted_ip' => $ipInfo['ip'],
                'address_type' => $ipInfo['address_type'],
                'country_code' => $eval['location']['country_code'] ?? null,
                'target_path' => $request->getPathInfo(),
                'http_method' => $request->method(),
                'http_status' => $decision === 'deny' ? 403 : 200,
                'policy_code' => $eval['policy_code'],
                'outcome' => $decision === 'deny' ? 'denied' : 'monitored',
            ]);
        }

        if ($decision === 'deny') {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Access restricted by geographic policy.'], 403);
            }

            return response()->view('errors.403', [], 403, [
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'no-store, private',
            ]);
        }

        return $next($request);
    }
}
