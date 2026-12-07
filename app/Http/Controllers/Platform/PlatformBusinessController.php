<?php

namespace App\Http\Controllers\Platform;

use App\Http\Controllers\Controller;
use App\Services\Platform\PlatformBusinessService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class PlatformBusinessController extends Controller
{
    public function __construct(
        private readonly PlatformBusinessService $businessService,
    ) {}

    public function index(Request $request): Response
    {
        $data = $this->businessService->getDirectoryData(
            $request->only(['search', 'status', 'business_type', 'period', 'per_page', 'sort_by', 'sort_dir'])
        );

        return Inertia::render('platform/pages/Businesses', array_merge($data, [
            'admin' => $this->currentAdminPayload(),
        ]));
    }

    public function show(int $id): JsonResponse
    {
        $business = DB::table('businesses')->where('id', $id)->first();
        abort_if(!$business, 404, 'Business not found.');

        $shops = Schema::hasTable('shops')
            ? DB::table('shops')->where('business_id', $id)->get(['id', 'code', 'name', 'address', 'status'])
            : collect();

        $warehouses = Schema::hasTable('warehouses')
            ? DB::table('warehouses')->where('business_id', $id)->get(['id', 'code', 'name', 'address', 'status'])
            : collect();

        $owners = Schema::hasTable('business_users')
            ? DB::table('business_users as bu')
                ->join('users as u', 'bu.user_id', '=', 'u.id')
                ->where('bu.business_id', $id)
                ->select('u.id', 'u.name', 'u.email', 'bu.role', 'bu.status', 'bu.joined_at')
                ->get()
            : collect();

        $lifecycle = Schema::hasTable('business_lifecycle_histories')
            ? DB::table('business_lifecycle_histories')
                ->where('business_id', $id)
                ->orderByDesc('created_at')
                ->limit(20)
                ->get()
            : collect();

        $activity = Schema::hasTable('platform_activities')
            ? DB::table('platform_activities')
                ->where('details', 'like', "%{$business->name}%")
                ->orderByDesc('created_at')
                ->limit(20)
                ->get()
            : collect();

        $completedSteps = 1;
        if ($owners->isNotEmpty()) $completedSteps++;
        if ($shops->isNotEmpty()) $completedSteps++;
        if ($warehouses->isNotEmpty()) $completedSteps++;
        $onboardingPercent = (int) round(($completedSteps / 5) * 100);

        return response()->json([
            'business' => $business,
            'counts' => [
                'shops' => $shops->count(),
                'warehouses' => $warehouses->count(),
                'employees' => $owners->count(),
                'users' => $owners->where('status', 'active')->count(),
                'modules' => 1,
                'onboarding_percent' => $onboardingPercent,
            ],
            'owners' => $owners,
            'shops' => $shops,
            'warehouses' => $warehouses,
            'employees' => $owners,
            'lifecycle_history' => $lifecycle,
            'activity' => $activity,
        ]);
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'business_type' => ['nullable', 'string', 'max:40'],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:160'],
            'address' => ['nullable', 'string', 'max:500'],
            'timezone' => ['nullable', 'string', 'max:60'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->businessService->updateBusiness($id, $validated, $admin);

        return back()->with('status', 'business-updated');
    }

    public function export(Request $request)
    {
        $csv = $this->businessService->exportBusinessesCsv(
            $request->only(['search', 'status', 'business_type', 'period'])
        );

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="businesses-export-' . now()->format('Y-m-d') . '.csv"',
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('platform/pages/BusinessCreate', [
            'admin' => $this->currentAdminPayload(),
            'eligibleOwners' => $this->businessService->getEligibleOwners(),
            'supportedBusinessTypes' => [
                ['value' => 'grocery', 'label' => 'Grocery & Supermarket'],
                ['value' => 'retail', 'label' => 'General Retail'],
            ],
            'generatedReference' => 'BIZ-' . strtoupper(\Illuminate\Support\Str::random(6)),
            'canActivate' => in_array($this->currentAdminPayload()['role'] ?? '', ['super_admin', 'platform_admin', 'admin'], true),
            'registrationResult' => session('registrationResult'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'logo' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:2048'],
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'code' => ['nullable', 'string', 'max:40'],
            'business_type' => ['required', Rule::in(['grocery', 'retail'])],
            'phone' => ['nullable', 'string', 'max:40'],
            'email' => ['nullable', 'email', 'max:160'],
            'address' => ['required', 'string', 'max:500'],
            'district' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string', 'max:500'],
            'owner_mode' => ['required', Rule::in(['new', 'existing'])],
            'owner_id' => ['nullable', 'required_if:owner_mode,existing', 'integer', 'exists:users,id'],
            'owner_name' => ['nullable', 'required_if:owner_mode,new', 'string', 'max:120'],
            'owner_email' => ['nullable', 'required_if:owner_mode,new', 'email', 'max:160'],
            'owner_phone' => ['nullable', 'string', 'max:40'],
            'owner_language' => ['nullable', Rule::in(['en', 'bn'])],
            'shops' => ['required', 'array', 'min:1'],
            'shops.*.name' => ['required', 'string', 'max:120'],
            'shops.*.code' => ['nullable', 'string', 'max:40'],
            'shops.*.address' => ['nullable', 'string', 'max:300'],
            'shops.*.phone' => ['nullable', 'string', 'max:40'],
            'shops.*.status' => ['nullable', Rule::in(['active', 'inactive'])],
            'warehouses' => ['nullable', 'array'],
            'warehouses.*.name' => ['required', 'string', 'max:120'],
            'warehouses.*.code' => ['nullable', 'string', 'max:40'],
            'warehouses.*.shop_index' => ['nullable', 'integer', 'min:0'],
            'warehouses.*.address' => ['nullable', 'string', 'max:300'],
            'warehouses.*.status' => ['nullable', Rule::in(['active', 'inactive'])],
            'currency' => ['nullable', 'string', 'max:10'],
            'timezone' => ['nullable', 'string', 'max:60'],
            'language' => ['nullable', Rule::in(['en', 'bn'])],
            'date_display' => ['nullable', Rule::in(['date', 'datetime'])],
            'date_format' => ['nullable', 'string', 'max:30'],
            'initial_theme' => ['nullable', 'string', 'max:30'],
            'activate_immediately' => ['boolean'],
            'idempotency_key' => ['nullable', 'string', 'max:80'],
        ]);

        if ($request->hasFile('logo')) {
            $validated['logo_path'] = $request->file('logo')->store('business-logos', 'public');
        }

        $admin = Auth::guard('platform')->user();
        $result = $this->businessService->registerBusiness($validated, $admin);

        return redirect()
            ->route('platform.businesses.create')
            ->with('status', 'business-registered')
            ->with('registrationResult', $result);
    }

    public function transitionStatus(Request $request, int $id): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['active', 'suspended'])],
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $admin = Auth::guard('platform')->user();
        $this->businessService->transitionStatus($id, $validated['status'], $validated['reason'], $admin);

        return back()->with('status', 'business-status-updated');
    }

    public function lifecycleHistory(Request $request): Response
    {
        $data = $this->businessService->getLifecycleHistory(
            $request->only(['search', 'business_id', 'action', 'admin_id', 'period', 'per_page'])
        );

        return Inertia::render('platform/pages/LifecycleHistory', array_merge($data, [
            'admin' => $this->currentAdminPayload(),
        ]));
    }

    public function exportLifecycleHistory(Request $request)
    {
        $csv = $this->businessService->exportLifecycleHistoryCsv(
            $request->only(['search', 'business_id', 'action', 'admin_id', 'period'])
        );

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="lifecycle-history-' . now()->format('Y-m-d') . '.csv"',
        ]);
    }

    private function currentAdminPayload(): ?array
    {
        $admin = Auth::guard('platform')->user();

        return $admin ? [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => $admin->role,
        ] : null;
    }
}
