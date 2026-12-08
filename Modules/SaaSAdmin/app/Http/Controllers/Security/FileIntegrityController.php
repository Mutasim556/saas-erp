<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\Security\FileIntegrityService;

class FileIntegrityController extends Controller
{
    public function __construct(
        private readonly FileIntegrityService $service,
    ) {}

    public function index(Request $request): Response
    {
        $admin = Auth::guard('platform')->user();

        return Inertia::render('platform/pages/FileIntegrity', array_merge(
            $this->service->getDashboardData($request->only(['search', 'status', 'per_page'])),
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

    public function createBaseline(Request $request): RedirectResponse
    {
        $admin = Auth::guard('platform')->user();
        $env = $request->input('environment', 'local');
        $this->service->createBaseline((int) $admin->id, $env);

        return back()->with('status', 'fim-baseline-created');
    }

    public function runScan(Request $request): RedirectResponse
    {
        $admin = Auth::guard('platform')->user();
        $type = $request->input('scan_type', 'quick');
        $this->service->runScan((int) $admin->id, $type);

        return back()->with('status', 'fim-scan-completed');
    }

    public function reviewFinding(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['approved', 'investigating', 'false_positive'])],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->service->reviewFinding($id, $validated['status'], $validated['reason'], (int) $admin->id);

        return back()->with('status', 'fim-finding-reviewed');
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'operating_mode' => ['required', Rule::in(['development', 'production', 'disabled'])],
            'critical_scan_interval_minutes' => ['nullable', 'integer', 'min:5', 'max:1440'],
            'standard_scan_interval_minutes' => ['nullable', 'integer', 'min:15', 'max:1440'],
            'auto_baseline_accept' => ['boolean'],
        ]);

        $this->service->updateSettings($validated);

        return back()->with('status', 'fim-settings-updated');
    }
}
