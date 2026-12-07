<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\Security\AutoBlockingService;

class AutoBlockingController extends Controller
{
    public function __construct(
        private readonly AutoBlockingService $service,
    ) {}

    public function index(Request $request): Response
    {
        $admin = Auth::guard('platform')->user();

        return Inertia::render('platform/pages/AutoBlocking', array_merge(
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

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'operating_mode' => ['required', Rule::in(['disabled', 'monitor_only', 'automatic_enforcement', 'manual_only'])],
            'default_window_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'default_duration_minutes' => ['nullable', 'integer', 'min:1', 'max:10080'],
            'max_duration_minutes' => ['nullable', 'integer', 'min:5', 'max:43200'],
            'escalation_enabled' => ['boolean'],
            'localhost_monitor_only' => ['boolean'],
            'cloudflare_sync_enabled' => ['boolean'],
        ]);

        $this->service->updateSettings($validated);

        return back()->with('status', 'auto-blocking-settings-updated');
    }

    public function storeRule(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:140'],
            'description' => ['nullable', 'string', 'max:255'],
            'event_category' => ['required', 'string', 'max:60'],
            'min_severity' => ['nullable', Rule::in(['low', 'medium', 'high', 'critical'])],
            'scope' => ['nullable', 'string', 'max:40'],
            'attempt_threshold' => ['required', 'integer', 'min:1', 'max:1000'],
            'window_minutes' => ['required', 'integer', 'min:1', 'max:1440'],
            'initial_duration_minutes' => ['required', 'integer', 'min:1', 'max:1440'],
            'is_enabled' => ['boolean'],
        ]);

        $this->service->storeRule($validated);

        return back()->with('status', 'auto-blocking-rule-created');
    }

    public function toggleRule(int $id): RedirectResponse
    {
        $this->service->toggleRule($id);

        return back()->with('status', 'auto-blocking-rule-toggled');
    }

    public function storeRestriction(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'ip_or_cidr' => ['required', 'string', 'max:64'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
            'scope' => ['nullable', 'string', 'max:40'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:43200'],
            'is_permanent' => ['boolean'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->service->createManualRestriction($validated, (int) $admin->id);

        return back()->with('status', 'ip-restriction-created');
    }

    public function releaseRestriction(int $id): RedirectResponse
    {
        $admin = Auth::guard('platform')->user();
        $this->service->releaseRestriction($id, (int) $admin->id);

        return back()->with('status', 'ip-restriction-released');
    }

    public function storeWhitelist(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:140'],
            'ip_or_cidr' => ['required', 'string', 'max:64'],
            'scope' => ['nullable', 'string', 'max:40'],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->service->storeWhitelist($validated, (int) $admin->id);

        return back()->with('status', 'ip-whitelist-created');
    }

    public function destroyWhitelist(int $id): RedirectResponse
    {
        $this->service->deleteWhitelist($id);

        return back()->with('status', 'ip-whitelist-deleted');
    }

    public function simulate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ip' => ['required', 'string', 'max:64'],
            'event_category' => ['required', 'string', 'max:60'],
            'attempts' => ['required', 'integer', 'min:1', 'max:1000'],
            'escalation_level' => ['nullable', 'integer', 'min:1', 'max:4'],
        ]);

        return response()->json($this->service->simulate($validated));
    }
}
