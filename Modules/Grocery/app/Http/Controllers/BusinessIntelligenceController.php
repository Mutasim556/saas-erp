<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\BusinessIntelligenceService;

class BusinessIntelligenceController extends Controller
{
    public function __construct(
        protected BusinessIntelligenceService $biService
    ) {
    }

    public function customize(): Response
    {
        return Inertia::render('Grocery::Dashboard/Customize', [
            'widgets' => $this->biService->widgetCatalog(),
        ]);
    }

    public function widgets(): Response
    {
        return Inertia::render('Grocery::Dashboard/Widgets', [
            'widgets' => $this->biService->widgetCatalog(),
        ]);
    }

    public function comparison(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Dashboard/Comparison', [
            'comparison' => $this->biService->comparison($businessId),
        ]);
    }

    public function reportingHealth(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Dashboard/ReportingHealth', [
            'health' => $this->biService->reportingHealth($businessId),
        ]);
    }

    private function resolveBusinessId(Request $request): int
    {
        if (function_exists('current_business_id') && current_business_id()) {
            return (int) current_business_id();
        }
        $sessionId = $request->session()->get('current_business_id');
        if ($sessionId) {
            return (int) $sessionId;
        }
        $user = $request->user();
        if ($user && method_exists($user, 'businesses')) {
            return (int) ($user->businesses()->first()?->id ?? 0);
        }

        return 0;
    }
}
