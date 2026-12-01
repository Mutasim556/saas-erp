<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\InventoryRejectionAudit;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\CurrentStockQueryService;
use Modules\Grocery\Services\InventorySafetyAuditService;
use Modules\Grocery\Services\InventorySafetyValidator;

class StockSafetyController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected InventorySafetyAuditService $auditService,
        protected InventorySafetyValidator $validator,
        protected CurrentStockQueryService $currentStockService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $audit = session('safety_audit') ?? $this->auditService->runAudit($businessId);
        $validationResult = session('advisory_validation');

        $rejections = InventoryRejectionAudit::query()
            ->where('business_id', $businessId)
            ->with(['actor:id,name', 'warehouse:id,name', 'variant.product:id,name'])
            ->latest('id')
            ->limit(50)
            ->get();

        $restrictedStock = $this->currentStockService->query($businessId, ['stock_status' => 'restricted'])['items']
            ->merge($this->currentStockService->query($businessId, ['stock_status' => 'fully_restricted'])['items'])
            ->values();

        return Inertia::render('Grocery::StockSafety/Index', [
            'audit' => $audit,
            'rejections' => $rejections,
            'restrictedStock' => $restrictedStock,
            'validationResult' => $validationResult,
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->with(['product:id,name', 'baseUnit:id,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'name', 'sku']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'batches' => Batch::query()->where('business_id', $businessId)->orderByDesc('id')->get(['id', 'batch_code', 'variant_id']),
        ]);
    }

    public function runAudit(Request $request): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $audit = $this->auditService->runAudit($businessId);

        return redirect()
            ->route('grocery.stock-safety.index')
            ->with('safety_audit', $audit)
            ->with('success', $audit['is_safe'] ? 'Safety audit passed with zero critical issues.' : 'Safety audit detected critical issues.');
    }

    public function validateAdvisory(Request $request): RedirectResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'warehouse_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'batch_id' => ['nullable', 'integer'],
        ]);

        $result = $this->validator->validateAdvisory(
            $businessId,
            (int) $validated['variant_id'],
            (int) $validated['warehouse_id'],
            (string) $validated['quantity'],
            ! empty($validated['batch_id']) ? (int) $validated['batch_id'] : null,
        );

        return redirect()
            ->route('grocery.stock-safety.index')
            ->with('advisory_validation', $result);
    }
}
