<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\EmployeeManagementService;
use Modules\Grocery\Services\RolePermissionService;

class RolePermissionController extends Controller
{
    public function __construct(
        protected RolePermissionService $roleService,
        protected EmployeeManagementService $employeeService
    ) {
    }

    public function index(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Roles/Index', [
            'roles' => $this->roleService->listRoles($businessId),
            'templates' => $this->roleService->roleTemplates(),
            'registry' => $this->roleService->permissionRegistry(),
            'registryCount' => count($this->roleService->permissionRegistry()),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Grocery::Roles/Create', [
            'registry' => $this->roleService->permissionRegistry(),
            'templates' => $this->roleService->roleTemplates(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'description' => 'nullable|string|max:500',
            'permissions' => 'array',
        ]);

        $this->roleService->createRole($businessId, $validated);

        return redirect()->route('grocery.roles.index')->with('success', 'Role created successfully.');
    }

    public function matrix(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Permissions/Matrix', [
            'roles' => $this->roleService->listRoles($businessId),
            'registry' => $this->roleService->permissionRegistry(),
        ]);
    }

    public function accessReview(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $accessReviewService = app(\Modules\Grocery\Services\AccessReviewService::class);

        $shops = \Illuminate\Support\Facades\DB::table('shops')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->all();

        $warehouses = \Illuminate\Support\Facades\Schema::hasTable('warehouses')
            ? \Illuminate\Support\Facades\DB::table('warehouses')
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->all()
            : [];

        return Inertia::render('Grocery::Permissions/AccessReview', [
            'employees' => $this->employeeService->list($businessId, ['per_page' => 100])['rows'],
            'kpis' => $accessReviewService->getDashboardKpis($businessId),
            'shops' => $shops,
            'warehouses' => $warehouses,
            'actions' => \Modules\Grocery\Services\AccessReviewService::ACTIONS,
        ]);
    }

    public function evaluateAccess(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'employee_id' => ['required', 'integer'],
            'action_key' => ['required', 'string'],
            'shop_id' => ['nullable', 'integer'],
            'warehouse_id' => ['nullable', 'integer'],
        ]);

        $businessId = $this->resolveBusinessId($request);
        $result = app(\Modules\Grocery\Services\AccessReviewService::class)->evaluate(
            $businessId,
            (int) $validated['employee_id'],
            $validated['action_key'],
            [
                'shop_id' => $validated['shop_id'] ?? null,
                'warehouse_id' => $validated['warehouse_id'] ?? null,
            ],
        );

        return response()->json($result);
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
