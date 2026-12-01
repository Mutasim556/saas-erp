<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Database\Seeders\GroceryPricingPolicyDemoSeeder;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\PriceChangeRequest;
use Modules\Grocery\Models\PricingPolicy;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\PriceApprovalService;
use Modules\Grocery\Services\PricingService;

class PricingController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected PricingService $pricingService,
        protected PriceApprovalService $approvalService
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));

        $query = ProductVariant::query()
            ->forBusiness($businessId)
            ->active()
            ->with(['product', 'baseUnit'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%");
            });
        }

        $variants = $query->paginate(20)->withQueryString();

        return Inertia::render('Grocery::Pricing/Index', [
            'variants' => $variants,
            'stats' => [
                'variants' => ProductVariant::query()->forBusiness($businessId)->active()->count(),
                'policies' => PricingPolicy::query()->forBusiness($businessId)->active()->count(),
                'pending_approvals' => PriceChangeRequest::query()->forBusiness($businessId)->where('status', 'pending')->count(),
            ],
            'filters' => ['search' => $search],
        ]);
    }

    public function policies(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $policies = PricingPolicy::query()->forBusiness($businessId)->latest('id')->get();

        return Inertia::render('Grocery::Pricing/Policies', [
            'policies' => $policies,
            'can' => ['create' => Gate::allows('create', Product::class)],
        ]);
    }

    public function storePolicy(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'pricing_method' => ['required', Rule::in(['manual', 'fixed_profit', 'markup_percentage', 'target_margin'])],
            'markup_percentage' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'margin_percentage' => ['nullable', 'numeric', 'min:0', 'lt:100'],
            'fixed_profit_amount' => ['nullable', 'numeric', 'min:0'],
            'rounding_method' => ['required', Rule::in(['none', 'nearest_paisa', 'nearest_taka', 'ceil_1', 'ceil_5', 'ceil_10'])],
        ]);

        PricingPolicy::create([
            'business_id' => $businessId,
            'name' => $data['name'],
            'pricing_method' => $data['pricing_method'],
            'cost_basis' => 'weighted_average',
            'markup_percentage' => $data['markup_percentage'] ?? null,
            'margin_percentage' => $data['margin_percentage'] ?? null,
            'fixed_profit_amount' => $data['fixed_profit_amount'] ?? null,
            'rounding_method' => $data['rounding_method'],
            'update_mode' => 'manual_approval',
            'status' => CategoryStatus::Active->value,
            'created_by' => $request->user()?->id,
            'updated_by' => $request->user()?->id,
        ]);

        return back()->with('success', 'Pricing policy created.');
    }

    public function seedPolicies(Request $request, GroceryPricingPolicyDemoSeeder $seeder): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $res = $seeder->seedForBusiness($this->businessContext->resolve($request)->id, $request->user()?->id);

        return back()->with('success', "Seeded {$res['created']} demo pricing policies.");
    }

    public function calculate(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $data = $request->validate([
            'cost' => ['required', 'string', 'max:40'],
            'method' => ['required', Rule::in(['fixed_profit', 'markup_percentage', 'target_margin'])],
            'value' => ['required', 'string', 'max:40'],
            'rounding' => ['required', Rule::in(['none', 'nearest_paisa', 'nearest_taka', 'ceil_1', 'ceil_5', 'ceil_10'])],
        ]);

        try {
            $result = $this->pricingService->calculateSuggestedPrice(
                $data['cost'],
                $data['method'],
                $data['value'],
                $data['rounding']
            );

            return response()->json(['ok' => true, 'result' => $result]);
        } catch (InvalidArgumentException $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()], 422);
        }
    }

    public function approvals(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $requests = PriceChangeRequest::query()
            ->forBusiness($businessId)
            ->with(['variant', 'variantUnit.unit'])
            ->latest('id')
            ->paginate(20);

        return Inertia::render('Grocery::Pricing/Approvals', [
            'requests' => $requests,
            'can' => ['approve' => Gate::allows('create', Product::class)],
        ]);
    }

    public function approve(Request $request, PriceChangeRequest $priceChangeRequest): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $this->approvalService->approve($priceChangeRequest, (int) $request->user()?->id);

        return back()->with('success', 'Price change approved.');
    }

    public function reject(Request $request, PriceChangeRequest $priceChangeRequest): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $this->approvalService->reject($priceChangeRequest, (int) $request->user()?->id, 'Rejected by owner');

        return back()->with('success', 'Price change rejected.');
    }
}
