<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\CurrentStockQueryService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CurrentStockController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CurrentStockQueryService $queryService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'shop_id' => (string) $request->query('shop_id', 'all'),
            'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
            'stock_status' => (string) $request->query('stock_status', 'all'),
        ];

        $result = $this->queryService->query($businessId, $filters);

        return Inertia::render('Grocery::CurrentStock/Index', [
            'items' => $result['items'],
            'stats' => $result['stats'],
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code', 'shop_id']),
            'filters' => $filters,
            'retrievedAt' => now()->toIso8601String(),
        ]);
    }

    public function show(Request $request, ProductVariant $variant): Response|\Illuminate\Http\JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $variant->business_id === $businessId, 404);

        $detail = $this->queryService->detail($businessId, $variant);
        if ($request->wantsJson() && ! $request->header('X-Inertia')) {
            return response()->json($detail);
        }

        return Inertia::render('Grocery::CurrentStock/Show', $detail);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'shop_id' => (string) $request->query('shop_id', 'all'),
            'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
            'stock_status' => (string) $request->query('stock_status', 'all'),
        ];

        $result = $this->queryService->query($businessId, $filters);
        $retrievedAt = now()->toDateTimeString();

        return response()->streamDownload(function () use ($result, $retrievedAt) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Product Code',
                'Product Name',
                'Bangla Name',
                'Variant',
                'SKU',
                'Category',
                'Brand',
                'Base Unit',
                'Physical Quantity',
                'Eligible Quantity',
                'Restricted Quantity',
                'Stock Status',
                'Batch Count',
                'Earliest Expiry',
                'Retrieved At',
            ]);

            foreach ($result['items'] as $row) {
                fputcsv($handle, [
                    $row['product_code'],
                    $row['product_name'],
                    $row['product_name_bn'],
                    $row['variant_name'],
                    $row['sku'],
                    $row['category_name'],
                    $row['brand_name'],
                    $row['base_unit'],
                    $row['physical_quantity'],
                    $row['eligible_quantity'],
                    $row['restricted_quantity'],
                    $row['stock_status_label'],
                    $row['batch_count'],
                    $row['earliest_expiry'] ?? '',
                    $retrievedAt,
                ]);
            }

            fclose($handle);
        }, 'current-stock-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv']);
    }
}
