<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\EmployeeActivityService;

class EmployeeActivityController extends Controller
{
    public function __construct(
        protected EmployeeActivityService $activityService
    ) {
    }

    public function activity(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $request->only(['search', 'module', 'result']);

        return Inertia::render('Grocery::Employees/Activity', [
            'filters' => $filters,
            'dashboard' => $this->activityService->activityDashboard($businessId, $filters),
        ]);
    }

    public function auditLogs(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $request->only(['search', 'module', 'result', 'page', 'per_page']);

        return Inertia::render('Grocery::AuditLogs/Index', [
            'filters' => $filters,
            'logs' => $this->activityService->auditLogs($businessId, $filters),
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
