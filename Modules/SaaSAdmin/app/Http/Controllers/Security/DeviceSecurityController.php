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
use Modules\SaaSAdmin\Services\Security\DeviceSecurityService;

class DeviceSecurityController extends Controller
{
    public function __construct(
        private readonly DeviceSecurityService $service,
    ) {}

    public function index(Request $request): Response
    {
        $admin = Auth::guard('platform')->user();

        return Inertia::render('platform/pages/DeviceSecurity', array_merge(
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

    public function approve(int $id): RedirectResponse
    {
        $this->service->approveDevice($id);

        return back()->with('status', 'device-approved');
    }

    public function reject(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);
        $admin = Auth::guard('platform')->user();
        $this->service->rejectDevice($id, (int) $admin->id, $validated['reason']);

        return back()->with('status', 'device-rejected');
    }

    public function revoke(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:255']]);
        $admin = Auth::guard('platform')->user();
        $this->service->revokeDevice($id, (int) $admin->id, $validated['reason']);

        return back()->with('status', 'device-revoked');
    }

    public function revokeSession(Request $request): RedirectResponse
    {
        $validated = $request->validate(['raw_id_hash' => ['required', 'string', 'size:64']]);
        $this->service->revokeSessionByHash($validated['raw_id_hash']);

        return back()->with('status', 'session-revoked');
    }

    public function storeTerminal(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'terminal_name' => ['required', 'string', 'max:140'],
            'business_id' => ['nullable', 'integer'],
            'category' => ['required', Rule::in(['desktop_pos', 'laptop', 'tablet', 'mobile', 'shared_workstation'])],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->service->registerTerminal($validated, (int) $admin->id);

        return back()->with('status', 'terminal-registered');
    }

    public function saveBusinessPolicy(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'business_id' => ['required', 'integer'],
            'policy_mode' => ['required', Rule::in(['any_verified', 'additional_verification', 'admin_approval', 'approved_only'])],
            'max_devices' => ['nullable', 'integer', 'min:1', 'max:50'],
            'trust_duration_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'concurrent_sessions' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $this->service->saveBusinessPolicy($validated);

        return back()->with('status', 'business-device-policy-saved');
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'global_mode' => ['required', Rule::in(['recognition_only', 'additional_verification', 'admin_approval_required', 'approved_only', 'manual_restrictions'])],
            'trust_duration_days' => ['nullable', 'integer', 'min:1', 'max:365'],
            'max_devices_per_account' => ['nullable', 'integer', 'min:1', 'max:50'],
            'pending_approval_ttl_minutes' => ['nullable', 'integer', 'min:1', 'max:1440'],
            'idle_session_timeout_minutes' => ['nullable', 'integer', 'min:5', 'max:1440'],
            'concurrent_session_limit' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $this->service->updateSettings($validated);

        return back()->with('status', 'device-settings-updated');
    }

    public function simulate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'account_type' => ['required', Rule::in(['platform_admin', 'user', 'cashier'])],
            'trust_status' => ['required', Rule::in(['unrecognized', 'trusted', 'expired', 'revoked', 'rejected'])],
        ]);

        return response()->json($this->service->simulatePolicy($validated));
    }
}
