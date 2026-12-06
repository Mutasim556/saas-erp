<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response as InertiaResponse;
use Modules\Business\Models\Shop;
use Modules\Grocery\Services\ExecutiveDashboardService;

class ExecutiveDashboardController extends Controller
{
    public function __construct(
        private readonly ExecutiveDashboardService $dashboardService,
    ) {}

    public function workspace(Request $request, string $tab = 'overview'): InertiaResponse
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $filters = $request->only(['date_from', 'date_to', 'shop_id']);
        $overview = $this->dashboardService->overview($businessId, $filters);
        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);

        return Inertia::render('Grocery::Dashboard/Index', [
            'activeTab' => $tab,
            'filters' => $filters,
            'overview' => $overview,
            'shops' => $shops,
        ]);
    }

    public function pdf(Request $request)
    {
        $businessId = (int) ($request->session()->get('active_business_id') ?? $request->user()->active_business_id ?? 0);
        abort_unless($businessId > 0, 403);

        $overview = $this->dashboardService->overview($businessId, $request->only(['date_from', 'date_to', 'shop_id']));

        return response()->view('grocery::receipts.executive-dashboard-summary', [
            'overview' => $overview,
            'generatedAt' => now()->timezone('Asia/Dhaka')->format('d M Y, h:i A'),
            'generatedBy' => $request->user()->name,
        ]);
    }
}
