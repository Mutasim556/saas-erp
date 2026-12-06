<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\EmployeeManagementService;

class EmployeeController extends Controller
{
    public function __construct(
        protected EmployeeManagementService $employeeService
    ) {
    }

    public function dashboard(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Employees/Dashboard', [
            'dashboard' => $this->employeeService->dashboard($businessId),
        ]);
    }

    public function index(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $request->only(['search', 'status', 'page', 'per_page']);

        return Inertia::render('Grocery::Employees/Index', [
            'filters' => $filters,
            'employees' => $this->employeeService->list($businessId, $filters),
        ]);
    }

    public function create(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Employees/Create', [
            'options' => $this->employeeService->formOptions($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->resolveBusinessId($request);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'employee_code' => 'nullable|string|max:50',
            'mobile' => 'nullable|string|max:30',
            'email' => 'nullable|email|max:255',
            'designation' => 'nullable|string|max:100',
            'department' => 'nullable|string|max:100',
            'employment_type' => 'nullable|string|max:50',
            'joining_date' => 'nullable|date',
            'role_id' => 'nullable|integer',
            'primary_shop_id' => 'nullable|integer',
            'login_enabled' => 'boolean',
            'password' => 'nullable|string|min:6',
        ]);

        $this->employeeService->create($businessId, $validated);

        return redirect()->route('grocery.employees.index')->with('success', 'Employee created successfully.');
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
