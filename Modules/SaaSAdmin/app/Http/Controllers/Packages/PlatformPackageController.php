<?php

namespace Modules\SaaSAdmin\Http\Controllers\Packages;

use App\Http\Controllers\Controller;
use App\Models\PlatformAdmin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\SaaSAdmin\Services\Packages\FeatureCatalogService;
use Modules\SaaSAdmin\Services\Packages\PackageManagementService;
use Modules\SaaSAdmin\Services\PlatformRbacService;

class PlatformPackageController extends Controller
{
    public function __construct(
        private readonly PackageManagementService $packages,
        private readonly FeatureCatalogService $catalog,
        private readonly PlatformRbacService $rbac
    ) {
    }

    private function actor(): PlatformAdmin
    {
        /** @var PlatformAdmin|null $user */
        $user = Auth::guard('platform')->user();
        if (! $user) {
            abort(401);
        }

        return $user;
    }

    private function authorizePermission(string $permission): PlatformAdmin
    {
        $actor = $this->actor();
        if (! $this->rbac->hasPermission($actor, $permission)) {
            abort(403, "Missing required platform permission: {$permission}");
        }

        return $actor;
    }

    private function adminPayload(PlatformAdmin $actor): array
    {
        return [
            'id' => $actor->id,
            'name' => $actor->name,
            'email' => $actor->email,
            'role' => $actor->role,
            'permissions' => $this->rbac->getPermissionsForAdmin($actor),
        ];
    }

    public function index(Request $request): Response
    {
        $actor = $this->authorizePermission('businesses.view');
        $filters = [
            'search' => (string) $request->query('search', ''),
            'status' => (string) $request->query('status', ''),
            'visibility' => (string) $request->query('visibility', ''),
        ];

        $data = $this->packages->getDashboardData($filters);

        return Inertia::render('platform/pages/Packages/Index', [
            'admin' => $this->adminPayload($actor),
            'kpis' => $data['kpis'],
            'packages' => $data['packages'],
            'analytics' => $data['analytics'],
            'availableModules' => $this->catalog->getAvailableModules(),
            'featureCatalog' => $this->catalog->getFeatureCatalog(),
            'filters' => $filters,
        ]);
    }

    public function create(): Response
    {
        $actor = $this->authorizePermission('businesses.create');

        return Inertia::render('platform/pages/Packages/Wizard', [
            'admin' => $this->adminPayload($actor),
            'package' => null,
            'availableModules' => $this->catalog->getAvailableModules(),
            'featureCatalog' => $this->catalog->getFeatureCatalog(),
        ]);
    }

    public function edit(int $package): Response
    {
        $actor = $this->authorizePermission('businesses.update');
        $data = $this->packages->getDashboardData();
        $found = collect($data['packages'])->firstWhere('id', $package);
        if (! $found) {
            abort(404);
        }

        return Inertia::render('platform/pages/Packages/Wizard', [
            'admin' => $this->adminPayload($actor),
            'package' => $found,
            'availableModules' => $this->catalog->getAvailableModules(),
            'featureCatalog' => $this->catalog->getFeatureCatalog(),
        ]);
    }

    public function show(int $package): JsonResponse
    {
        $this->authorizePermission('businesses.view');
        $data = $this->packages->getDashboardData();
        $found = collect($data['packages'])->firstWhere('id', $package);
        if (! $found) {
            abort(404);
        }

        $versions = DB::table('platform_package_versions')
            ->where('platform_package_id', $package)
            ->orderByDesc('version_number')
            ->get();

        $activity = DB::table('platform_audit_logs')
            ->where('resource_type', 'PlatformPackage')
            ->where('resource_id', (string) $package)
            ->orderByDesc('id')
            ->limit(20)
            ->get();

        return response()->json([
            'package' => $found,
            'versions' => $versions,
            'activity' => $activity,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.create');
        $validated = $this->validatePackage($request);
        $packageId = $this->packages->saveDraft(null, $validated, $actor, $request->ip());

        if ($request->boolean('publish_now')) {
            $this->packages->publishPackage($packageId, $actor, $request->ip());
        }

        return redirect()->route('platform.packages')->with('status', 'package-saved');
    }

    public function update(Request $request, int $package): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.update');
        $validated = $this->validatePackage($request);
        $this->packages->saveDraft($package, $validated, $actor, $request->ip());

        if ($request->boolean('publish_now')) {
            $this->packages->publishPackage($package, $actor, $request->ip());
        }

        return redirect()->route('platform.packages')->with('status', 'package-updated');
    }

    public function publish(Request $request, int $package): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.approve');
        $this->packages->publishPackage($package, $actor, $request->ip());

        return back()->with('status', 'package-published');
    }

    public function duplicate(Request $request, int $package): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.create');
        $this->packages->duplicatePackage($package, $actor, $request->ip());

        return back()->with('status', 'package-duplicated');
    }

    public function archive(Request $request, int $package): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.suspend');
        $this->packages->archivePackage($package, $actor, $request->ip());

        return back()->with('status', 'package-archived');
    }

    public function restore(Request $request, int $package): RedirectResponse
    {
        $actor = $this->authorizePermission('businesses.suspend');
        $this->packages->restorePackage($package, $actor, $request->ip());

        return back()->with('status', 'package-restored');
    }

    public function compare(): Response
    {
        $actor = $this->authorizePermission('businesses.view');
        $data = $this->packages->getDashboardData();

        return Inertia::render('platform/pages/Packages/Compare', [
            'admin' => $this->adminPayload($actor),
            'packages' => $data['packages'],
            'featureCatalog' => $this->catalog->getFeatureCatalog(),
        ]);
    }

    public function features(): Response
    {
        $actor = $this->authorizePermission('businesses.view');

        return Inertia::render('platform/pages/Packages/Features', [
            'admin' => $this->adminPayload($actor),
            'availableModules' => $this->catalog->getAvailableModules(),
            'featureCatalog' => $this->catalog->getFeatureCatalog(),
        ]);
    }

    public function pricing(): Response
    {
        $actor = $this->authorizePermission('businesses.view');
        $data = $this->packages->getDashboardData();

        return Inertia::render('platform/pages/Packages/Pricing', [
            'admin' => $this->adminPayload($actor),
            'packages' => $data['packages'],
        ]);
    }

    public function history(): Response
    {
        $actor = $this->authorizePermission('audit.view');
        $logs = DB::table('platform_audit_logs')
            ->leftJoin('platform_admins as actor', 'actor.id', '=', 'platform_audit_logs.admin_id')
            ->where('platform_audit_logs.resource_type', 'PlatformPackage')
            ->orderByDesc('platform_audit_logs.id')
            ->limit(100)
            ->get([
                'platform_audit_logs.*',
                'actor.name as actor_name',
            ]);

        return Inertia::render('platform/pages/Packages/History', [
            'admin' => $this->adminPayload($actor),
            'logs' => $logs,
        ]);
    }

    public function settings(): Response
    {
        $actor = $this->authorizePermission('settings.view');

        return Inertia::render('platform/pages/Packages/Settings', [
            'admin' => $this->adminPayload($actor),
            'defaults' => [
                'default_currency' => 'BDT',
                'default_interval' => 'monthly',
                'default_trial_days' => 14,
                'default_visibility' => 'public',
            ],
        ]);
    }

    private function validatePackage(Request $request): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'code' => ['nullable', 'string', 'max:60'],
            'short_description' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:2000'],
            'icon' => ['nullable', 'string', 'max:40'],
            'accent_color' => ['nullable', 'string', 'max:20'],
            'badge_text' => ['nullable', 'string', 'max:40'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'visibility' => ['required', Rule::in(['public', 'internal'])],
            'is_featured' => ['boolean'],
            'currency' => ['required', 'string', 'max:10'],
            'is_free' => ['boolean'],
            'prices' => ['required', 'array'],
            'modules' => ['array'],
            'features' => ['array'],
            'resource_limits' => ['required', 'array'],
            'trial_enabled' => ['boolean'],
            'trial_days' => ['integer', 'min:0', 'max:365'],
        ]);
    }
}
