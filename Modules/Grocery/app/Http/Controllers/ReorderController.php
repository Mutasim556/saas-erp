<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ReorderPolicy;
use Modules\Grocery\Models\ReorderRecommendation;
use Modules\Grocery\Models\ReorderSetting;
use Modules\Grocery\Models\ReplenishmentPlan;
use Modules\Grocery\Services\ReorderService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReorderController extends Controller
{
    public function __construct(
        protected ReorderService $reorderService
    ) {}

    protected function businessId(Request $request): int
    {
        return (int) ($request->session()->get('active_business_id')
            ?? $request->user()?->businesses()->value('businesses.id')
            ?? 1);
    }

    public function index(Request $request): Response
    {
        $businessId = $this->businessId($request);

        $perPage = in_array((int) $request->input('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->input('per_page', 10)
            : 10;

        $query = ReorderRecommendation::where('business_id', $businessId)
            ->with(['product:id,name,name_bn,code', 'variant:id,name,sku', 'warehouse:id,name', 'policy:id,strategy,reorder_point,target_stock,safety_stock']);

        if ($priority = $request->input('priority')) {
            if ($priority !== 'all') {
                $query->where('priority', $priority);
            }
        }

        if ($warehouseId = $request->input('warehouse_id')) {
            $query->where('warehouse_id', $warehouseId);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->whereHas('product', fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
        }

        $recommendations = $query->orderByDesc('id')->paginate($perPage)->withQueryString();

        $allRecs = ReorderRecommendation::where('business_id', $businessId);

        $kpis = [
            'critical_stock' => (clone $allRecs)->where('priority', 'critical')->count(),
            'reorder_recommended' => (clone $allRecs)->whereIn('priority', ['reorder', 'urgent', 'low'])->count(),
            'incoming_coverage' => (clone $allRecs)->where('priority', 'incoming_covered')->count(),
            'transfer_opportunities' => (clone $allRecs)->where('suggested_transfer_qty', '>', 0)->count(),
            'pending_plans' => ReplenishmentPlan::where('business_id', $businessId)->whereIn('status', ['draft', 'pending_approval', 'approved'])->count(),
            'estimated_budget' => round((float) (clone $allRecs)->sum('estimated_cost'), 2),
        ];

        return Inertia::render('Grocery::Reorder/Index', [
            'recommendations' => $recommendations,
            'kpis' => $kpis,
            'policies' => ReorderPolicy::where('business_id', $businessId)->with(['product:id,name,code', 'warehouse:id,name'])->orderByDesc('id')->get(),
            'plans' => ReplenishmentPlan::where('business_id', $businessId)->with(['warehouse:id,name', 'creator:id,name'])->orderByDesc('id')->limit(25)->get(),
            'settings' => ReorderSetting::firstOrCreate(['business_id' => $businessId]),
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'products' => Product::where('business_id', $businessId)->with('variants:id,product_id,name,sku')->select('id', 'name', 'code')->orderBy('name')->get(),
            'filters' => [
                'priority' => $request->input('priority', 'all'),
                'warehouse_id' => $request->input('warehouse_id', ''),
                'search' => $search,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function evaluate(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $count = $this->reorderService->evaluatePolicies($businessId);

        return response()->json(['evaluated' => $count, 'message' => "Evaluated {$count} reorder policies."]);
    }

    public function create(Request $request): Response
    {
        $businessId = $this->businessId($request);

        return Inertia::render('Grocery::Reorder/Create', [
            'warehouses' => Warehouse::where('business_id', $businessId)->select('id', 'name')->orderBy('name')->get(),
            'products' => Product::where('business_id', $businessId)->with('variants:id,product_id,name,sku')->select('id', 'name', 'name_bn', 'code')->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'warehouse_id' => 'required|integer|exists:warehouses,id',
            'title' => 'nullable|string|max:180',
            'plan_date' => 'required|date',
            'notes' => 'nullable|string|max:2000',
            'submit_for_approval' => 'boolean',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:grocery_products,id',
            'items.*.variant_id' => 'nullable|integer',
            'items.*.source_warehouse_id' => 'nullable|integer',
            'items.*.transfer_qty' => 'nullable|numeric|min:0',
            'items.*.purchase_qty' => 'nullable|numeric|min:0',
            'items.*.estimated_unit_cost' => 'nullable|numeric|min:0',
        ]);

        $plan = $this->reorderService->createPlan($businessId, (int) $request->user()->id, $validated);

        return redirect()->route('grocery.reorder-management.index')
            ->with('success', "Replenishment plan {$plan->plan_ref} created.");
    }

    public function storePolicy(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'warehouse_id' => 'required|integer|exists:warehouses,id',
            'product_id' => 'required|integer|exists:grocery_products,id',
            'variant_id' => 'nullable|integer',
            'strategy' => 'required|in:fixed_threshold,min_max,demand_based,days_of_cover,manual',
            'reorder_point' => 'required|numeric|min:0',
            'target_stock' => 'required|numeric|min:0',
            'safety_stock' => 'nullable|numeric|min:0',
            'lead_time_days' => 'nullable|integer|min:0',
        ]);

        $policy = ReorderPolicy::create([
            ...$validated,
            'business_id' => $businessId,
            'created_by' => $request->user()?->id,
        ]);

        return response()->json(['policy' => $policy, 'message' => 'Reorder policy saved.']);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        $businessId = $this->businessId($request);
        $validated = $request->validate([
            'default_strategy' => 'required|string|max:40',
            'default_lookback_days' => 'required|integer|min:1|max:365',
            'default_lead_time_days' => 'required|integer|min:0|max:180',
            'transfer_before_purchase' => 'boolean',
            'require_approval' => 'boolean',
        ]);

        $settings = ReorderSetting::updateOrCreate(['business_id' => $businessId], $validated);

        return response()->json(['settings' => $settings, 'message' => 'Reorder settings saved.']);
    }

    public function reports(Request $request): Response|StreamedResponse
    {
        $businessId = $this->businessId($request);
        $recommendations = ReorderRecommendation::where('business_id', $businessId)
            ->with(['product:id,name,code', 'warehouse:id,name'])
            ->orderByDesc('id')
            ->limit(50)
            ->get();

        $kpis = [
            'recommendations_generated' => ReorderRecommendation::where('business_id', $businessId)->count(),
            'critical_risks' => ReorderRecommendation::where('business_id', $businessId)->where('priority', 'critical')->count(),
            'plans_approved' => ReplenishmentPlan::where('business_id', $businessId)->where('status', 'approved')->count(),
            'transfer_allocations' => round((float) ReorderRecommendation::where('business_id', $businessId)->sum('suggested_transfer_qty'), 2),
            'estimated_budget' => round((float) ReorderRecommendation::where('business_id', $businessId)->sum('estimated_cost'), 2),
            'completed_plans' => ReplenishmentPlan::where('business_id', $businessId)->where('status', 'completed')->count(),
        ];

        if ($request->input('export') === 'csv') {
            return response()->streamDownload(function () use ($recommendations) {
                $out = fopen('php://output', 'w');
                fputcsv($out, ['Product', 'Code', 'Warehouse', 'Available', 'Transfer Qty', 'Purchase Qty', 'Priority']);
                foreach ($recommendations as $r) {
                    fputcsv($out, [$r->product?->name, $r->product?->code, $r->warehouse?->name, $r->available_stock, $r->suggested_transfer_qty, $r->suggested_purchase_qty, $r->priority]);
                }
                fclose($out);
            }, 'reorder-reports-' . now('Asia/Dhaka')->format('Ymd') . '.csv');
        }

        return Inertia::render('Grocery::Reorder/Reports', [
            'kpis' => $kpis,
            'recommendations' => $recommendations,
        ]);
    }
}
