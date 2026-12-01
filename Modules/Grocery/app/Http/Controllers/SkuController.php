<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\SkuGenerationService;

class SkuController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected SkuGenerationService $skuService
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $coverage = (string) $request->query('coverage', 'all');

        $query = ProductVariant::query()
            ->forBusiness($businessId)
            ->with(['product.category', 'product.brand', 'baseUnit', 'attributeValues'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('sku', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhereHas('product', fn ($p) => $p->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            });
        }

        if ($coverage === 'assigned') {
            $query->whereNotNull('sku');
        } elseif ($coverage === 'missing') {
            $query->whereNull('sku');
        }

        $variants = $query->paginate(20)->withQueryString();

        $all = ProductVariant::query()->forBusiness($businessId);
        $total = (clone $all)->count();
        $assigned = (clone $all)->whereNotNull('sku')->count();

        return Inertia::render('Grocery::Skus/Index', [
            'variants' => $variants,
            'stats' => [
                'total' => $total,
                'assigned' => $assigned,
                'missing' => $total - $assigned,
                'coverage_percent' => $total > 0 ? round(($assigned / $total) * 100, 1) : 100,
            ],
            'filters' => [
                'search' => $search,
                'coverage' => $coverage,
            ],
            'can' => [
                'update' => Gate::allows('create', Product::class),
            ],
        ]);
    }

    public function settings(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $settings = $this->skuService->getOrCreateSettings($businessId);

        return Inertia::render('Grocery::Skus/Settings', [
            'settings' => $settings,
            'supportedTokens' => SkuGenerationService::SUPPORTED_TOKENS,
            'preview' => $this->skuService->preview($businessId),
        ]);
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'auto_generate' => ['required', 'boolean'],
            'allow_manual_override' => ['required', 'boolean'],
            'template' => ['required', 'string', 'max:120'],
            'prefix' => ['nullable', 'string', 'max:20'],
            'separator' => ['required', 'string', 'max:5'],
            'sequence_padding' => ['required', 'integer', 'min:1', 'max:12'],
        ]);

        try {
            $this->skuService->validateTemplate($data['template']);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['template' => $e->getMessage()])->withInput();
        }

        $settings = $this->skuService->getOrCreateSettings($businessId);
        $settings->update($data);

        return back()->with('success', 'SKU settings updated.');
    }

    public function preview(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $data = $request->validate([
            'template' => ['required', 'string', 'max:120'],
            'prefix' => ['nullable', 'string', 'max:20'],
            'separator' => ['required', 'string', 'max:5'],
            'sequence_padding' => ['required', 'integer', 'min:1', 'max:12'],
        ]);

        try {
            $preview = $this->skuService->preview($businessId, null, $data);

            return response()->json(['ok' => true, 'preview' => $preview]);
        } catch (InvalidArgumentException $e) {
            return response()->json(['ok' => false, 'message' => $e->getMessage()], 422);
        }
    }

    public function generateMissing(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $missing = ProductVariant::query()->forBusiness($businessId)->whereNull('sku')->get();

        foreach ($missing as $variant) {
            $this->skuService->assignAutomaticSku($variant, $request->user()?->id);
        }

        return back()->with('success', "Assigned SKUs to {$missing->count()} variants.");
    }

    public function correct(Request $request, ProductVariant $variant): RedirectResponse
    {
        Gate::authorize('update', $variant);

        $data = $request->validate([
            'sku' => ['required', 'string', 'max:100'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        try {
            $this->skuService->assignManualSku($variant, $data['sku'], $request->user()?->id, $data['reason']);
        } catch (InvalidArgumentException $e) {
            return back()->withErrors(['sku' => $e->getMessage()]);
        }

        return back()->with('success', "SKU updated to {$variant->fresh()->sku}.");
    }
}
