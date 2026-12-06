<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\StockMovementReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StockMovementReportController extends Controller
{
    public function __construct(
        protected StockMovementReportService $reportService
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all(), $tab);
        $activeTab = $filters['tab'];

        $data = match ($activeTab) {
            'register' => $this->reportService->register($businessId, $filters),
            'products' => $this->reportService->products($businessId, $filters),
            'warehouses' => $this->reportService->warehouses($businessId, $filters),
            'in-out' => $this->reportService->inOut($businessId, $filters),
            'transfers' => $this->reportService->transfers($businessId, $filters),
            'adjustments' => $this->reportService->adjustments($businessId, $filters),
            'losses' => $this->reportService->losses($businessId, $filters),
            'batches-repacking' => $this->reportService->batchesRepacking($businessId, $filters),
            'reconciliation' => $this->reportService->reconciliation($businessId, $filters),
            default => $this->reportService->overview($businessId, $filters),
        };

        return Inertia::render('Grocery::Reports/StockMovements/Index', [
            'filters' => $filters,
            'filterOptions' => $this->reportService->filterOptions($businessId),
            'reportData' => $data,
        ]);
    }

    public function preview(Request $request)
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all());
        $overview = $this->reportService->overview($businessId, $filters);
        $register = $this->reportService->register($businessId, array_merge($filters, ['per_page' => 100]));

        return response()->view('grocery::receipts.stock-movement-report', [
            'filters' => $filters,
            'overview' => $overview,
            'rows' => $register['rows'],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all());
        $register = $this->reportService->register($businessId, array_merge($filters, ['per_page' => 100]));

        $filename = 'stock-movement-report-' . now()->format('Y-m-d-His') . '.csv';

        return response()->streamDownload(function () use ($register) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Movement Ref',
                'Date',
                'Product',
                'SKU',
                'Type',
                'Direction',
                'Warehouse',
                'Base Quantity',
                'Unit',
                'Source',
            ]);

            foreach ($register['rows'] as $row) {
                fputcsv($handle, [
                    $row['movement_ref'],
                    $row['created_at'],
                    $row['product_name'],
                    $row['sku'],
                    $row['movement_type'],
                    $row['direction'],
                    $row['warehouse_name'],
                    $row['base_quantity'],
                    $row['unit_name'],
                    $row['source_type'] ?? '',
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    private function resolveBusinessId(Request $request): int
    {
        if (function_exists('current_business_id') && current_business_id()) {
            return (int) current_business_id();
        }
        $sessionId = $request->session()->get('current_business_id');
        if ($sessionId) {
            return (int) $sessionId;
        }
        $user = $request->user();
        if ($user && method_exists($user, 'businesses')) {
            return (int) ($user->businesses()->first()?->id ?? 0);
        }

        return 0;
    }
}
