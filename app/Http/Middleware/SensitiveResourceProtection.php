<?php

namespace App\Http\Middleware;

use App\Services\Security\ProtectedPathClassifier;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SensitiveResourceProtection
{
    public function handle(Request $request, Closure $next): Response
    {
        $category = ProtectedPathClassifier::classify($request->getPathInfo());

        if ($category !== null) {
            if (class_exists(\Modules\SaaSAdmin\Services\Security\SecurityIncidentRecorder::class)) {
                app(\Modules\SaaSAdmin\Services\Security\SecurityIncidentRecorder::class)->record([
                    'category' => 'sensitive_resource',
                    'subtype' => $category,
                    'severity' => 'high',
                    'detection_source' => 'sensitive_resource_protection',
                    'trusted_ip' => $request->getClientIp() ?? '0.0.0.0',
                    'address_type' => 'client',
                    'target_path' => $request->getPathInfo(),
                    'http_method' => $request->method(),
                    'http_status' => 404,
                    'outcome' => 'denied',
                ]);
            }

            return response()->view('errors.404', [], 404, [
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'no-store, private',
            ]);
        }

        $response = $next($request);

        if ($response->getStatusCode() >= 400) {
            $response->headers->set('X-Content-Type-Options', 'nosniff');
            $response->headers->set('Cache-Control', 'no-store, private');
        }

        return $response;
    }
}
