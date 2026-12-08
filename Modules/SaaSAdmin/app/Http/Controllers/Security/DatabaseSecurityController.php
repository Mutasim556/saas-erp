<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\Security\DatabaseSecurityService;

class DatabaseSecurityController extends Controller
{
    public function __construct(
        private readonly DatabaseSecurityService $service,
    ) {}

    public function index(): Response
    {
        $admin = Auth::guard('platform')->user();

        return Inertia::render('platform/pages/DatabaseSecurity', array_merge(
            $this->service->getDashboardData(),
            [
                'admin' => $admin ? [
                    'id' => $admin->id,
                    'name' => $admin->name,
                    'email' => $admin->email,
                    'role' => $admin->role,
                ] : null,
            ],
        ));
    }

    public function simulate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'scenario' => ['required', Rule::in(['same_business_authorized', 'cross_tenant', 'revoked_membership', 'missing_context'])],
            'operation' => ['required', Rule::in(['read', 'create', 'update', 'delete', 'export'])],
        ]);

        return response()->json($this->service->simulateAccess($validated));
    }
}
