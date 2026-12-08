<?php

namespace Modules\SaaSAdmin\Http\Controllers\Security;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\Security\CloudflareSecurityService;

class CloudflareSecurityController extends Controller
{
    public function __construct(
        private readonly CloudflareSecurityService $cloudflareService,
    ) {}

    public function index(): Response
    {
        $admin = Auth::guard('platform')->user();

        return Inertia::render('platform/pages/CloudflareSecurity', array_merge(
            $this->cloudflareService->getDashboardData(),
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

    public function saveConnection(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'environment' => ['required', Rule::in(['local', 'staging', 'production'])],
            'account_id' => ['nullable', 'string', 'max:80'],
            'zone_id' => ['nullable', 'string', 'max:80'],
            'domain_name' => ['nullable', 'string', 'max:160'],
            'api_token' => ['nullable', 'string', 'max:255'],
            'ssl_mode' => ['nullable', Rule::in(['full_strict', 'full', 'flexible', 'off'])],
            'monitoring_only' => ['boolean'],
            'verify_remote' => ['boolean'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->cloudflareService->saveConnection($validated, (int) $admin->id);

        return back()->with('status', 'cloudflare-connection-saved');
    }

    public function removeToken(): RedirectResponse
    {
        $this->cloudflareService->removeToken();

        return back()->with('status', 'cloudflare-token-removed');
    }

    public function storeRule(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:140'],
            'description' => ['nullable', 'string', 'max:255'],
            'scope' => ['nullable', 'string', 'max:40'],
            'expression' => ['required', 'string', 'max:1000'],
            'action' => ['required', Rule::in(['block', 'managed_challenge', 'js_challenge', 'log', 'skip'])],
            'publish_now' => ['boolean'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->cloudflareService->createRuleDraft($validated, (int) $admin->id);

        return back()->with('status', 'cloudflare-rule-saved');
    }

    public function toggleRule(int $id): RedirectResponse
    {
        $this->cloudflareService->toggleRule($id);

        return back()->with('status', 'cloudflare-rule-toggled');
    }

    public function destroyRule(int $id): RedirectResponse
    {
        $this->cloudflareService->deleteRule($id);

        return back()->with('status', 'cloudflare-rule-deleted');
    }

    public function syncNow(): RedirectResponse
    {
        $this->cloudflareService->syncNow();

        return back()->with('status', 'cloudflare-sync-completed');
    }
}
