<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Services\SupplierReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupplierReportController extends Controller
{
    public function __construct(
        private readonly SupplierReportService $supplierReportService,
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->supplierReportService->normalizeFilters($request->all());
        $perPage = $this->resolvePerPage($request);

        $validTabs = [
            'overview',
            'performance',
            'purchase-history',
            'products-prices',
            'delivery',
            'payables-aging',
            'payments',
            'advances',
            'returns',
            'reconciliation',
        ];
        if (! in_array($tab, $validTabs, true)) {
            $tab = 'overview';
        }

        $payload = match ($tab) {
            'performance' => ['performance' => $this->supplierReportService->performance($businessId, $filters, $perPage, $canViewCost)],
            'purchase-history' => ['purchaseHistory' => $this->supplierReportService->purchaseHistory($businessId, $filters, $perPage, $canViewCost)],
            'products-prices' => ['productsPrices' => $this->supplierReportService->productsPrices($businessId, $filters, $canViewCost)],
            'delivery' => ['delivery' => $this->supplierReportService->delivery($businessId, $filters)],
            'payables-aging' => ['payablesAging' => $this->supplierReportService->payablesAging($businessId, $filters, $canViewCost)],
            'payments' => ['payments' => $this->supplierReportService->payments($businessId, $filters, $canViewCost)],
            'advances' => ['advances' => $this->supplierReportService->advances($businessId, $filters, $canViewCost)],
            'returns' => ['returns' => $this->supplierReportService->returns($businessId, $filters, $canViewCost)],
            'reconciliation' => ['reconciliation' => $this->supplierReportService->reconciliation($businessId, $filters, $canViewCost)],
            default => ['overview' => $this->supplierReportService->overview($businessId, $filters, $canViewCost)],
        };

        return Inertia::render('Grocery::Reports/Suppliers/Index', array_merge([
            'activeTab' => $tab,
            'filters' => $filters,
            'filterOptions' => $this->supplierReportService->filterOptions($businessId),
            'selectedSupplier' => ! empty($filters['supplier_id'])
                ? \Illuminate\Support\Facades\DB::table('grocery_suppliers')
                    ->where('business_id', $businessId)
                    ->where('id', $filters['supplier_id'])
                    ->first()
                : null,
            'canViewCost' => $canViewCost,
            'lastRefreshedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], $payload));
    }

    public function preview(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->supplierReportService->normalizeFilters($request->all());
        $overview = $this->supplierReportService->overview($businessId, $filters, $canViewCost);

        return response()->view('grocery::receipts.supplier-report', [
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
        $filters = $this->supplierReportService->normalizeFilters($request->all());
        $format = (string) $request->input('format', 'csv');

        if ($format === 'pdf') {
            $overview = $this->supplierReportService->overview($businessId, $filters, $canViewCost);

            return response()->view('grocery::receipts.supplier-report', [
                'businessName' => $user->business?->name ?? 'Sumit Mart',
                'filters' => $filters,
                'overview' => $overview,
                'canViewCost' => $canViewCost,
                'generatedBy' => $user->name,
                'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
            ]);
        }

        $rows = $this->supplierReportService->performance($businessId, $filters, 500, $canViewCost)->items();
        $filename = 'supplier-report-' . $filters['from_date'] . '-to-' . $filters['to_date'] . '.csv';

        return response()->streamDownload(function () use ($rows, $canViewCost) {
            $out = fopen('php://output', 'w');
            $headers = ['Code', 'Supplier', 'Invoices', 'Last Purchase'];
            if ($canViewCost) {
                $headers = array_merge($headers, ['Gross Purchases', 'Discounts', 'Net Purchases']);
            }
            fputcsv($out, $headers);

            foreach ($rows as $row) {
                $line = [
                    $this->safeCsvCell($row['supplier_code']),
                    $this->safeCsvCell($row['name']),
                    (string) $row['invoice_count'],
                    $this->safeCsvCell($row['last_purchase_date'] ?? '—'),
                ];
                if ($canViewCost) {
                    $line[] = number_format((float) ($row['gross_purchases'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['discounts'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['net_purchases'] ?? 0), 2, '.', '');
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
