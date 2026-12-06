<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\CogsReportingService;
use Mpdf\Mpdf;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CogsController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CogsReportingService $cogsService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): Response
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $perPage = in_array($request->integer('per_page', 10), [10, 25, 50, 100], true)
            ? $request->integer('per_page', 10)
            : 10;

        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'warehouse_id' => (string) $request->query('warehouse_id', ''),
            'variant_id' => (string) $request->query('variant_id', ''),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
            'layer_status' => (string) $request->query('layer_status', 'all'),
            'per_page' => $perPage,
        ];

        return Inertia::render('Grocery::Cogs/Index', [
            'activeTab' => $tab,
            'dashboard' => $this->cogsService->dashboard($business->id, $filters),
            'ledger' => $this->cogsService->ledger($business->id, $filters, $perPage),
            'productHistory' => $this->cogsService->productCostHistory($business->id, $filters, $perPage),
            'costLayers' => $this->cogsService->costLayers($business->id, $filters, $perPage),
            'returnAdjustments' => $this->cogsService->returnAdjustments($business->id, $filters, $perPage),
            'warehouses' => Warehouse::query()
                ->where('business_id', $business->id)
                ->orderBy('name')
                ->get(['id', 'name', 'code']),
            'variants' => ProductVariant::query()
                ->where('business_id', $business->id)
                ->with('product:id,name,name_bn')
                ->orderBy('sku')
                ->limit(200)
                ->get(['id', 'product_id', 'sku', 'name']),
            'filters' => $filters,
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $filters = [
            'search' => trim((string) $request->query('search', '')),
            'warehouse_id' => (string) $request->query('warehouse_id', ''),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
        ];
        $rows = $this->cogsService->ledger($business->id, $filters, 5000);

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Posted At', 'Invoice', 'Product', 'SKU', 'Warehouse', 'Method', 'Base Qty', 'Unit Cost (BDT)', 'Allocated COGS (BDT)']);
            foreach ($rows as $r) {
                fputcsv($out, [
                    $r->posted_at?->toDateTimeString() ?? '',
                    $r->saleInvoice?->invoice_number ?? '',
                    $r->variant?->product?->name ?? '',
                    $r->variant?->sku ?? '',
                    $r->warehouse?->name ?? '',
                    $r->valuation_method,
                    $r->base_quantity,
                    $r->unit_cost,
                    $r->allocated_cost,
                ]);
            }
            fclose($out);
        }, 'cogs-sales-ledger.csv');
    }

    public function pdf(Request $request): HttpResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $filters = [
            'warehouse_id' => (string) $request->query('warehouse_id', ''),
            'date_from' => (string) $request->query('date_from', ''),
            'date_to' => (string) $request->query('date_to', ''),
        ];
        $dashboard = $this->cogsService->dashboard($business->id, $filters);

        $html = view('grocery::receipts.cogs-statement', [
            'business' => $business,
            'dashboard' => $dashboard,
            'filters' => $filters,
        ])->render();

        $mpdf = new Mpdf([
            'format' => 'A4',
            'mode' => 'utf-8',
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
            'tempDir' => storage_path('app/mpdf-temp'),
        ]);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output('', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="COGS-Statement.pdf"',
        ]);
    }
}
