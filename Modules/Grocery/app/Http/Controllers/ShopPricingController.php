<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Enums\CategoryStatus;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\ShopVariantPrice;
use Modules\Grocery\Services\PricingService;

class ShopPricingController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected PricingService $pricingService
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);
        $selectedShopId = (int) ($request->query('shop_id') ?: ($shops->first()?->id ?? 0));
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

        $overrides = $selectedShopId > 0
            ? ShopVariantPrice::query()
                ->forBusiness($businessId)
                ->forShop($selectedShopId)
                ->active()
                ->get()
                ->groupBy('variant_id')
            : collect();

        return Inertia::render('Grocery::ShopPricing/Index', [
            'shops' => $shops,
            'selectedShopId' => $selectedShopId,
            'variants' => $variants,
            'overrides' => $overrides,
            'filters' => ['search' => $search],
            'can' => ['update' => Gate::allows('create', Product::class)],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'shop_id' => ['required', 'integer', Rule::exists('shops', 'id')->where('business_id', $businessId)],
            'variant_id' => ['required', 'integer', Rule::exists('grocery_product_variants', 'id')->where('business_id', $businessId)],
            'pricing_channel' => ['required', Rule::in(['retail', 'wholesale'])],
            'pricing_mode' => ['required', Rule::in(['inherit', 'manual_override', 'fixed_adjustment', 'percentage_adjustment'])],
            'manual_price' => ['nullable', 'numeric', 'min:0'],
            'adjustment_amount' => ['nullable', 'numeric'],
            'adjustment_percentage' => ['nullable', 'numeric', 'min:-99.99', 'max:1000'],
        ]);

        ShopVariantPrice::query()
            ->forBusiness($businessId)
            ->forShop((int) $data['shop_id'])
            ->where('variant_id', (int) $data['variant_id'])
            ->where('pricing_channel', $data['pricing_channel'])
            ->whereNull('variant_unit_id')
            ->where('status', CategoryStatus::Active->value)
            ->update(['status' => CategoryStatus::Inactive->value, 'effective_until' => now()]);

        if ($data['pricing_mode'] !== 'inherit') {
            ShopVariantPrice::create([
                'business_id' => $businessId,
                'shop_id' => (int) $data['shop_id'],
                'variant_id' => (int) $data['variant_id'],
                'pricing_channel' => $data['pricing_channel'],
                'pricing_mode' => $data['pricing_mode'],
                'manual_price' => $data['manual_price'] ?? null,
                'adjustment_amount' => $data['adjustment_amount'] ?? null,
                'adjustment_percentage' => $data['adjustment_percentage'] ?? null,
                'effective_from' => now(),
                'status' => CategoryStatus::Active->value,
                'approved_by' => $request->user()?->id,
                'approved_at' => now(),
                'created_by' => $request->user()?->id,
                'updated_by' => $request->user()?->id,
            ]);
        }

        return back()->with('success', 'Shop pricing updated.');
    }

    public function comparison(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);
        $variants = ProductVariant::query()
            ->forBusiness($businessId)
            ->active()
            ->with(['baseUnit'])
            ->latest('id')
            ->paginate(20);

        return Inertia::render('Grocery::ShopPricing/Comparison', [
            'shops' => $shops,
            'variants' => $variants,
        ]);
    }
}
