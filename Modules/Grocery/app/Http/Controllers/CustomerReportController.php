<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Services\CustomerReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerReportController extends Controller
{
    public function __construct(
        private readonly CustomerReportService $customerReportService,
    ) {
    }

    public function index(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewProfit = $this->canViewProfit($user);
        $filters = $this->customerReportService->normalizeFilters($request->all());
        $perPage = $this->resolvePerPage($request);

        $validTabs = [
            'overview',
            'performance',
            'purchase-history',
            'groups',
            'credit',
            'receivables-aging',
            'collections',
            'advances',
            'retention',
            'reconciliation',
        ];
        if (! in_array($tab, $validTabs, true)) {
            $tab = 'overview';
        }

        $payload = match ($tab) {
            'performance' => ['performance' => $this->customerReportService->performance($businessId, $filters, $perPage, $canViewProfit)],
            'purchase-history' => ['purchaseHistory' => $this->customerReportService->purchaseHistory($businessId, $filters, $perPage)],
            'groups' => ['groups' => $this->customerReportService->groups($businessId, $filters)],
            'credit' => ['credit' => $this->customerReportService->credit($businessId, $filters)],
            'receivables-aging' => ['receivablesAging' => $this->customerReportService->receivablesAging($businessId, $filters)],
            'collections' => ['collections' => $this->customerReportService->collections($businessId, $filters, $perPage)],
            'advances' => ['advances' => $this->customerReportService->advances($businessId, $filters)],
            'retention' => ['retention' => $this->customerReportService->retention($businessId, $filters)],
            'reconciliation' => ['reconciliation' => $this->customerReportService->reconciliation($businessId, $filters)],
            default => ['overview' => $this->customerReportService->overview($businessId, $filters, $canViewProfit)],
        };

        return Inertia::render('Grocery::Reports/Customers/Index', array_merge([
            'activeTab' => $tab,
            'filters' => $filters,
            'filterOptions' => $this->customerReportService->filterOptions($businessId),
            'selectedCustomer' => ! empty($filters['customer_id'])
                ? \Illuminate\Support\Facades\DB::table('grocery_customers')
                    ->where('business_id', $businessId)
                    ->where('id', $filters['customer_id'])
                    ->first()
                : null,
            'canViewProfit' => $canViewProfit,
            'lastRefreshedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ], $payload));
    }

    public function preview(Request $request): Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewProfit = $this->canViewProfit($user);
        $filters = $this->customerReportService->normalizeFilters($request->all());
        $overview = $this->customerReportService->overview($businessId, $filters, $canViewProfit);

        return response()->view('grocery::receipts.customer-report', [
            'businessName' => $user->business?->name ?? 'Sumit Mart',
            'filters' => $filters,
            'overview' => $overview,
            'generatedBy' => $user->name,
            'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
        ]);
    }

    public function export(Request $request): StreamedResponse|Response
    {
        $user = $request->user();
        $businessId = $this->resolveBusinessId($request);
        $canViewProfit = $this->canViewProfit($user);
        $filters = $this->customerReportService->normalizeFilters($request->all());
        $format = (string) $request->input('format', 'csv');

        if ($format === 'pdf') {
            $overview = $this->customerReportService->overview($businessId, $filters, $canViewProfit);

            return response()->view('grocery::receipts.customer-report', [
                'businessName' => $user->business?->name ?? 'Sumit Mart',
                'filters' => $filters,
                'overview' => $overview,
                'generatedBy' => $user->name,
                'generatedAt' => now('Asia/Dhaka')->format('d M Y, h:i A'),
            ]);
        }

        $rows = $this->customerReportService->performance($businessId, $filters, 500, $canViewProfit)->items();
        $filename = 'customer-report-' . $filters['from_date'] . '-to-' . $filters['to_date'] . '.csv';

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Code', 'Customer', 'Phone', 'Group', 'Type', 'Invoices', 'Net Revenue', 'Settled', 'Receivables', 'Advances']);

            foreach ($rows as $row) {
                fputcsv($out, [
                    $this->safeCsvCell($row['customer_code']),
                    $this->safeCsvCell($row['name']),
                    $this->safeCsvCell($row['phone']),
                    $this->safeCsvCell($row['group_name']),
                    $this->safeCsvCell($row['customer_type']),
                    (string) $row['invoice_count'],
                    number_format((float) $row['net_revenue'], 2, '.', ''),
                    number_format((float) $row['settled_amount'], 2, '.', ''),
                    number_format((float) $row['outstanding_receivables'], 2, '.', ''),
                    number_format((float) $row['advance_balance'], 2, '.', ''),
                ]);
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

    private function canViewProfit($user): bool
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
