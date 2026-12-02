<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Support\PhoneNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceSettlementSnapshot;
use Modules\Grocery\Services\PosWorkspaceService;
use Modules\Grocery\Services\SalesInvoiceNumberingService;
use Modules\Grocery\Services\SalesInvoiceService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SalesInvoiceController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected SalesInvoiceService $invoiceService,
        protected SalesInvoiceNumberingService $numberingService,
        protected PosWorkspaceService $posService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $query = $this->buildFilteredQuery($business->id, $request);

        $postedQuery = (clone $query)->where('document_status', 'posted');
        $postedIds = (clone $postedQuery)->pluck('id');
        $advAppliedSum = $postedIds->isNotEmpty()
            ? (float) SaleInvoiceSettlementSnapshot::query()->whereIn('sale_invoice_id', $postedIds)->sum('advance_applied_to_invoice')
            : 0.0;
        $paidTotal = (float) (clone $postedQuery)->sum('paid_amount');
        $moneyReceivedOnSales = max(0.0, $paidTotal - $advAppliedSum);
        $postedSalesTotal = (float) (clone $postedQuery)->sum('final_total');
        $netExclTax = (float) (clone $postedQuery)->sum('net_sales_excluding_tax');
        $returnedTotal = (float) (clone $postedQuery)->sum('returned_total_amount');

        $aggregates = [
            'posted_count' => (clone $postedQuery)->count(),
            'posted_sales_total' => number_format($postedSalesTotal, 2, '.', ''),
            'net_sales_after_returns' => number_format(max(0.0, $netExclTax - $returnedTotal), 2, '.', ''),
            'money_received_on_sales' => number_format($moneyReceivedOnSales, 2, '.', ''),
            'advance_applied_total' => number_format($advAppliedSum, 2, '.', ''),
            'outstanding_dues' => number_format((float) (clone $postedQuery)->sum('due_amount'), 2, '.', ''),
            'total_discounts' => number_format(
                (float) (clone $postedQuery)->sum('product_discount_total') + (float) (clone $postedQuery)->sum('invoice_discount_amount'),
                2,
                '.',
                ''
            ),
            'total_tax' => number_format((float) (clone $postedQuery)->sum('total_tax'), 2, '.', ''),
            'returned_total' => number_format($returnedTotal, 2, '.', ''),
            'total_drafts' => (clone $query)->whereIn('document_status', ['draft', 'validated_draft'])->count(),
            'validated_drafts' => (clone $query)->where('document_status', 'validated_draft')->count(),
            'cancelled_drafts' => (clone $query)->where('document_status', 'cancelled_draft')->count(),
            'draft_value' => number_format((float) (clone $query)->whereIn('document_status', ['draft', 'validated_draft'])->sum('final_total'), 2, '.', ''),
        ];

        $invoices = $query
            ->with([
                'shop:id,name,code',
                'warehouse:id,name,code',
                'customer:id,customer_code,name,name_bn,primary_phone,is_walk_in',
                'cashier:id,name',
                'settlementSnapshot:id,sale_invoice_id,advance_applied_to_invoice,payment_allocated_to_invoice',
            ])
            ->withCount('lines')
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('Grocery::SalesInvoices/Index', [
            'business' => ['id' => $business->id, 'name' => $business->name, 'logo' => $business->logo],
            'invoices' => $invoices,
            'stats' => $aggregates,
            'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'code']),
            'warehouses' => Warehouse::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'code']),
            'paymentMethods' => PaymentMethod::query()->where('business_id', $business->id)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'code']),
            'customerGroups' => CustomerGroup::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name']),
            'numberingSettings' => $this->numberingService->getSettings($business->id, $shop?->id),
            'filters' => [
                'search' => (string) $request->query('search', ''),
                'tab' => (string) $request->query('tab', 'all'),
                'document_status' => (string) $request->query('document_status', 'all'),
                'payment_status' => (string) $request->query('payment_status', 'all'),
                'return_status' => (string) $request->query('return_status', 'all'),
                'pricing_mode' => (string) $request->query('pricing_mode', 'all'),
                'shop_id' => (string) $request->query('shop_id', 'all'),
                'warehouse_id' => (string) $request->query('warehouse_id', 'all'),
                'payment_method_id' => (string) $request->query('payment_method_id', 'all'),
                'customer_group_id' => (string) $request->query('customer_group_id', 'all'),
                'date_preset' => (string) $request->query('date_preset', 'all'),
                'date_from' => (string) $request->query('date_from', ''),
                'date_to' => (string) $request->query('date_to', ''),
                'min_amount' => (string) $request->query('min_amount', ''),
                'max_amount' => (string) $request->query('max_amount', ''),
                'per_page' => $perPage,
            ],
            'can' => [
                'manage_numbering' => Gate::allows('create', Product::class),
                'cancel_draft' => Gate::allows('viewAny', Product::class),
                'view_cost' => Gate::allows('create', Product::class),
            ],
        ]);
    }

    public function show(Request $request, SaleInvoice $saleInvoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $saleInvoice->business_id === $business->id, 404);

        $canViewCost = Gate::allows('create', Product::class);

        $relations = [
            'lines',
            'shop:id,name,code',
            'warehouse:id,name,code',
            'customer.customerGroup',
            'cashier:id,name',
            'auditLogs.actor:id,name',
            'stockAllocations.stockMovement:id,movement_type,direction,occurred_at,posted_at',
            'stockAllocations.warehouse:id,name,code',
            'stockAllocations.variant:id,name,sku',
            'batchAllocations.batch:id,batch_code,manufacturer_batch_number,expiry_date',
            'salePayments.tenders.paymentMethod:id,code,name,method_type',
            'salePayments.tenders.financialAccount:id,name,account_type,account_number',
            'paymentAllocations',
            'settlementSnapshot.linkedCollection:id,reference_number',
            'advanceApplications.advanceCredit:id,reference_number',
            'salesReturns.refunds.paymentMethod:id,name,code',
            'salesReturns.lines',
            'salesReturns.exchangeSaleInvoice:id,invoice_number',
        ];
        if ($canViewCost) {
            $relations[] = 'costAllocations.valuationMovement:id,costing_method,unit_cost,value_change';
            $relations[] = 'costAllocations.costLayer:id,unit_cost,acquired_at';
        }

        $saleInvoice->load($relations);

        $invoicePayload = $saleInvoice->toArray();
        if (! $canViewCost) {
            unset($invoicePayload['total_cogs'], $invoicePayload['total_gross_profit'], $invoicePayload['cost_allocations']);
            if (isset($invoicePayload['lines']) && is_array($invoicePayload['lines'])) {
                foreach ($invoicePayload['lines'] as &$line) {
                    unset($line['allocated_cost_total'], $line['gross_profit']);
                }
                unset($line);
            }
        }

        $customerFinancial = $saleInvoice->customer
            ? $this->posService->getCustomerFinancialSummary($business->id, $saleInvoice->customer)
            : null;

        return response()->json([
            'invoice' => $invoicePayload,
            'customer_financial' => $customerFinancial,
            'can_view_confidential_cost' => $canViewCost,
        ]);
    }

    public function storeFromPos(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'pos_draft_id' => ['nullable', 'integer'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric'],
            'invoice_discount_reason' => ['nullable', 'string', 'max:120'],
            'discount_approval_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.line_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'items.*.line_discount_input' => ['nullable', 'numeric'],
            'items.*.line_discount_reason' => ['nullable', 'string', 'max:120'],
            'items.*.discount_approval_id' => ['nullable', 'integer'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $allowAuth = Gate::allows('create', Product::class);
        $invoice = $this->invoiceService->createDraftFromPos(
            $business->id,
            $shop,
            $warehouse,
            $request->user(),
            $validated,
            $allowAuth,
            $allowAuth,
        );

        return response()->json([
            'invoice' => $invoice,
            'message' => "Draft invoice {$invoice->draft_reference} created.",
        ], 201);
    }

    public function update(Request $request, SaleInvoice $saleInvoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $saleInvoice->business_id === $business->id, 404);

        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $validated = $request->validate([
            'expected_version' => ['nullable', 'integer', 'min:1'],
            'customer_id' => ['nullable', 'integer'],
            'pricing_mode' => ['nullable', 'in:automatic,retail,wholesale'],
            'invoice_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'invoice_discount_input' => ['nullable', 'numeric'],
            'invoice_discount_reason' => ['nullable', 'string', 'max:120'],
            'discount_approval_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.draft_line_id' => ['required', 'string', 'max:64'],
            'items.*.variant_id' => ['required', 'integer'],
            'items.*.variant_unit_id' => ['nullable', 'integer'],
            'items.*.barcode' => ['nullable', 'string', 'max:120'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0'],
            'items.*.numerator' => ['nullable', 'numeric'],
            'items.*.denominator' => ['nullable', 'numeric'],
            'items.*.unit_price' => ['nullable', 'numeric'],
            'items.*.original_unit_price' => ['nullable', 'numeric'],
            'items.*.is_price_overridden' => ['nullable', 'boolean'],
            'items.*.override_reason' => ['nullable', 'string', 'max:255'],
            'items.*.pricing_tier' => ['nullable', 'in:retail,wholesale'],
            'items.*.line_discount_type' => ['nullable', 'in:none,fixed,percentage'],
            'items.*.line_discount_input' => ['nullable', 'numeric'],
            'items.*.line_discount_reason' => ['nullable', 'string', 'max:120'],
            'items.*.discount_approval_id' => ['nullable', 'integer'],
            'items.*.notes' => ['nullable', 'string', 'max:500'],
        ]);

        $allowAuth = Gate::allows('create', Product::class);
        $result = $this->invoiceService->updateDraft(
            $saleInvoice,
            $shop,
            $warehouse,
            $request->user(),
            $validated,
            $allowAuth,
            $allowAuth,
        );

        if (! empty($result['conflict'])) {
            return response()->json($result, 409);
        }

        return response()->json($result);
    }

    public function validateDraft(Request $request, SaleInvoice $saleInvoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $saleInvoice->business_id === $business->id, 404);

        $validated = $this->invoiceService->validateDraft($saleInvoice, $request->user());

        return response()->json([
            'invoice' => $validated,
            'message' => "Draft {$validated->draft_reference} validated (advisory only).",
        ]);
    }

    public function cancel(Request $request, SaleInvoice $saleInvoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $saleInvoice->business_id === $business->id, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'min:3', 'max:255'],
        ]);

        $cancelled = $this->invoiceService->cancelDraft($saleInvoice, $request->user(), $validated['reason']);

        return response()->json([
            'invoice' => $cancelled,
            'message' => "Draft {$cancelled->draft_reference} cancelled.",
        ]);
    }

    public function post(Request $request, SaleInvoice $saleInvoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $saleInvoice->business_id === $business->id, 404);

        $this->invoiceService->attemptFinalPosting($saleInvoice, $request->user());
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $rows = $this->buildFilteredQuery($business->id, $request)
            ->with(['customer:id,customer_code,name,primary_phone', 'shop:id,name', 'cashier:id,name'])
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->limit(2000)
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Draft Reference',
                'Invoice Number',
                'Date',
                'Status',
                'Customer Code',
                'Customer Name',
                'Phone',
                'Shop',
                'Pricing Mode',
                'Gross Subtotal',
                'Product Discounts',
                'Invoice Discount',
                'Total Tax',
                'Final Amount (BDT)',
            ]);

            foreach ($rows as $r) {
                fputcsv($out, [
                    $this->safeCsvCell($r->draft_reference),
                    $this->safeCsvCell($r->invoice_number ?? 'DRAFT'),
                    $r->invoice_date?->toDateTimeString(),
                    $r->document_status,
                    $this->safeCsvCell($r->customer?->customer_code ?? ''),
                    $this->safeCsvCell($r->customer?->name ?? 'Walk-in Customer'),
                    $this->safeCsvCell($r->customer?->primary_phone ?? ''),
                    $this->safeCsvCell($r->shop?->name ?? ''),
                    $r->pricing_mode,
                    $r->gross_subtotal,
                    $r->product_discount_total,
                    $r->invoice_discount_amount,
                    $r->total_tax,
                    $r->final_total,
                ]);
            }

            fclose($out);
        }, 'grocery-sales-invoices-' . now('Asia/Dhaka')->format('Ymd-His') . '.csv', [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function updateNumberingSettings(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'draft_prefix' => ['required', 'string', 'max:20', 'alpha_dash'],
            'invoice_prefix' => ['required', 'string', 'max:20', 'alpha_dash'],
            'include_shop_code' => ['required', 'boolean'],
            'include_year' => ['required', 'boolean'],
            'sequence_padding' => ['required', 'integer', 'min:4', 'max:10'],
            'scope' => ['required', 'in:business,shop'],
            'reset_yearly' => ['required', 'boolean'],
        ]);

        $this->numberingService->updateSettings($business->id, $shop?->id, $request->user()->id, $validated);

        return back()->with('success', 'Invoice numbering settings updated.');
    }

    private function buildFilteredQuery(int $businessId, Request $request)
    {
        $query = SaleInvoice::query()->where('business_id', $businessId);

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $normalizedPhone = PhoneNormalizer::normalize($search);
            $digitsOnly = preg_replace('/\D+/', '', $search) ?? '';

            $query->where(function ($q) use ($search, $normalizedPhone, $digitsOnly) {
                $q->where('draft_reference', 'like', "%{$search}%")
                    ->orWhere('invoice_number', 'like', "%{$search}%")
                    ->orWhere('invoice_barcode', $search)
                    ->orWhereHas('customer', function ($cq) use ($search, $normalizedPhone, $digitsOnly) {
                        $cq->where('name', 'like', "%{$search}%")
                            ->orWhere('name_bn', 'like', "%{$search}%")
                            ->orWhere('customer_code', 'like', "%{$search}%")
                            ->orWhere('primary_phone', 'like', "%{$search}%")
                            ->orWhere('alternative_phone', 'like', "%{$search}%");
                        if ($normalizedPhone) {
                            $cq->orWhere('primary_phone', $normalizedPhone)
                                ->orWhere('alternative_phone', $normalizedPhone);
                        }
                        if ($digitsOnly !== '' && strlen($digitsOnly) >= 4) {
                            $cq->orWhere('primary_phone', 'like', "%{$digitsOnly}%")
                                ->orWhere('alternative_phone', 'like', "%{$digitsOnly}%");
                        }
                    })
                    ->orWhereHas('lines', function ($lq) use ($search) {
                        $lq->where('product_name_snapshot', 'like', "%{$search}%")
                            ->orWhere('sku_snapshot', 'like', "%{$search}%");
                    })
                    ->orWhereHas('salePayments', fn ($pq) => $pq->where('payment_reference', 'like', "%{$search}%"));
            });
        }

        $tab = (string) $request->query('tab', 'all');
        match ($tab) {
            'posted' => $query->where('document_status', 'posted'),
            'drafts' => $query->whereIn('document_status', ['draft', 'validated_draft']),
            'paid' => $query->where('document_status', 'posted')->where('payment_status', 'paid'),
            'partially_paid' => $query->where('document_status', 'posted')->where('payment_status', 'partially_paid'),
            'due' => $query->where('document_status', 'posted')->where('due_amount', '>', 0),
            'returned' => $query->where('document_status', 'posted')->whereIn('return_status', ['partially_returned', 'fully_returned']),
            'cancelled' => $query->where('document_status', 'cancelled_draft'),
            default => null,
        };

        $status = (string) $request->query('document_status', '');
        if ($status !== '' && $status !== 'all') {
            $query->where('document_status', $status);
        }

        $paymentStatus = (string) $request->query('payment_status', '');
        if ($paymentStatus !== '' && $paymentStatus !== 'all') {
            $query->where('payment_status', $paymentStatus);
        }

        $returnStatus = (string) $request->query('return_status', '');
        if ($returnStatus !== '' && $returnStatus !== 'all') {
            $query->where('return_status', $returnStatus);
        }

        $pricingMode = (string) $request->query('pricing_mode', '');
        if ($pricingMode !== '' && $pricingMode !== 'all') {
            $query->where('pricing_mode', $pricingMode);
        }

        $shopId = (string) $request->query('shop_id', '');
        if ($shopId !== '' && $shopId !== 'all') {
            $query->where('shop_id', (int) $shopId);
        }

        $warehouseId = (string) $request->query('warehouse_id', '');
        if ($warehouseId !== '' && $warehouseId !== 'all') {
            $query->where('warehouse_id', (int) $warehouseId);
        }

        $paymentMethodId = (string) $request->query('payment_method_id', '');
        if ($paymentMethodId !== '' && $paymentMethodId !== 'all') {
            $query->whereHas('salePayments.tenders', fn ($tq) => $tq->where('payment_method_id', (int) $paymentMethodId));
        }

        $customerGroupId = (string) $request->query('customer_group_id', '');
        if ($customerGroupId !== '' && $customerGroupId !== 'all') {
            $query->whereHas('customer', fn ($cq) => $cq->where('customer_group_id', (int) $customerGroupId));
        }

        $minAmount = $request->query('min_amount');
        if ($minAmount !== null && $minAmount !== '') {
            $query->where('final_total', '>=', (float) $minAmount);
        }

        $maxAmount = $request->query('max_amount');
        if ($maxAmount !== null && $maxAmount !== '') {
            $query->where('final_total', '<=', (float) $maxAmount);
        }

        $nowDhaka = now('Asia/Dhaka');
        $datePreset = (string) $request->query('date_preset', 'all');
        [$dateFrom, $dateTo] = match ($datePreset) {
            'today' => [$nowDhaka->toDateString(), $nowDhaka->toDateString()],
            'yesterday' => [$nowDhaka->copy()->subDay()->toDateString(), $nowDhaka->copy()->subDay()->toDateString()],
            'this_week' => [$nowDhaka->copy()->startOfWeek()->toDateString(), $nowDhaka->copy()->endOfWeek()->toDateString()],
            'this_month' => [$nowDhaka->copy()->startOfMonth()->toDateString(), $nowDhaka->copy()->endOfMonth()->toDateString()],
            'last_month' => [$nowDhaka->copy()->subMonthNoOverflow()->startOfMonth()->toDateString(), $nowDhaka->copy()->subMonthNoOverflow()->endOfMonth()->toDateString()],
            default => [(string) $request->query('date_from', ''), (string) $request->query('date_to', '')],
        };

        if ($dateFrom !== '') {
            $query->whereDate('invoice_date', '>=', $dateFrom);
        }
        if ($dateTo !== '') {
            $query->whereDate('invoice_date', '<=', $dateTo);
        }

        return $query;
    }

    private function safeCsvCell(?string $value): string
    {
        $str = (string) ($value ?? '');
        if ($str !== '' && in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $str;
        }

        return $str;
    }
}
