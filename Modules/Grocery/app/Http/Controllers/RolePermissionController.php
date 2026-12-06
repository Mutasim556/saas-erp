<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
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

        return Inertia::render('Grocery::Permissions/AccessReview', [
            'employees' => $this->employeeService->list($businessId, ['per_page' => 100])['rows'],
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
