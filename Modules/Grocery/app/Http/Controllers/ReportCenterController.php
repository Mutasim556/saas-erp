<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Grocery\Services\ReportCenterService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportCenterController extends Controller
{
    public function __construct(
        protected ReportCenterService $reportCenterService
    ) {
    }

    public function index(): Response
    {
        return Inertia::render('Grocery::Reports/Center/Index', [
            'reports' => $this->reportCenterService->catalog(),
        ]);
    }

    public function builderCreate(Request $request): Response
    {
        $businessId = $this->resolveBusinessId($request);
        $run = $request->boolean('run', false);
        $config = [
            'dataset' => (string) $request->input('dataset', 'sales_lines'),
            'period' => (string) $request->input('period', 'this_month'),
            'from_date' => $request->input('from_date'),
            'to_date' => $request->input('to_date'),
            'sort_by' => $request->input('sort_by', ''),
            'sort_dir' => $request->input('sort_dir', 'desc'),
            'page' => (int) $request->input('page', 1),
            'per_page' => (int) $request->input('per_page', 10),
            'filters' => $request->input('filters', []),
        ];

        $result = $run ? $this->reportCenterService->executeReport($businessId, $config) : null;

        return Inertia::render('Grocery::Reports/Builder/Create', [
            'datasets' => $this->reportCenterService->datasets(),
            'templates' => $this->reportCenterService->templates(),
            'config' => $config,
            'result' => $result,
            'hasRun' => $run,
        ]);
    }

    public function builderExport(Request $request): StreamedResponse
    {
        $businessId = $this->resolveBusinessId($request);
        $config = [
            'dataset' => (string) $request->input('dataset', 'sales_lines'),
            'period' => (string) $request->input('period', 'this_month'),
            'from_date' => $request->input('from_date'),
            'to_date' => $request->input('to_date'),
            'sort_by' => $request->input('sort_by', ''),
            'sort_dir' => $request->input('sort_dir', 'desc'),
            'page' => 1,
            'per_page' => 100,
            'filters' => $request->input('filters', []),
        ];

        $result = $this->reportCenterService->executeReport($businessId, $config);
        $rows = $result['rows'] ?? [];
        $filename = 'custom-report-' . now()->format('Y-m-d-His') . '.csv';

        return response()->streamDownload(function () use ($rows) {
            $handle = fopen('php://output', 'w');
            if (count($rows) > 0) {
                fputcsv($handle, array_keys($rows[0]));
                foreach ($rows as $row) {
                    fputcsv($handle, array_values($row));
                }
            }
            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

    public function saved(): Response
    {
        return Inertia::render('Grocery::Reports/Saved/Index', [
            'templates' => $this->reportCenterService->catalog(),
        ]);
    }

    public function exports(): Response
    {
        return Inertia::render('Grocery::Reports/Exports/Index', [
            'reports' => $this->reportCenterService->catalog(),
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
