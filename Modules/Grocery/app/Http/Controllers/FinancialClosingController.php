<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Grocery\Models\FinancialPeriod;
use Modules\Grocery\Services\FinancialClosingService;

class FinancialClosingController extends Controller
{
    public function __construct(
        private readonly FinancialClosingService $closingService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $perPage = min(100, max(10, (int) $request->input('per_page', 10)));
        $dashboard = $this->closingService->dashboard($businessId);
        $periods = $this->closingService->periods($businessId, $perPage);

        return Inertia::render('Grocery::FinancialClosing/Index', [
            'activeTab' => $tab,
            'dashboard' => $dashboard,
            'periods' => $periods,
            'filters' => ['per_page' => $perPage],
        ]);
    }

    public function storePeriod(Request $request): RedirectResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'financial_year' => ['nullable', 'string', 'max:40'],
            'period_type' => ['required', 'in:daily,monthly,annual'],
            'start_date' => ['required', 'date'],
            'end_date' => ['required', 'date', 'after_or_equal:start_date'],
        ]);

        $this->closingService->createPeriod($businessId, (int) $request->user()->id, $validated);

        return back()->with('success', 'Financial period created.');
    }

    public function close(Request $request, int $id): RedirectResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $this->closingService->closePeriod($businessId, $id, (int) $request->user()->id);

        return back()->with('success', 'Financial period closed and snapshot preserved.');
    }

    public function reopen(Request $request, int $id): RedirectResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:500'],
        ]);

        $this->closingService->reopenPeriod($businessId, $id, $validated['reason']);

        return back()->with('success', 'Financial period reopened for authorized correction.');
    }

    public function pdf(Request $request, int $id)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $period = FinancialPeriod::query()
            ->where('business_id', $businessId)
            ->whereKey($id)
            ->firstOrFail();

        return response()->view('grocery::receipts.financial-closing-statement', [
            'period' => $period,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
