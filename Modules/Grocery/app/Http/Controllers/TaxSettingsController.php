<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\TaxAuditLog;
use Modules\Grocery\Models\TaxProfile;
use Modules\Grocery\Services\TaxProfileService;

class TaxSettingsController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected TaxProfileService $taxProfileService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $search = trim((string) $request->query('search', ''));
        $classification = (string) $request->query('classification', '');
        $status = (string) $request->query('status', '');

        $query = TaxProfile::query()
            ->where('business_id', $business->id)
            ->with('rateVersions')
            ->orderBy('code');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        if ($classification !== '' && $classification !== 'all') {
            $query->where('classification', $classification);
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $profiles = $query->paginate(10)->withQueryString();

        $allProfiles = TaxProfile::query()->where('business_id', $business->id);
        $unconfiguredProducts = Product::query()
            ->where('business_id', $business->id)
            ->whereNull('tax_profile_id')
            ->where('status', 'active')
            ->count();

        return Inertia::render('Grocery::Settings/Tax/Index', [
            'profiles' => $profiles,
            'allProfiles' => TaxProfile::query()
                ->where('business_id', $business->id)
                ->where('status', 'active')
                ->orderBy('name')
                ->get(['id', 'code', 'name', 'classification', 'price_inclusion_mode']),
            'settings' => $this->taxProfileService->getSettings($business->id, $shop?->id),
            'auditLogs' => TaxAuditLog::query()
                ->where('business_id', $business->id)
                ->with('actor:id,name')
                ->latest('id')
                ->limit(30)
                ->get(),
            'stats' => [
                'total_profiles' => (clone $allProfiles)->count(),
                'active_profiles' => (clone $allProfiles)->where('status', 'active')->count(),
                'compliance_review_needed' => (clone $allProfiles)->where('requires_compliance_review', true)->count(),
                'unconfigured_products' => $unconfiguredProducts,
            ],
            'filters' => [
                'search' => $search,
                'classification' => $classification ?: 'all',
                'status' => $status ?: 'all',
            ],
            'canManage' => Gate::allows('create', Product::class),
        ]);
    }

    public function storeProfile(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $validated = $request->validate([
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('grocery_tax_profiles', 'code')->where('business_id', $business->id),
            ],
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'classification' => ['required', 'in:standard_taxable,reduced_rate,zero_rated,exempt,outside_scope'],
            'component_name' => ['required', 'string', 'max:60'],
            'calculation_method' => ['required', 'in:percentage,fixed_amount,compound'],
            'price_inclusion_mode' => ['required', 'in:exclusive,inclusive'],
            'rate' => ['required', 'numeric', 'gte:0', 'lte:100'],
            'fixed_amount' => ['nullable', 'numeric', 'gte:0'],
            'effective_from' => ['nullable', 'date'],
            'effective_until' => ['nullable', 'date', 'after_or_equal:effective_from'],
            'official_reference' => ['nullable', 'string', 'max:255'],
            'requires_compliance_review' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $this->taxProfileService->createProfile($business->id, $request->user()->id, $validated);

        return back()->with('success', 'Tax profile created successfully.');
    }

    public function updateProfile(Request $request, TaxProfile $taxProfile): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $taxProfile->business_id === $business->id, 404);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'name_bn' => ['nullable', 'string', 'max:120'],
            'classification' => ['required', 'in:standard_taxable,reduced_rate,zero_rated,exempt,outside_scope'],
            'component_name' => ['required', 'string', 'max:60'],
            'calculation_method' => ['required', 'in:percentage,fixed_amount,compound'],
            'price_inclusion_mode' => ['required', 'in:exclusive,inclusive'],
            'status' => ['required', 'in:active,inactive'],
            'official_reference' => ['nullable', 'string', 'max:255'],
            'requires_compliance_review' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'rate' => ['nullable', 'numeric', 'gte:0', 'lte:100'],
            'effective_from' => ['nullable', 'date'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        try {
            $this->taxProfileService->updateProfile($taxProfile, $request->user()->id, $validated);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['rate' => $e->getMessage()]);
        }

        return back()->with('success', 'Tax profile updated.');
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'is_vat_registered' => ['required', 'boolean'],
            'bin_number' => ['nullable', 'string', 'max:60'],
            'legal_business_name' => ['nullable', 'string', 'max:160'],
            'default_inclusion_mode' => ['required', 'in:exclusive,inclusive'],
            'default_tax_profile_id' => [
                'nullable',
                'integer',
                Rule::exists('grocery_tax_profiles', 'id')->where('business_id', $business->id),
            ],
            'display_tax_breakdown' => ['required', 'boolean'],
            'require_tax_configured_for_sale' => ['required', 'boolean'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $this->taxProfileService->updateSettings($business->id, $shop?->id, $request->user()->id, $validated, $validated['reason'] ?? null);

        return back()->with('success', 'Business tax settings saved.');
    }
}
