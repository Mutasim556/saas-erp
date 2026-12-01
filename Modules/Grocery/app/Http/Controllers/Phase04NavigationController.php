<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\GoodsReceipt;
use Modules\Grocery\Models\GoodsReceiptItem;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseOrder;
use Modules\Grocery\Models\PurchaseOrderItem;
use Modules\Grocery\Models\PurchaseReturn;
use Modules\Grocery\Models\PurchaseReturnItem;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierPayment;
use Modules\Grocery\Models\SupplierPaymentTender;
use Modules\Grocery\Services\GoodsReceiptService;
use Modules\Grocery\Services\PurchaseOrderService;
use Modules\Grocery\Services\PurchaseReturnService;
use Modules\Grocery\Services\SupplierLedgerQueryService;
use Modules\Grocery\Services\SupplierPaymentService;

class Phase04NavigationController extends Controller
{
    public function __construct(
        protected SupplierLedgerQueryService $ledgerService,
        protected PurchaseOrderService $poService,
        protected GoodsReceiptService $grnService,
        protected PurchaseReturnService $returnService,
        protected SupplierPaymentService $paymentService,
    ) {}

    public function purchaseOrders(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', '');

        $baseQuery = PurchaseOrder::query()->where('business_id', $businessId);
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'draft' => (clone $baseQuery)->where('document_status', 'draft')->count(),
            'approved' => (clone $baseQuery)->whereIn('document_status', ['approved', 'issued'])->count(),
            'partially_received' => (clone $baseQuery)->where('receiving_status', 'partially_received')->count(),
            'open_value' => (string) (clone $baseQuery)->whereNotIn('document_status', ['cancelled', 'closed'])->sum('estimated_merchandise_total'),
        ];

        $orders = (clone $baseQuery)
            ->with(['supplier:id,name,supplier_code', 'receivingWarehouse:id,name'])
            ->when($search !== '', fn ($q) => $q->where('order_number', 'like', "%{$search}%"))
            ->when($status !== '', fn ($q) => $q->where('document_status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Grocery::Purchases/Orders/Index', [
            'orders' => $orders,
            'summary' => $summary,
            'filters' => ['search' => $search, 'status' => $status],
            'suppliers' => Supplier::where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'supplier_code']),
            'warehouses' => Warehouse::where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'variants' => ProductVariant::where('business_id', $businessId)->with('product:id,name')->limit(50)->get(['id', 'product_id', 'sku', 'name', 'base_unit_id']),
        ]);
    }

    public function storePurchaseOrder(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $data = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'receiving_warehouse_id' => ['required', 'integer'],
            'variant_id' => ['required', 'integer'],
            'quantity' => ['required', 'numeric', 'gt:0'],
            'unit_price' => ['required', 'numeric', 'gte:0'],
        ]);

        $variant = ProductVariant::where('business_id', $businessId)->findOrFail($data['variant_id']);
        $total = bcmul((string) $data['quantity'], (string) $data['unit_price'], 6);

        $po = PurchaseOrder::create([
            'business_id' => $businessId,
            'supplier_id' => $data['supplier_id'],
            'receiving_warehouse_id' => $data['receiving_warehouse_id'],
            'order_number' => $this->poService->generateOrderNumber($businessId),
            'order_date' => now()->toDateString(),
            'estimated_merchandise_total' => $total,
            'created_by' => (int) $request->user()->id,
        ]);

        PurchaseOrderItem::create([
            'business_id' => $businessId,
            'purchase_order_id' => $po->id,
            'variant_id' => $variant->id,
            'unit_id' => $variant->base_unit_id,
            'ordered_quantity' => $data['quantity'],
            'base_quantity' => $data['quantity'],
            'estimated_unit_price' => $data['unit_price'],
            'estimated_line_total' => $total,
        ]);

        return back()->with('success', "Purchase Order {$po->order_number} created.");
    }

    public function approvePurchaseOrder(Request $request, PurchaseOrder $order): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $order->business_id !== $businessId, 404);

        $this->poService->approve($order, (int) $request->user()->id);

        return back()->with('success', "Purchase Order {$order->order_number} approved.");
    }

    public function closePurchaseOrder(Request $request, PurchaseOrder $order): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $order->business_id !== $businessId, 404);

        $this->poService->closeOutstanding($order, (int) $request->user()->id, 'Closed via Purchase Orders dashboard');

        return back()->with('success', "Purchase Order {$order->order_number} closed.");
    }

    public function goodsReceiving(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', '');

        $baseQuery = GoodsReceipt::query()->where('business_id', $businessId);
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'draft' => (clone $baseQuery)->where('status', 'draft')->count(),
            'posted' => (clone $baseQuery)->where('status', 'posted')->count(),
        ];

        $receipts = (clone $baseQuery)
            ->with(['purchaseOrder:id,order_number'])
            ->when($search !== '', fn ($q) => $q->where('receipt_number', 'like', "%{$search}%"))
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Grocery::Purchases/Receiving/Index', [
            'receipts' => $receipts,
            'summary' => $summary,
            'filters' => ['search' => $search, 'status' => $status],
            'purchaseOrders' => PurchaseOrder::where('business_id', $businessId)->with('items.variant.product:id,name')->latest('id')->limit(30)->get(['id', 'order_number', 'supplier_id', 'receiving_warehouse_id']),
            'suppliers' => Supplier::where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'supplier_code']),
            'warehouses' => Warehouse::where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function storeGoodsReceipt(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $data = $request->validate([
            'purchase_order_id' => ['required', 'integer'],
            'delivered_quantity' => ['required', 'numeric', 'gt:0'],
            'accepted_quantity' => ['required', 'numeric', 'gte:0'],
            'rejected_quantity' => ['required', 'numeric', 'gte:0'],
            'delivery_challan_number' => ['nullable', 'string', 'max:120'],
        ]);

        $po = PurchaseOrder::where('business_id', $businessId)->with('items')->findOrFail($data['purchase_order_id']);
        $poItem = $po->items->first();
        if (! $poItem) {
            return back()->withErrors(['purchase_order_id' => 'Selected Purchase Order has no items.']);
        }

        $grn = GoodsReceipt::create([
            'business_id' => $businessId,
            'supplier_id' => $po->supplier_id,
            'purchase_order_id' => $po->id,
            'receiving_warehouse_id' => $po->receiving_warehouse_id,
            'receipt_number' => $this->grnService->generateReceiptNumber($businessId),
            'receipt_date' => now()->toDateString(),
            'delivery_challan_number' => $data['delivery_challan_number'] ?? null,
            'created_by' => (int) $request->user()->id,
        ]);

        GoodsReceiptItem::create([
            'business_id' => $businessId,
            'goods_receipt_id' => $grn->id,
            'purchase_order_item_id' => $poItem->id,
            'variant_id' => $poItem->variant_id,
            'unit_id' => $poItem->unit_id,
            'delivered_quantity' => $data['delivered_quantity'],
            'accepted_quantity' => $data['accepted_quantity'],
            'rejected_quantity' => $data['rejected_quantity'],
            'accepted_base_quantity' => $data['accepted_quantity'],
            'unit_cost' => $poItem->estimated_unit_price,
        ]);

        return back()->with('success', "Goods Receipt {$grn->receipt_number} saved as draft.");
    }

    public function postGoodsReceipt(Request $request, GoodsReceipt $receipt): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $receipt->business_id !== $businessId, 404);

        $this->grnService->post($receipt, (int) $request->user()->id);

        return back()->with('success', "Goods Receipt {$receipt->receipt_number} posted.");
    }

    public function purchaseReturns(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', '');

        $baseQuery = PurchaseReturn::query()->where('business_id', $businessId);
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'dispatched' => (clone $baseQuery)->where('dispatch_status', 'dispatched')->count(),
            'settled' => (clone $baseQuery)->where('settlement_status', 'settled')->count(),
            'expected_credit' => (string) (clone $baseQuery)->sum('expected_credit_amount'),
        ];

        $returns = (clone $baseQuery)
            ->with(['supplier:id,name,supplier_code', 'purchaseInvoice:id,invoice_number'])
            ->when($search !== '', fn ($q) => $q->where('return_number', 'like', "%{$search}%"))
            ->when($status !== '', fn ($q) => $q->where('dispatch_status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Grocery::Purchases/Returns/Index', [
            'returns' => $returns,
            'summary' => $summary,
            'filters' => ['search' => $search, 'status' => $status],
            'postedInvoices' => PurchaseInvoice::where('business_id', $businessId)->where('document_status', 'posted')->with('items.variant.product:id,name')->latest('id')->limit(30)->get(['id', 'invoice_number', 'supplier_id', 'receiving_warehouse_id']),
        ]);
    }

    public function storePurchaseReturn(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $data = $request->validate([
            'purchase_invoice_id' => ['required', 'integer'],
            'return_reason' => ['required', 'string', 'max:64'],
            'quantity' => ['required', 'numeric', 'gt:0'],
        ]);

        $invoice = PurchaseInvoice::where('business_id', $businessId)->where('document_status', 'posted')->with('items')->findOrFail($data['purchase_invoice_id']);
        $invItem = $invoice->items->first();
        if (! $invItem) {
            return back()->withErrors(['purchase_invoice_id' => 'Selected invoice has no items.']);
        }

        $ret = PurchaseReturn::create([
            'business_id' => $businessId,
            'supplier_id' => $invoice->supplier_id,
            'purchase_invoice_id' => $invoice->id,
            'return_warehouse_id' => $invoice->receiving_warehouse_id,
            'return_number' => $this->returnService->generateReturnNumber($businessId),
            'return_date' => now()->toDateString(),
            'return_reason' => $data['return_reason'],
            'created_by' => (int) $request->user()->id,
        ]);

        $rate = (string) ($invItem->unit_purchase_price ?? '0');
        PurchaseReturnItem::create([
            'business_id' => $businessId,
            'purchase_return_id' => $ret->id,
            'purchase_invoice_item_id' => $invItem->id,
            'variant_id' => $invItem->variant_id,
            'unit_id' => $invItem->base_unit_id,
            'quantity' => $data['quantity'],
            'base_quantity' => $data['quantity'],
            'unit_credit_rate' => $rate,
            'expected_credit_amount' => bcmul((string) $data['quantity'], $rate, 6),
        ]);

        return back()->with('success', "Purchase Return {$ret->return_number} saved as draft.");
    }

    public function dispatchPurchaseReturn(Request $request, PurchaseReturn $purchaseReturn): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $purchaseReturn->business_id !== $businessId, 404);

        $this->returnService->dispatch($purchaseReturn, (int) $request->user()->id);

        return back()->with('success', "Purchase Return {$purchaseReturn->return_number} dispatched.");
    }

    public function supplierPayments(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $search = trim((string) $request->input('search', ''));
        $status = (string) $request->input('status', '');

        $baseQuery = SupplierPayment::query()->where('business_id', $businessId);
        $summary = [
            'total' => (clone $baseQuery)->count(),
            'posted_amount' => (string) (clone $baseQuery)->where('status', 'posted')->sum('total_payment_amount'),
            'draft' => (clone $baseQuery)->where('status', 'draft')->count(),
            'unapplied_advance' => (string) (clone $baseQuery)->where('status', 'posted')->sum('unapplied_advance_amount'),
        ];

        $payments = (clone $baseQuery)
            ->with(['supplier:id,name,supplier_code'])
            ->when($search !== '', fn ($q) => $q->where('payment_number', 'like', "%{$search}%"))
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Grocery::Suppliers/Payments/Index', [
            'payments' => $payments,
            'summary' => $summary,
            'filters' => ['search' => $search, 'status' => $status],
            'suppliers' => Supplier::where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'supplier_code']),
            'paymentMethods' => PaymentMethod::where('business_id', $businessId)->where('status', 'active')->get(['id', 'name']),
            'financialAccounts' => FinancialAccount::where('business_id', $businessId)->where('is_initialized', true)->get(['id', 'name', 'current_balance']),
        ]);
    }

    public function storeSupplierPayment(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        $data = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'payment_method_id' => ['required', 'integer'],
            'financial_account_id' => ['required', 'integer'],
            'amount' => ['required', 'numeric', 'gt:0'],
            'payment_purpose' => ['required', 'string'],
        ]);

        $payment = SupplierPayment::create([
            'business_id' => $businessId,
            'supplier_id' => $data['supplier_id'],
            'payment_number' => $this->paymentService->generatePaymentNumber($businessId),
            'payment_date' => now()->toDateString(),
            'payment_purpose' => $data['payment_purpose'],
            'total_payment_amount' => $data['amount'],
            'status' => 'draft',
            'created_by' => (int) $request->user()->id,
        ]);

        SupplierPaymentTender::create([
            'business_id' => $businessId,
            'supplier_payment_id' => $payment->id,
            'payment_method_id' => $data['payment_method_id'],
            'financial_account_id' => $data['financial_account_id'],
            'amount' => $data['amount'],
        ]);

        return back()->with('success', "Supplier Payment {$payment->payment_number} saved as draft.");
    }

    public function postSupplierPayment(Request $request, SupplierPayment $payment): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $payment->business_id !== $businessId, 404);

        $this->paymentService->postPayment($payment, (int) $request->user()->id);

        return back()->with('success', "Supplier Payment {$payment->payment_number} posted.");
    }

    public function reverseSupplierPayment(Request $request, SupplierPayment $payment): RedirectResponse
    {
        Gate::authorize('create', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');
        abort_if((int) $payment->business_id !== $businessId, 404);

        $this->paymentService->reversePayment($payment, (int) $request->user()->id, 'Reversed via Supplier Payments dashboard');

        return back()->with('success', "Supplier Payment {$payment->payment_number} reversed.");
    }

    public function supplierLedger(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);
        $businessId = (int) $request->session()->get('current_business_id');

        $suppliers = Supplier::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name', 'supplier_code']);

        $selectedSupplierId = $request->integer('supplier_id') ?: ($suppliers->first()?->id ?? null);
        $filters = $request->only(['from_date', 'to_date', 'transaction_type', 'search', 'page']);
        $statement = $selectedSupplierId
            ? $this->ledgerService->getStatement($businessId, $selectedSupplierId, $filters)
            : null;

        return Inertia::render('Grocery::Suppliers/Ledger/Index', [
            'suppliers' => $suppliers,
            'selectedSupplierId' => $selectedSupplierId,
            'statement' => $statement,
            'filters' => $filters,
            'businessSummary' => $this->ledgerService->getBusinessSummary($businessId),
        ]);
    }
}
