<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\PurchaseExpenseCategory;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\PurchaseInvoiceExpense;
use Modules\Grocery\Models\PurchaseInvoiceItem;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Services\PurchaseConversionService;
use Modules\Grocery\Services\PurchaseInvoiceService;
use Modules\Grocery\Services\PurchaseLandedCostService;
use Modules\Grocery\Services\PurchasePostingReconciliationService;
use Modules\Grocery\Services\PurchasePostingService;
use Modules\Grocery\Services\PurchaseItemService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PurchaseInvoiceController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected PurchaseInvoiceService $service,
        protected PurchaseItemService $itemService,
        protected PurchaseConversionService $conversionService,
        protected PurchasePostingService $postingService,
        protected PurchasePostingReconciliationService $reconciliationService,
        protected PurchaseLandedCostService $landedCostService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');

        $query = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->with(['supplier:id,name,supplier_code', 'receivingWarehouse:id,name', 'purchasingShop:id,name', 'creator:id,name'])
            ->withCount('items')
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                    ->orWhere('supplier_invoice_number', 'like', "%{$search}%")
                    ->orWhereHas('supplier', fn ($s) => $s->where('name', 'like', "%{$search}%"));
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('document_status', $status);
        }

        $invoices = $query->paginate(20)->withQueryString();

        $all = PurchaseInvoice::query()->where('business_id', $businessId);
        $stats = [
            'total' => (clone $all)->count(),
            'draft' => (clone $all)->where('document_status', 'draft')->count(),
            'cancelled' => (clone $all)->where('document_status', 'cancelled')->count(),
        ];

        return Inertia::render('Grocery::Purchases/Index', [
            'invoices' => $invoices,
            'stats' => $stats,
            'filters' => ['search' => $search, 'status' => $status ?: 'all'],
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::Purchases/Create', [
            'suppliers' => Supplier::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'supplier_code', 'payment_terms_type', 'credit_period_days']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code', 'shop_id']),
            'variants' => ProductVariant::query()
                ->where('business_id', $businessId)
                ->where('status', 'active')
                ->with(['product:id,name,code', 'baseUnit:id,short_name', 'variantUnits.unit:id,short_name'])
                ->orderBy('sku')
                ->get(['id', 'product_id', 'base_unit_id', 'name', 'sku']),
            'expenseCategories' => PurchaseExpenseCategory::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'code', 'name', 'default_cost_treatment', 'default_allocation_method']),
            'nextInvoiceNumber' => $this->service->generateInvoiceNumber($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'supplier_invoice_number' => ['nullable', 'string', 'max:120'],
            'external_reference' => ['nullable', 'string', 'max:120'],
            'purchasing_shop_id' => ['nullable', 'integer'],
            'receiving_warehouse_id' => ['required', 'integer'],
            'invoice_date' => ['required', 'date'],
            'expected_delivery_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'payment_arrangement' => ['required', 'in:cash,credit,partial,advance_application,negotiated'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric', 'gte:0'],
            'tax_calculation_mode' => ['nullable', 'in:exclusive,inclusive'],
            'tax_rate_percent' => ['nullable', 'numeric', 'gte:0'],
            'tax_recoverability' => ['nullable', 'in:recoverable,nonrecoverable,exempt'],
            'items' => ['nullable', 'array'],
            'items.*.variant_id' => ['required_with:items', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required_with:items', 'numeric', 'gt:0'],
            'items.*.unit_purchase_price' => ['nullable', 'numeric', 'gte:0'],
            'items.*.discount_type' => ['nullable', 'in:none,fixed,percentage,per_unit'],
            'items.*.discount_input' => ['nullable', 'numeric', 'gte:0'],
            'items.*.bonus_quantity' => ['nullable', 'numeric', 'gte:0'],
            'items.*.batch_allocations' => ['nullable', 'array'],
            'expenses' => ['nullable', 'array'],
            'expenses.*.expense_category_id' => ['required_with:expenses', 'integer'],
            'expenses.*.amount' => ['required_with:expenses', 'numeric', 'gt:0'],
            'expenses.*.billing_source_type' => ['nullable', 'in:supplier_billed,third_party,internal,pre_settled'],
            'expenses.*.cost_treatment' => ['nullable', 'in:capitalizable,operating'],
            'expenses.*.allocation_method' => ['nullable', 'string'],
        ]);

        $invoice = $this->service->createDraft($businessId, $request->user()->id, $validated);
        $invoice->forceFill([
            'invoice_discount_type' => $validated['invoice_discount_type'] ?? 'none',
            'invoice_discount_input' => $validated['invoice_discount_input'] ?? 0,
            'tax_calculation_mode' => $validated['tax_calculation_mode'] ?? 'exclusive',
            'tax_rate_percent' => $validated['tax_rate_percent'] ?? 0,
            'tax_recoverability' => $validated['tax_recoverability'] ?? 'nonrecoverable',
        ])->save();

        if (! empty($validated['items'])) {
            $this->itemService->syncItems($invoice, $request->user()->id, $validated['items']);
            foreach ($invoice->items()->get() as $idx => $createdItem) {
                $row = $validated['items'][$idx] ?? [];
                $createdItem->forceFill([
                    'discount_type' => $row['discount_type'] ?? 'none',
                    'discount_input' => $row['discount_input'] ?? 0,
                    'bonus_quantity' => $row['bonus_quantity'] ?? 0,
                ])->save();
            }
        }

        if (! empty($validated['expenses'])) {
            foreach ($validated['expenses'] as $exp) {
                PurchaseInvoiceExpense::create([
                    'business_id' => $businessId,
                    'purchase_invoice_id' => $invoice->id,
                    'expense_category_id' => $exp['expense_category_id'],
                    'amount' => $exp['amount'],
                    'billing_source_type' => $exp['billing_source_type'] ?? 'third_party',
                    'cost_treatment' => $exp['cost_treatment'] ?? 'capitalizable',
                    'allocation_method' => $exp['allocation_method'] ?? 'proportional_net_value',
                    'created_by' => $request->user()->id,
                ]);
            }
        }

        if (! empty($validated['items'])) {
            $this->landedCostService->recalculate($invoice);
        }

        return redirect()
            ->route('grocery.purchases.show', $invoice->id)
            ->with('success', "Purchase draft {$invoice->invoice_number} created.");
    }

    public function show(Request $request, PurchaseInvoice $purchase): Response
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $purchase->business_id === $businessId, 404);

        $purchase->load([
            'supplier',
            'purchasingShop:id,name',
            'receivingWarehouse:id,name,code',
            'creator:id,name',
            'items.variant.product:id,name,code',
            'items.purchaseUnit:id,short_name',
            'items.baseUnit:id,short_name',
            'items.batchAllocations',
        ]);

        return Inertia::render('Grocery::Purchases/Show', [
            'invoice' => $purchase,
        ]);
    }

    public function edit(Request $request, PurchaseInvoice $purchase): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $purchase->business_id === $businessId, 404);
        abort_unless($purchase->document_status === 'draft', 403);

        return Inertia::render('Grocery::Purchases/Edit', [
            'invoice' => $purchase,
            'suppliers' => Supplier::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'supplier_code']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'warehouses' => Warehouse::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name', 'code']),
        ]);
    }

    public function update(Request $request, PurchaseInvoice $purchase): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $purchase->business_id === $businessId, 404);

        $validated = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'supplier_invoice_number' => ['nullable', 'string', 'max:120'],
            'external_reference' => ['nullable', 'string', 'max:120'],
            'purchasing_shop_id' => ['nullable', 'integer'],
            'receiving_warehouse_id' => ['required', 'integer'],
            'invoice_date' => ['required', 'date'],
            'expected_delivery_date' => ['nullable', 'date'],
            'due_date' => ['nullable', 'date'],
            'payment_arrangement' => ['required', 'in:cash,credit,partial,advance_application,negotiated'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'items' => ['nullable', 'array'],
            'items.*.variant_id' => ['required_with:items', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required_with:items', 'numeric', 'gt:0'],
            'items.*.unit_purchase_price' => ['nullable', 'numeric', 'gte:0'],
            'items.*.batch_allocations' => ['nullable', 'array'],
        ]);

        $this->service->updateDraft($purchase, $request->user()->id, $validated);

        if (array_key_exists('items', $validated) && is_array($validated['items'])) {
            $this->itemService->syncItems($purchase, $request->user()->id, $validated['items']);
        }

        return redirect()
            ->route('grocery.purchases.show', $purchase->id)
            ->with('success', "Purchase draft {$purchase->invoice_number} updated.");
    }

    public function cancel(Request $request, PurchaseInvoice $purchase): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $purchase->business_id === $businessId, 404);

        $validated = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:500']]);
        $this->service->cancelDraft($purchase, $request->user()->id, $validated['reason']);

        return redirect()
            ->route('grocery.purchases.show', $purchase->id)
            ->with('success', "Purchase draft {$purchase->invoice_number} cancelled.");
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $invoices = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->with(['supplier:id,name,supplier_code', 'receivingWarehouse:id,name'])
            ->latest('id')
            ->get();

        return response()->streamDownload(function () use ($invoices) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Invoice Number', 'Supplier Ref', 'Supplier', 'Warehouse', 'Invoice Date', 'Due Date', 'Payment Arrangement', 'Status']);

            foreach ($invoices as $inv) {
                fputcsv($handle, [
                    $inv->invoice_number,
                    $inv->supplier_invoice_number ?? '',
                    $inv->supplier?->name ?? '',
                    $inv->receivingWarehouse?->name ?? '',
                    $inv->invoice_date?->toDateString() ?? '',
                    $inv->due_date?->toDateString() ?? '',
                    $inv->payment_arrangement,
                    $inv->document_status,
                ]);
            }

            fclose($handle);
        }, 'purchase-invoices-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function refreshItemConversion(Request $request, PurchaseInvoice $purchase, PurchaseInvoiceItem $item): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_if((int) $purchase->business_id !== (int) $businessId, 404);
        abort_if((int) $item->purchase_invoice_id !== (int) $purchase->id, 404);

        $this->conversionService->refreshItemConversion($item, (int) $request->user()->id);

        return back()->with('success', 'Item conversion refreshed from current unit configuration.');
    }

    public function previewConversion(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'variant_unit_id' => ['nullable', 'integer'],
            'supplier_id' => ['nullable', 'integer'],
            'quantity' => ['nullable', 'numeric', 'gt:0'],
            'unit_purchase_price' => ['nullable', 'numeric', 'gte:0'],
            'measured_weight_gross' => ['nullable', 'numeric', 'gt:0'],
            'measured_weight_tare' => ['nullable', 'numeric', 'gte:0'],
        ]);

        $variant = ProductVariant::query()
            ->where('business_id', $businessId)
            ->findOrFail((int) $validated['variant_id']);

        $result = $this->conversionService->calculateLineConversion(
            $businessId,
            $variant,
            $validated,
            ! empty($validated['supplier_id']) ? (int) $validated['supplier_id'] : null
        );

        return response()->json($result);
    }

    public function validatePosting(Request $request, PurchaseInvoice $purchase): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_if((int) $purchase->business_id !== (int) $businessId, 404);

        return response()->json(
            $this->postingService->validateForPosting($purchase, $request->all())
        );
    }

    public function post(Request $request, PurchaseInvoice $purchase): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_if((int) $purchase->business_id !== (int) $businessId, 404);

        $validated = $request->validate([
            'document_version' => ['nullable', 'integer'],
            'idempotency_key' => ['nullable', 'string', 'max:120'],
            'receipt_confirmed' => ['required', 'boolean', 'accepted'],
            'received_at' => ['nullable', 'date'],
        ]);

        $result = $this->postingService->post($purchase, (int) $request->user()->id, $validated);

        return redirect()
            ->route('grocery.purchases.show', $purchase->id)
            ->with('success', "Purchase {$result['invoice_number']} posted ({$result['posting_reference']}).");
    }

    public function reconcile(Request $request, PurchaseInvoice $purchase): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_if((int) $purchase->business_id !== (int) $businessId, 404);

        return response()->json($this->reconciliationService->reconcile($purchase));
    }
}
