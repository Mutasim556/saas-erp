<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\ExpenseReportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExpenseReportController extends Controller
{
    public function __construct(
        protected ExpenseReportService $reportService
    ) {
    }

    public function index(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $filters = $this->reportService->normalizeFilters($request->all());
        $tab = $filters['tab'];

        $data = match ($tab) {
            'register' => $this->reportService->register($businessId, $filters),
            'categories' => $this->reportService->categories($businessId, $filters),
            'trends' => $this->reportService->trends($businessId, $filters),
            'shops' => $this->reportService->shops($businessId, $filters),
            'payments' => $this->reportService->payments($businessId, $filters),
            'outstanding' => $this->reportService->outstanding($businessId, $filters),
            'approvals' => $this->reportService->approvals($businessId, $filters),
            'efficiency' => $this->reportService->efficiency($businessId, $filters),
            'reconciliation' => $this->reportService->reconciliation($businessId, $filters),
            default => $this->reportService->overview($businessId, $filters),
        };

        return Inertia::render('Grocery::Reports/Expenses/Index', [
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

        return response()->view('grocery::receipts.expense-report', [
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

        $filename = 'expense-report-' . now()->format('Y-m-d-His') . '.csv';

        return response()->streamDownload(function () use ($register) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, [
                'Expense Ref',
                'Title',
                'Date',
                'Due Date',
                'Payee',
                'Shop',
                'Status',
                'Payment Status',
                'Total Amount',
                'Paid Amount',
                'Outstanding Amount',
            ]);

            foreach ($register['rows'] as $row) {
                fputcsv($handle, [
                    $row['expense_ref'],
                    $row['title'],
                    $row['expense_date'],
                    $row['due_date'] ?? '',
                    $row['payee_name'] ?? '',
                    $row['shop_name'] ?? 'Head Office',
                    $row['status'],
                    $row['payment_status'],
                    number_format((float) $row['total_amount'], 2, '.', ''),
                    number_format((float) $row['paid_amount'], 2, '.', ''),
                    number_format((float) $row['outstanding_amount'], 2, '.', ''),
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
