<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\StockInTransitCustody;
use Modules\Grocery\Models\StockTransfer;
use Modules\Grocery\Models\StockTransferDiscrepancy;
use Modules\Grocery\Models\StockTransferDispatch;
use Modules\Grocery\Models\StockTransferReceipt;
use Modules\Grocery\Services\StockTransferDispatchService;
use Modules\Grocery\Services\StockTransferReceivingService;
use Modules\Grocery\Services\StockTransferReconciliationService;
use Mpdf\Mpdf;

class InTransitInventoryController extends Controller
{
    public function __construct(
        private readonly BusinessContextService $activeBusiness,
        private readonly StockTransferDispatchService $dispatchService,
        private readonly StockTransferReceivingService $receivingService,
        private readonly StockTransferReconciliationService $reconciliationService
    ) {}

    private function businessId(Request $request): int
    {
        return (int) ($request->attributes->get('active_business_id') ?? $request->user()->businesses()->value('businesses.id'));
    }

    public function index(Request $request)
    {
        $businessId = $this->businessId($request);

        $custodies = StockInTransitCustody::query()
            ->with(['transfer', 'dispatch', 'sourceWarehouse', 'destinationWarehouse', 'variant.product'])
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->paginate($request->integer('per_page', 10))
            ->withQueryString();

        $discrepancies = StockTransferDiscrepancy::query()
            ->with(['transfer', 'dispatch', 'variant.product'])
            ->where('business_id', $businessId)
            ->orderByDesc('id')
            ->limit(25)
            ->get();

        $kpis = [
            'active_shipments' => StockTransferDispatch::where('business_id', $businessId)->where('status', 'posted')->count(),
            'in_transit_value' => (string) StockInTransitCustody::where('business_id', $businessId)->whereIn('custody_status', ['in_transit', 'partially_received'])->sum('remaining_carrying_value'),
            'awaiting_receipt' => StockInTransitCustody::where('business_id', $businessId)->where('custody_status', 'in_transit')->count(),
            'partially_received' => StockInTransitCustody::where('business_id', $businessId)->where('custody_status', 'partially_received')->count(),
            'received_today' => StockTransferReceipt::where('business_id', $businessId)->whereDate('received_at', now()->toDateString())->count(),
            'unresolved_discrepancies' => StockTransferDiscrepancy::where('business_id', $businessId)->whereIn('investigation_status', ['awaiting_investigation', 'confirmed_in_transit'])->count(),
        ];

        return Inertia::render('Grocery::InTransit/Index', [
            'custodies' => $custodies,
            'discrepancies' => $discrepancies,
            'kpis' => $kpis,
        ]);
    }

    public function dispatchStore(Request $request, StockTransfer $stockTransfer)
    {
        $businessId = $this->businessId($request);
        abort_unless($stockTransfer->business_id === $businessId, 404);

        $validated = $request->validate([
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'valuation_method' => ['nullable', 'in:fifo,weighted_average'],
            'transport_method' => ['nullable', 'string', 'max:60'],
            'vehicle_reference' => ['nullable', 'string', 'max:100'],
            'driver_name' => ['nullable', 'string', 'max:120'],
            'driver_contact' => ['nullable', 'string', 'max:60'],
            'delivery_reference' => ['nullable', 'string', 'max:100'],
            'expected_arrival_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.stock_transfer_item_id' => ['required', 'integer'],
            'items.*.dispatched_quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.batch_id' => ['nullable', 'integer'],
            'items.*.expiry_date' => ['nullable', 'date'],
        ]);

        $dispatch = $this->dispatchService->postDispatch($stockTransfer, $validated, $request->user()->id);

        return response()->json(['dispatch' => $dispatch]);
    }

    public function receiveStore(Request $request, StockTransferDispatch $dispatch)
    {
        $businessId = $this->businessId($request);
        abort_unless($dispatch->business_id === $businessId, 404);

        $validated = $request->validate([
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'notes' => ['nullable', 'string'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.custody_id' => ['required', 'integer'],
            'items.*.saleable_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.damaged_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.expired_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.quarantined_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.missing_quantity' => ['nullable', 'numeric', 'min:0'],
            'items.*.notes' => ['nullable', 'string'],
        ]);

        $receipt = $this->receivingService->postReceipt($dispatch, $validated, $request->user()->id);

        return response()->json(['receipt' => $receipt]);
    }

    public function resolveDiscrepancy(Request $request, StockTransferDiscrepancy $discrepancy)
    {
        $businessId = $this->businessId($request);
        abort_unless($discrepancy->business_id === $businessId, 404);

        $validated = $request->validate([
            'investigation_status' => ['required', 'in:recovered_at_destination,confirmed_in_transit,recovered_at_source,damaged_confirmed,confirmed_loss_pending,resolved'],
            'resolution_notes' => ['nullable', 'string'],
        ]);

        $resolved = $this->reconciliationService->resolveDiscrepancy(
            $discrepancy,
            $validated['investigation_status'],
            $validated['resolution_notes'] ?? null,
            $request->user()->id
        );

        return response()->json(['discrepancy' => $resolved]);
    }

    public function returnToSource(Request $request, StockInTransitCustody $custody)
    {
        $businessId = $this->businessId($request);
        abort_unless($custody->business_id === $businessId, 404);

        $updated = $this->reconciliationService->returnTransitToSource(
            $custody,
            $request->user()->id,
            $request->input('notes')
        );

        return response()->json(['custody' => $updated]);
    }

    public function dispatchPdf(Request $request, StockTransferDispatch $dispatch)
    {
        $businessId = $this->businessId($request);
        abort_unless($dispatch->business_id === $businessId, 404);

        $dispatch->load(['transfer', 'sourceWarehouse', 'destinationWarehouse', 'dispatchedBy', 'items.variant.product']);

        $html = view('grocery::receipts.dispatch-challan', ['dispatch' => $dispatch])->render();
        $mpdf = new Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output("{$dispatch->dispatch_number}.pdf", 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$dispatch->dispatch_number}.pdf\"",
        ]);
    }

    public function receiptPdf(Request $request, StockTransferReceipt $receipt)
    {
        $businessId = $this->businessId($request);
        abort_unless($receipt->business_id === $businessId, 404);

        $receipt->load(['transfer', 'dispatch', 'destinationWarehouse', 'receivedBy', 'items.variant.product']);

        $html = view('grocery::receipts.transfer-receipt', ['receipt' => $receipt])->render();
        $mpdf = new Mpdf(['mode' => 'utf-8', 'format' => 'A4']);
        $mpdf->WriteHTML($html);

        return response($mpdf->Output("{$receipt->receipt_number}.pdf", 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "inline; filename=\"{$receipt->receipt_number}.pdf\"",
        ]);
    }
}
