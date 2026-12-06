<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Services\SalesReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SalesReportController extends Controller
{
    public function __construct(
        private readonly SalesReportService $salesReportService,
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->salesReportService->normalizeFilters($request->all());
        $perPage = $this->resolvePerPage($request);

        $validTabs = [
            'overview',
            'register',
            'periodic',
            'products',
            'categories',
            'customers',
            'locations',
            'payments',
            'returns-discounts',
            'profitability',
        ];
        if (! in_array($tab, $validTabs, true)) {
            $tab = 'overview';
        }

        $payload = match ($tab) {
            'register' => ['register' => $this->salesReportService->register($businessId, $filters, $perPage, $canViewCost)],
            'periodic' => ['periodic' => $this->salesReportService->periodic($businessId, $filters, $canViewCost)],
            'products' => ['products' => $this->salesReportService->products($businessId, $filters, $perPage, $canViewCost)],
            'categories' => ['categories' => $this->salesReportService->categories($businessId, $filters, $canViewCost)],
            'customers' => ['customers' => $this->salesReportService->customers($businessId, $filters, $perPage, $canViewCost)],
            'locations' => ['locations' => $this->salesReportService->locations($businessId, $filters, $canViewCost)],
            'payments' => ['payments' => $this->salesReportService->payments($businessId, $filters, $perPage)],
            'returns-discounts' => ['returnsDiscounts' => $this->salesReportService->returnsDiscounts($businessId, $filters, $perPage)],
            'profitability' => ['profitability' => $this->salesReportService->profitability($businessId, $filters, $perPage, $canViewCost)],
            default => ['overview' => $this->salesReportService->overview($businessId, $filters, $canViewCost)],
        };

        return Inertia::render('Grocery::Reports/Sales/Index', array_merge([
            'activeTab' => $tab,
            'filters' => $filters,
            'filterOptions' => $this->salesReportService->filterOptions($businessId),
            'canViewCost' => $canViewCost,
            'lastRefreshedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], $payload));
    }

    public function invoiceDetails(Request $request, int $invoiceId): JsonResponse
    {
        $user = $request->user();
        $details = $this->salesReportService->invoiceDetails(
            $this->resolveBusinessId($request),
            $invoiceId,
            $this->canViewCost($user),
        );

        if (! $details) {
            return response()->json(['message' => 'Invoice not found.'], 404);
        }

        return response()->json($details);
    }

    public function preview(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewCost = $this->canViewCost($user);
        $filters = $this->salesReportService->normalizeFilters($request->all());
        $overview = $this->salesReportService->overview($businessId, $filters, $canViewCost);

        return response()->view('grocery::receipts.sales-report', [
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
        $filters = $this->salesReportService->normalizeFilters($request->all());
        $format = (string) $request->input('format', 'csv');

        if ($format === 'pdf') {
            $overview = $this->salesReportService->overview($businessId, $filters, $canViewCost);

            return response()->view('grocery::receipts.sales-report', [
                'businessName' => $user->business?->name ?? 'Sumit Mart',
                'filters' => $filters,
                'overview' => $overview,
                'canViewCost' => $canViewCost,
                'generatedBy' => $user->name,
                'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
            ]);
        }

        $rows = $this->salesReportService->register($businessId, $filters, 500, $canViewCost)->items();
        $filename = 'sales-report-' . $filters['from_date'] . '-to-' . $filters['to_date'] . '.csv';

        return response()->streamDownload(function () use ($rows, $canViewCost) {
            $out = fopen('php://output', 'w');
            $headers = ['Invoice', 'Posted At', 'Customer', 'Shop', 'Cashier', 'Type', 'Gross Sales', 'Discount', 'Net Revenue', 'Confirmed Settlement', 'Outstanding Balance'];
            if ($canViewCost) {
                $headers[] = 'Historical COGS';
                $headers[] = 'Gross Profit';
            }
            fputcsv($out, $headers);

            foreach ($rows as $row) {
                $line = [
                    $this->safeCsvCell($row['invoice_number']),
                    $this->safeCsvCell($row['posted_at']),
                    $this->safeCsvCell($row['customer_name']),
                    $this->safeCsvCell($row['shop_name']),
                    $this->safeCsvCell($row['cashier_name']),
                    $this->safeCsvCell($row['sale_type']),
                    number_format((float) $row['gross_sales'], 2, '.', ''),
                    number_format((float) $row['discount'], 2, '.', ''),
                    number_format((float) $row['net_revenue'], 2, '.', ''),
                    number_format((float) $row['confirmed_settlement'], 2, '.', ''),
                    number_format((float) $row['outstanding_balance'], 2, '.', ''),
                ];
                if ($canViewCost) {
                    $line[] = number_format((float) ($row['historical_cogs'] ?? 0), 2, '.', '');
                    $line[] = number_format((float) ($row['gross_profit'] ?? 0), 2, '.', '');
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
        if (method_exists($user, 'can') && ($user->can('grocery.reports.cost') || $user->can('grocery.reports.profit'))) {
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
