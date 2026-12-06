<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Services\InventoryReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class InventoryReportController extends Controller
{
    public function __construct(
        private readonly InventoryReportService $inventoryReportService,
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->inventoryReportService->normalizeFilters($request->all());
        $perPage = $this->resolvePerPage($request);

        $validTabs = [
            'overview',
            'stock-position',
            'movements',
            'valuation',
            'aging',
            'turnover',
            'warehouses',
            'risks',
            'losses',
            'reconciliation',
        ];
        if (! in_array($tab, $validTabs, true)) {
            $tab = 'overview';
        }

        $payload = match ($tab) {
            'stock-position' => ['stockPosition' => $this->inventoryReportService->stockPosition($businessId, $filters, $perPage, $canViewCost)],
            'movements' => ['movements' => $this->inventoryReportService->movements($businessId, $filters, $perPage, $canViewCost)],
            'valuation' => ['valuation' => $this->inventoryReportService->valuation($businessId, $filters, $perPage, $canViewCost)],
            'aging' => ['aging' => $this->inventoryReportService->aging($businessId, $filters, $canViewCost)],
            'turnover' => ['turnover' => $this->inventoryReportService->turnover($businessId, $filters, $canViewCost)],
            'warehouses' => ['warehouses' => $this->inventoryReportService->warehouses($businessId, $filters, $canViewCost)],
            'risks' => ['risks' => $this->inventoryReportService->risks($businessId, $filters)],
            'losses' => ['losses' => $this->inventoryReportService->losses($businessId, $filters, $canViewCost)],
            'reconciliation' => ['reconciliation' => $this->inventoryReportService->reconciliation($businessId, $filters, $canViewCost)],
            default => ['overview' => $this->inventoryReportService->overview($businessId, $filters, $canViewCost)],
        };

        return Inertia::render('Grocery::Reports/Inventory/Index', array_merge([
            'activeTab' => $tab,
            'filters' => $filters,
            'filterOptions' => $this->inventoryReportService->filterOptions($businessId),
            'canViewCost' => $canViewCost,
            'lastRefreshedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], $payload));
    }

    public function preview(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->inventoryReportService->normalizeFilters($request->all());
        $overview = $this->inventoryReportService->overview($businessId, $filters, $canViewCost);

        return response()->view('grocery::receipts.inventory-report', [
            'businessName' => $user->business?->name ?? 'Sumit Mart',
            'filters' => $filters,
            'overview' => $overview,
            'canViewCost' => $canViewCost,
            'generatedBy' => $user->name,
            'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ]);
    }

    public function export(Request $request): StreamedResponse|Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->inventoryReportService->normalizeFilters($request->all());
        $format = (string) $request->input('format', 'csv');

        if ($format === 'pdf') {
            $overview = $this->inventoryReportService->overview($businessId, $filters, $canViewCost);

            return response()->view('grocery::receipts.inventory-report', [
                'businessName' => $user->business?->name ?? 'Sumit Mart',
                'filters' => $filters,
                'overview' => $overview,
                'canViewCost' => $canViewCost,
                'generatedBy' => $user->name,
                'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
            ]);
        }

        $rows = $this->inventoryReportService->stockPosition($businessId, $filters, 500, $canViewCost)->items();
        $filename = 'inventory-report-' . $filters['to_date'] . '.csv';

        return response()->streamDownload(function () use ($rows, $canViewCost) {
            $out = fopen('php://output', 'w');
            $headers = ['Product', 'SKU', 'Category', 'Warehouse', 'Base Unit', 'On-Hand Qty', 'Status'];
            if ($canViewCost) {
                $headers = array_merge($headers, ['Unit Cost', 'Carrying Value']);
            }
            fputcsv($out, $headers);

            foreach ($rows as $row) {
                $line = [
                    $this->safeCsvCell($row['product_name']),
                    $this->safeCsvCell($row['sku']),
                    $this->safeCsvCell($row['category_name']),
                    $this->safeCsvCell($row['warehouse_name']),
                    $this->safeCsvCell($row['base_unit']),
                    number_format((float) $row['quantity_on_hand'], 3, '.', ''),
                    $this->safeCsvCell($row['stock_status']),
                ];
                if ($canViewCost) {
                    $line[] = number_format((float) ($row['unit_cost'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['carrying_value'] ?? 0), 2, '.', '');
                }
                fputcsv($out, $line);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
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
            return (int) ($user->businesses()->value('businesses.id') ?? 0);
        }
        return (int) ($user->business_id ?? 0);
    }

    private function resolvePerPage(Request $request): int
    {
        $perPage = (int) $request->input('per_page', 10);
        return in_array($perPage, [10, 25, 50, 100], true) ? $perPage : 10;
    }

    private function canViewCost($user): bool
    {
        if (! $user) {
            return false;
        }
        if (method_exists($user, 'hasRole') && $user->hasRole(['owner', 'admin', 'super-admin', 'manager', 'accountant'])) {
            return true;
        }
        return ($user->role ?? null) !== 'cashier';
    }

    private function safeCsvCell(?string $value): string
    {
        $v = (string) ($value ?? '');
        if ($v !== '' && in_array($v[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $v;
        }
        return $v;
    }
}
