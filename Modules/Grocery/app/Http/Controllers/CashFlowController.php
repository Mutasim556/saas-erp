<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Response;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Business\Models\Shop;
use Modules\Grocery\Services\CashFlowReportingService;

class CashFlowController extends Controller
{
    public function __construct(
        private readonly CashFlowReportingService $cashFlowService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id', 'per_page']);
        $perPage = min(100, max(10, (int) ($filters['per_page'] ?? 10)));

        $summary = $this->cashFlowService->summary($businessId, $filters);
        $inflows = $this->cashFlowService->movements($businessId, $filters, 'in', $perPage);
        $outflows = $this->cashFlowService->movements($businessId, $filters, 'out', $perPage);

        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);

        return Inertia::render('Grocery::CashFlow/Index', [
            'activeTab' => $tab,
            'filters' => array_merge($filters, ['per_page' => $perPage]),
            'summary' => $summary,
            'inflows' => $inflows,
            'outflows' => $outflows,
            'shops' => $shops,
        ]);
    }

    public function export(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $k = $this->cashFlowService->summary($businessId, $request->only(['date_from', 'date_to', 'shop_id']))['kpis'];

        $csv = "Cash Flow Line,Amount (BDT)\n";
        $csv .= "Opening Cash Balance,{$k['opening_cash']}\n";
        $csv .= "Total External Cash Inflows,{$k['total_inflows']}\n";
        $csv .= "Total External Cash Outflows,-{$k['total_outflows']}\n";
        $csv .= "Net External Cash Flow,{$k['net_cash_flow']}\n";
        $csv .= "Closing Cash Balance,{$k['closing_cash']}\n";

        return Response::make($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="cash-flow-statement.csv"',
        ]);
    }

    public function pdf(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $summary = $this->cashFlowService->summary($businessId, $request->only(['date_from', 'date_to', 'shop_id']));

        return response()->view('grocery::receipts.cash-flow-statement', [
            'summary' => $summary,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
