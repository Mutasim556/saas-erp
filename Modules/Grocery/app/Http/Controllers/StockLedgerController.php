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
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\Batch;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\StockLedgerQueryService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StockLedgerController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected StockLedgerQueryService $ledgerService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $variants = ProductVariant::query()
            ->where('business_id', $businessId)
            ->with(['product:id,name,code', 'baseUnit:id,short_name'])
            ->orderBy('sku')
            ->get(['id', 'product_id', 'base_unit_id', 'name', 'sku']);

        $variantId = $request->query('variant_id') ?: ($variants->first()?->id ? (string) $variants->first()->id : '');

        $filters = [
            'variant_id' => $variantId,
            'shop_id' => (string) $request->query('shop_id', 'all'),
            'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
            'batch_id' => (string) $request->query('batch_id', 'all'),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
            'date_basis' => (string) $request->query('date_basis', 'occurred_at'),
            'movement_type' => (string) $request->query('movement_type', 'all'),
            'direction' => (string) $request->query('direction', 'all'),
        ];

        $ledger = $this->ledgerService->query($businessId, $filters);

        return Inertia::render('Grocery::StockLedger/Index', [
            'ledger' => $ledger,
            'variants' => $variants->map(fn (ProductVariant $v) => [
                'id' => $v->id,
                'sku' => $v->sku,
                'name' => $v->name,
                'product_name' => $v->product?->name ?? '—',
                'base_unit' => $v->baseUnit?->short_name ?? '',
            ]),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
            'batches' => Batch::query()->where('business_id', $businessId)->orderByDesc('id')->get(['id', 'batch_code', 'variant_id']),
            'movementTypes' => collect(StockMovementType::cases())->map(fn (StockMovementType $t) => [
                'value' => $t->value,
                'label' => $t->label(),
            ])->values(),
            'filters' => [
                ...$filters,
                'date_from' => $ledger['date_from'],
                'date_to' => $ledger['date_to'],
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $filters = [
            'variant_id' => (string) $request->query('variant_id', ''),
            'shop_id' => (string) $request->query('shop_id', 'all'),
            'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
            'batch_id' => (string) $request->query('batch_id', 'all'),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
            'date_basis' => (string) $request->query('date_basis', 'occurred_at'),
            'movement_type' => (string) $request->query('movement_type', 'all'),
            'direction' => (string) $request->query('direction', 'all'),
        ];

        $ledger = $this->ledgerService->query($businessId, $filters);

        return response()->streamDownload(function () use ($ledger) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, [
                'Movement ID',
                'Occurred At',
                'Posted At',
                'Movement Type',
                'Warehouse',
                'Stock In',
                'Stock Out',
                'Running Balance',
                'Source',
                'Actor',
                'Notes',
            ]);

            foreach ($ledger['rows'] as $row) {
                fputcsv($handle, [
                    $row['id'],
                    $row['occurred_at'] ?? '',
                    $row['created_at'] ?? '',
                    $row['movement_type_label'],
                    $row['warehouse_name'],
                    $row['stock_in'],
                    $row['stock_out'],
                    $row['running_balance'],
                    $row['source_type'] ? "{$row['source_type']} #{$row['source_id']}" : '',
                    $row['actor_name'],
                    $row['notes'] ?? '',
                ]);
            }

            fclose($handle);
        }, 'stock-ledger-'.$ledger['date_from'].'-to-'.$ledger['date_to'].'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function pdf(Request $request)
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $variants = ProductVariant::where('business_id', $businessId)->with(['product:id,name', 'baseUnit:id,short_name'])->orderBy('sku')->get();
        $variantId = (string) ($request->query('variant_id') ?: ($variants->first()?->id ?? ''));
        $variant = $variants->firstWhere('id', (int) $variantId);

        $filters = [
            'variant_id' => $variantId,
            'shop_id' => (string) $request->query('shop_id', 'all'),
            'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
            'batch_id' => (string) $request->query('batch_id', 'all'),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
            'date_basis' => (string) $request->query('date_basis', 'occurred_at'),
            'movement_type' => (string) $request->query('movement_type', 'all'),
            'direction' => (string) $request->query('direction', 'all'),
        ];

        $ledger = $this->ledgerService->query($businessId, $filters);
        $html = view('grocery::receipts.stock-ledger', [
            'ledger' => $ledger,
            'variant' => $variant,
            'unit' => $variant?->baseUnit?->short_name ?? '',
        ])->render();

        $mpdf = new \Mpdf\Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output('stock-ledger-statement.pdf', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="stock-ledger-statement.pdf"',
        ]);
    }
}
