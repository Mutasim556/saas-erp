<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockAdjustment;
use Modules\Grocery\Models\StockAdjustmentReason;
use Modules\Grocery\Services\StockAdjustmentService;
use Mpdf\Mpdf;

class StockAdjustmentController extends Controller
{
    public function __construct(
        private readonly StockAdjustmentService $adjustmentService
    ) {}

    private function businessId(Request $request): int
    {
        return (int) ($request->attributes->get('active_business_id') ?? $request->user()->businesses()->value('businesses.id'));
    }

    public function index(Request $request)
    {
        $businessId = $this->businessId($request);

        $adjustments = StockAdjustment::query()
            ->with(['shop', 'warehouse', 'reason', 'requestedBy', 'approvedBy', 'postedBy'])
            ->withCount('items')
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 10))
            ->withQueryString();

        $kpis = [
            'total_adjustments' => StockAdjustment::where('business_id', $businessId)->count(),
            'positive_value' => (string) StockAdjustment::where('business_id', $businessId)->where('document_status', 'posted')->sum('total_positive_value'),
            'negative_value' => (string) StockAdjustment::where('business_id', $businessId)->where('document_status', 'posted')->sum('total_negative_value'),
            'pending_approvals' => StockAdjustment::where('business_id', $businessId)->where('approval_status', 'pending_approval')->count(),
            'posted_adjustments' => StockAdjustment::where('business_id', $businessId)->where('document_status', 'posted')->count(),
        ];

        return Inertia::render('Grocery::StockAdjustments/Index', [
            'adjustments' => $adjustments,
            'kpis' => $kpis,
        ]);
    }

    public function create(Request $request)
    {
        $businessId = $this->businessId($request);

        return Inertia::render('Grocery::StockAdjustments/Create', [
            'nextNumber' => $this->adjustmentService->generateNextNumber($businessId),
            'shops' => Shop::where('business_id', $businessId)->get(['id', 'name']),
            'warehouses' => Warehouse::where('business_id', $businessId)->get(['id', 'name', 'shop_id']),
            'reasons' => StockAdjustmentReason::where('business_id', $businessId)->where('is_active', true)->get(),
            'variants' => ProductVariant::with('product:id,name')->where('business_id', $businessId)->limit(200)->get(['id', 'product_id', 'sku', 'name']),
            'preselectedVariantId' => $request->query('variant_id') ? (string) $request->query('variant_id') : '',
            'preselectedWarehouseId' => $request->query('warehouse_id') ? (string) $request->query('warehouse_id') : '',
        ]);
    }

    public function store(Request $request)
    {
        $businessId = $this->businessId($request);

        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'adjustment_date' => ['required', 'date'],
            'adjustment_mode' => ['required', 'in:physical_count,delta,condition_reclass'],
            'reason_id' => ['nullable', 'integer'],
            'reason_text' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'transfer_discrepancy_id' => ['nullable', 'integer'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.entered_physical_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.adjustment_quantity' => ['nullable', 'numeric'],
            'items.*.unit_cost' => ['nullable', 'numeric', 'min:0'],
            'items.*.target_condition_type' => ['nullable', 'in:damaged,expired,quarantined'],
        ]);

        $adjustment = $this->adjustmentService->createDraft($businessId, $validated, $request->user()->id);

        return redirect()->route('grocery.stock-adjustments.index')->with('success', "Adjustment {$adjustment->adjustment_number} created.");
    }

    public function edit(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        return Inertia::render('Grocery::StockAdjustments/Edit', [
            'adjustment' => $stockAdjustment->load('items'),
            'shops' => Shop::where('business_id', $businessId)->get(['id', 'name']),
            'warehouses' => Warehouse::where('business_id', $businessId)->get(['id', 'name', 'shop_id']),
            'reasons' => StockAdjustmentReason::where('business_id', $businessId)->where('is_active', true)->get(),
            'variants' => ProductVariant::with('product:id,name')->where('business_id', $businessId)->limit(200)->get(['id', 'product_id', 'sku', 'name']),
        ]);
    }

    public function update(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        $validated = $request->validate([
            'warehouse_id' => ['required', 'integer'],
            'adjustment_date' => ['required', 'date'],
            'adjustment_mode' => ['required', 'in:physical_count,delta,condition_reclass'],
            'reason_id' => ['nullable', 'integer'],
            'reason_text' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.entered_physical_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.adjustment_quantity' => ['nullable', 'numeric'],
            'items.*.unit_cost' => ['nullable', 'numeric', 'min:0'],
        ]);

        $this->adjustmentService->updateDraft($stockAdjustment, $validated, $request->user()->id);

        return redirect()->route('grocery.stock-adjustments.index')->with('success', 'Adjustment updated.');
    }

    public function submit(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        return response()->json(['adjustment' => $this->adjustmentService->submit($stockAdjustment, $request->user()->id)]);
    }

    public function approve(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        return response()->json(['adjustment' => $this->adjustmentService->approve($stockAdjustment, $request->user()->id)]);
    }

    public function reject(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        $validated = $request->validate(['reason' => ['required', 'string', 'max:500']]);

        return response()->json(['adjustment' => $this->adjustmentService->reject($stockAdjustment, $request->user()->id, $validated['reason'])]);
    }

    public function post(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        return response()->json(['adjustment' => $this->adjustmentService->post($stockAdjustment, $request->user()->id, $request->input('idempotency_key'))]);
    }

    public function reverse(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        return response()->json(['reversal' => $this->adjustmentService->reverse($stockAdjustment, $request->user()->id)]);
    }

    public function pdf(Request $request, StockAdjustment $stockAdjustment)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockAdjustment->business_id === $businessId, 404);

        $stockAdjustment->load(['warehouse', 'shop', 'reason', 'requestedBy', 'approvedBy', 'postedBy', 'items.variant.product']);

        $html = view('grocery::receipts.stock-adjustment', ['adjustment' => $stockAdjustment])->render();
        $mpdf = new Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        if ($stockAdjustment->document_status !== 'posted') {
            $mpdf->SetWatermarkText('STOCK ADJUSTMENT DRAFT — NOT POSTED');
            $mpdf->showWatermarkText = true;
        }
        $mpdf->WriteHTML($html);

        return response($mpdf->Output("{$stockAdjustment->adjustment_number}.pdf", 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$stockAdjustment->adjustment_number}.pdf\"",
        ]);
    }
}
