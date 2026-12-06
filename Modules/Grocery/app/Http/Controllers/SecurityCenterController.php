<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\SecurityCenterService;

class SecurityCenterController extends Controller
{
    public function __construct(
        protected SecurityCenterService $securityService
    ) {
    }

    public function index(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Security/Index', [
            'dashboard' => $this->securityService->dashboard($businessId),
        ]);
    }

    public function loginHistory(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $request->only(['result', 'page', 'per_page']);

        return Inertia::render('Grocery::Security/LoginHistory', [
            'filters' => $filters,
            'history' => $this->securityService->loginHistory($businessId, $filters),
        ]);
    }

    public function sessions(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $data = $this->securityService->activeSessions(
            $businessId,
            (string) $request->session()->getId(),
            (int) $request->user()?->id,
        );

        return Inertia::render('Grocery::Security/Sessions', [
            'sessions' => $data['rows'],
            'kpis' => $data['kpis'],
        ]);
    }

    public function revokeSession(Request $request, string $sessionId): RedirectResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $currentSessionId = (string) $request->session()->getId();
        $actorId = (int) $request->user()?->id;

        if (str_starts_with($sessionId, 'SES-')) {
            $this->securityService->revokeSessionByRef($businessId, $sessionId, $currentSessionId, $actorId);
        } else {
            $this->securityService->revokeSession($businessId, $sessionId, $actorId);
        }

        return back()->with('status', 'session-revoked');
    }

    public function revokeOtherSessions(Request $request): RedirectResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $this->securityService->revokeOtherSessions(
            $businessId,
            (string) $request->session()->getId(),
            (int) $request->user()?->id,
        );

        return back()->with('status', 'other-sessions-revoked');
    }

    public function settings(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);

        return Inertia::render('Grocery::Security/Settings', [
            'settings' => $this->securityService->getSettings($businessId),
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $validated = $request->validate([
            'max_login_attempts' => 'required|integer|min:3|max:20',
            'session_timeout_minutes' => 'required|integer|min:15|max:1440',
            'require_strong_password' => 'boolean',
            'notify_on_new_session' => 'boolean',
        ]);

        $this->securityService->saveSettings($businessId, $validated);

        return redirect()->back()->with('success', 'Security settings updated.');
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
