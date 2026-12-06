<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Services\PurchaseReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PurchaseReportController extends Controller
{
    public function __construct(
        private readonly PurchaseReportService $purchaseReportService,
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->purchaseReportService->normalizeFilters($request->all());
        $perPage = $this->resolvePerPage($request);

        $validTabs = [
            'overview',
            'register',
            'periodic',
            'products',
            'suppliers',
            'price-history',
            'landed-cost',
            'receiving',
            'payments',
            'returns-discounts',
        ];
        if (! in_array($tab, $validTabs, true)) {
            $tab = 'overview';
        }

        $payload = match ($tab) {
            'register' => ['register' => $this->purchaseReportService->register($businessId, $filters, $perPage, $canViewCost)],
            'periodic' => ['periodic' => $this->purchaseReportService->periodic($businessId, $filters, $canViewCost)],
            'products' => ['products' => $this->purchaseReportService->products($businessId, $filters, $perPage, $canViewCost)],
            'suppliers' => ['suppliers' => $this->purchaseReportService->suppliers($businessId, $filters, $canViewCost)],
            'price-history' => ['priceHistory' => $this->purchaseReportService->priceHistory($businessId, $filters, $canViewCost)],
            'landed-cost' => ['landedCost' => $this->purchaseReportService->landedCost($businessId, $filters, $canViewCost)],
            'receiving' => ['receiving' => $this->purchaseReportService->receiving($businessId, $filters)],
            'payments' => ['payments' => $this->purchaseReportService->payments($businessId, $filters, $canViewCost)],
            'returns-discounts' => ['returnsDiscounts' => $this->purchaseReportService->returnsDiscounts($businessId, $filters, $canViewCost)],
            default => ['overview' => $this->purchaseReportService->overview($businessId, $filters, $canViewCost)],
        };

        return Inertia::render('Grocery::Reports/Purchases/Index', array_merge([
            'activeTab' => $tab,
            'filters' => $filters,
            'filterOptions' => $this->purchaseReportService->filterOptions($businessId),
            'canViewCost' => $canViewCost,
            'lastRefreshedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], $payload));
    }

    public function purchaseDetails(Request $request, int $invoiceId): JsonResponse
    {
        $details = $this->purchaseReportService->purchaseDetails(
            $this->resolveBusinessId($request),
            $invoiceId,
            $this->canViewCost($request->user()),
        );

        if (! $details) {
            return response()->json(['message' => 'Purchase invoice not found.'], 404);
        }

        return response()->json($details);
    }

    public function preview(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->purchaseReportService->normalizeFilters($request->all());
        $overview = $this->purchaseReportService->overview($businessId, $filters, $canViewCost);

        return response()->view('grocery::receipts.purchase-report', [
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
        $filters = $this->purchaseReportService->normalizeFilters($request->all());
        $format = (string) $request->input('format', 'csv');

        if ($format === 'pdf') {
            $overview = $this->purchaseReportService->overview($businessId, $filters, $canViewCost);

            return response()->view('grocery::receipts.purchase-report', [
                'businessName' => $user->business?->name ?? 'Sumit Mart',
                'filters' => $filters,
                'overview' => $overview,
                'canViewCost' => $canViewCost,
                'generatedBy' => $user->name,
                'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
            ]);
        }

        $rows = $this->purchaseReportService->register($businessId, $filters, 500, $canViewCost)->items();
        $filename = 'purchase-report-' . $filters['from_date'] . '-to-' . $filters['to_date'] . '.csv';

        return response()->streamDownload(function () use ($rows, $canViewCost) {
            $out = fopen('php://output', 'w');
            $headers = ['Invoice', 'Supplier Invoice', 'Date', 'Supplier', 'Warehouse', 'Items'];
            if ($canViewCost) {
                $headers = array_merge($headers, ['Gross Value', 'Discount', 'Landed Expenses', 'Net Total']);
            }
            fputcsv($out, $headers);

            foreach ($rows as $row) {
                $line = [
                    $this->safeCsvCell($row['invoice_number']),
                    $this->safeCsvCell($row['supplier_invoice_number']),
                    $this->safeCsvCell($row['invoice_date']),
                    $this->safeCsvCell($row['supplier_name']),
                    $this->safeCsvCell($row['warehouse_name']),
                    (string) $row['item_count'],
                ];
                if ($canViewCost) {
                    $line[] = number_format((float) ($row['gross_value'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['discount'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['landed_expenses'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['net_total'] ?? 0), 2, '.', '');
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
