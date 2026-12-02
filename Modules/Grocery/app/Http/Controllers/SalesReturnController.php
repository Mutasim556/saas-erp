<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Services\PaymentSettingsService;
use Modules\Grocery\Services\PosWorkspaceService;
use Modules\Grocery\Services\SalesReturnCalculationService;
use Modules\Grocery\Services\SalesReturnEligibilityService;
use Modules\Grocery\Services\SalesReturnExchangeService;
use Modules\Grocery\Services\SalesReturnReconciliationService;
use Modules\Grocery\Services\SalesReturnService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SalesReturnController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected SalesReturnEligibilityService $eligibilityService,
        protected SalesReturnCalculationService $calculationService,
        protected SalesReturnService $salesReturnService,
        protected SalesReturnExchangeService $exchangeService,
        protected SalesReturnReconciliationService $reconciliationService,
        protected PaymentSettingsService $paymentSettingsService,
        protected PosWorkspaceService $posWorkspaceService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $canViewCost = Gate::allows('create', Product::class);
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $refundStatus = (string) $request->query('refund_status', 'all');
        $approvalStatus = (string) $request->query('approval_status', 'all');
        $reasonCode = (string) $request->query('reason_code', 'all');
        $conditionType = (string) $request->query('condition_type', 'all');
        $shopId = $request->query('shop_id', 'all');
        $warehouseId = $request->query('warehouse_id', 'all');
        $operatorId = $request->query('operator_id', 'all');
        $customerId = $request->query('customer_id', 'all');
        $refundMethodId = $request->query('refund_method_id', 'all');
        $datePreset = (string) $request->query('date_preset', 'all');
        $dateFrom = $request->query('date_from');
        $dateTo = $request->query('date_to');

        $tz = 'Asia/Dhaka';
        $nowDhaka = Carbon::now($tz);
        if ($datePreset !== 'all' && $datePreset !== 'custom') {
            [$dateFrom, $dateTo] = match ($datePreset) {
                'today' => [$nowDhaka->copy()->startOfDay()->toDateString(), $nowDhaka->copy()->endOfDay()->toDateString()],
                'yesterday' => [$nowDhaka->copy()->subDay()->startOfDay()->toDateString(), $nowDhaka->copy()->subDay()->endOfDay()->toDateString()],
                'this_week' => [$nowDhaka->copy()->startOfWeek()->toDateString(), $nowDhaka->copy()->endOfWeek()->toDateString()],
                'this_month' => [$nowDhaka->copy()->startOfMonth()->toDateString(), $nowDhaka->copy()->endOfMonth()->toDateString()],
                'last_month' => [$nowDhaka->copy()->subMonthNoOverflow()->startOfMonth()->toDateString(), $nowDhaka->copy()->subMonthNoOverflow()->endOfMonth()->toDateString()],
                default => [$dateFrom, $dateTo],
            };
        }

        $baseQuery = SalesReturn::query()->where('business_id', $business->id);

        if ($search !== '') {
            $baseQuery->where(function ($q) use ($search) {
                $q->where('return_number', 'like', "%{$search}%")
                    ->orWhere('draft_reference', 'like', "%{$search}%")
                    ->orWhereHas('saleInvoice', fn ($iq) => $iq->where('invoice_number', 'like', "%{$search}%"))
                    ->orWhereHas('customer', function ($cq) use ($search) {
                        $cq->where('name', 'like', "%{$search}%")
                            ->orWhere('name_bn', 'like', "%{$search}%")
                            ->orWhere('customer_code', 'like', "%{$search}%")
                            ->orWhere('primary_phone', 'like', "%{$search}%");
                    })
                    ->orWhereHas('lines', function ($lq) use ($search) {
                        $lq->whereHas('saleInvoiceLine', function ($ilq) use ($search) {
                            $ilq->where('product_name_snapshot', 'like', "%{$search}%")
                                ->orWhere('sku_snapshot', 'like', "%{$search}%");
                        });
                    });
            });
        }

        if ($status !== 'all' && $status !== '') {
            $baseQuery->where('document_status', $status);
        }
        if ($refundStatus !== 'all' && $refundStatus !== '') {
            $baseQuery->where('refund_status', $refundStatus);
        }
        if ($approvalStatus !== 'all' && $approvalStatus !== '') {
            $baseQuery->where('approval_status', $approvalStatus);
        }
        if ($reasonCode !== 'all' && $reasonCode !== '') {
            $baseQuery->where('reason_code', $reasonCode);
        }
        if ($shopId !== 'all' && $shopId !== '' && $shopId !== null) {
            $baseQuery->where('shop_id', (int) $shopId);
        }
        if ($warehouseId !== 'all' && $warehouseId !== '' && $warehouseId !== null) {
            $baseQuery->where('receiving_warehouse_id', (int) $warehouseId);
        }
        if ($operatorId !== 'all' && $operatorId !== '' && $operatorId !== null) {
            $baseQuery->where('created_by', (int) $operatorId);
        }
        if ($customerId !== 'all' && $customerId !== '' && $customerId !== null) {
            $baseQuery->where('customer_id', (int) $customerId);
        }
        if ($conditionType !== 'all' && $conditionType !== '') {
            $baseQuery->whereHas('lines.conditions', fn ($cq) => $cq->where('condition_type', $conditionType));
        }
        if ($refundMethodId !== 'all' && $refundMethodId !== '' && $refundMethodId !== null) {
            $baseQuery->whereHas('refunds', fn ($rq) => $rq->where('payment_method_id', (int) $refundMethodId));
        }
        if ($dateFrom) {
            $baseQuery->whereDate('return_date', '>=', $dateFrom);
        }
        if ($dateTo) {
            $baseQuery->whereDate('return_date', '<=', $dateTo);
        }

        $returns = (clone $baseQuery)
            ->with([
                'saleInvoice:id,invoice_number,final_total',
                'exchangeSaleInvoice:id,invoice_number,final_total',
                'customer:id,name,name_bn,customer_code,primary_phone,is_walk_in',
                'shop:id,name,code',
                'receivingWarehouse:id,name',
                'operator:id,name',
            ])
            ->withCount('lines')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        $postedBase = (clone $baseQuery)->where('document_status', 'posted');
        $postedIds = (clone $postedBase)->pluck('id');

        $cashRefunded = (float) (clone $postedBase)->sum('cash_refund_amount');
        $elecRefunded = (float) (clone $postedBase)->sum('electronic_refund_amount');
        $dueAdjustments = (float) (clone $postedBase)->sum('due_reduction_amount');
        $advanceRestored = (float) (clone $postedBase)->sum('advance_restored_amount');
        $newAdvanceCredits = (float) (clone $postedBase)->sum('new_advance_created_amount');
        $exchangeCredits = (float) (clone $postedBase)->sum('exchange_credit_applied_amount');

        $pendingRefundAmount = $postedIds->isEmpty()
            ? 0.0
            : (float) DB::table('grocery_sales_return_refunds')
                ->whereIn('sales_return_id', $postedIds)
                ->where('refund_status', 'pending')
                ->sum('amount');

        $saleableConditionsCount = $postedIds->isEmpty()
            ? 0
            : DB::table('grocery_sales_return_line_conditions as c')
                ->join('grocery_sales_return_lines as l', 'l.id', '=', 'c.sales_return_line_id')
                ->whereIn('l.sales_return_id', $postedIds)
                ->where('c.condition_type', 'saleable')
                ->count();

        $restrictedConditionsCount = $postedIds->isEmpty()
            ? 0
            : DB::table('grocery_sales_return_line_conditions as c')
                ->join('grocery_sales_return_lines as l', 'l.id', '=', 'c.sales_return_line_id')
                ->whereIn('l.sales_return_id', $postedIds)
                ->whereIn('c.condition_type', ['damaged', 'expired', 'quarantined'])
                ->count();

        $kpis = [
            'total_returns' => (clone $baseQuery)->count(),
            'posted_returns' => (clone $postedBase)->count(),
            'draft_returns' => (clone $baseQuery)->whereIn('document_status', ['draft', 'validated_draft'])->count(),
            'total_entitlement' => number_format((float) (clone $postedBase)->sum('total_return_entitlement'), 2, '.', ''),
            'cash_refunded' => number_format($cashRefunded, 2, '.', ''),
            'electronic_refunded' => number_format($elecRefunded, 2, '.', ''),
            'cash_and_elec_refunded' => number_format($cashRefunded + $elecRefunded, 2, '.', ''),
            'due_adjustments' => number_format($dueAdjustments, 2, '.', ''),
            'advance_restored' => number_format($advanceRestored, 2, '.', ''),
            'new_advance_credits' => number_format($newAdvanceCredits, 2, '.', ''),
            'exchange_credits' => number_format($exchangeCredits, 2, '.', ''),
            'due_and_advance_adjusted' => number_format($dueAdjustments + $advanceRestored + $newAdvanceCredits, 2, '.', ''),
            'pending_refunds' => number_format($pendingRefundAmount, 2, '.', ''),
            'pending_approvals' => (clone $baseQuery)->where('approval_status', 'pending')->count(),
            'saleable_conditions_count' => $saleableConditionsCount,
            'restricted_conditions_count' => $restrictedConditionsCount,
            'restored_cost_total' => $canViewCost ? number_format((float) (clone $postedBase)->sum('restored_cost_total'), 2, '.', '') : null,
            'impaired_cost_total' => $canViewCost ? number_format((float) (clone $postedBase)->sum('impaired_cost_total'), 2, '.', '') : null,
        ];

        $paymentConfig = $this->paymentSettingsService->getMethodsForPos($business->id, $this->shopContext->resolve($request, $business));

        return Inertia::render('Grocery::SalesReturns/Index', [
            'returns' => $returns,
            'kpis' => $kpis,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'refund_status' => $refundStatus,
                'approval_status' => $approvalStatus,
                'reason_code' => $reasonCode,
                'condition_type' => $conditionType,
                'shop_id' => (string) $shopId,
                'warehouse_id' => (string) $warehouseId,
                'operator_id' => (string) $operatorId,
                'customer_id' => (string) $customerId,
                'refund_method_id' => (string) $refundMethodId,
                'date_preset' => $datePreset,
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'per_page' => $perPage,
            ],
            'filterOptions' => [
                'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name']),
                'warehouses' => Warehouse::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name']),
                'operators' => User::query()
                    ->whereIn('id', SalesReturn::query()->where('business_id', $business->id)->whereNotNull('created_by')->distinct()->pluck('created_by'))
                    ->orderBy('name')
                    ->get(['id', 'name']),
                'paymentMethods' => $paymentConfig['payment_methods'] ?? [],
            ],
            'canViewCost' => $canViewCost,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posWorkspaceService->resolveSellingWarehouse($business->id, $shop);

        $invoiceContext = null;
        if ($request->query('sale_invoice_id')) {
            $invoice = SaleInvoice::query()
                ->where('business_id', $business->id)
                ->findOrFail((int) $request->query('sale_invoice_id'));
            $this->eligibilityService->assertInvoiceEligible($business->id, $invoice, $shop, Gate::allows('create', Product::class));
            $invoiceContext = $this->eligibilityService->getInvoiceReturnContext($business->id, $invoice);
        }

        $paymentConfig = $this->paymentSettingsService->getMethodsForPos($business->id, $shop);
        $warehouses = Warehouse::query()->where('business_id', $business->id)->where('status', 'active')->get(['id', 'name', 'shop_id']);
        $exchangeCatalog = $this->posWorkspaceService->getCatalog($business->id, $shop, $warehouse, null, null, null, 24, 1, 'automatic', false, 'available', true);

        return Inertia::render('Grocery::SalesReturns/Create', [
            'initialInvoiceContext' => $invoiceContext,
            'paymentMethods' => $paymentConfig['payment_methods'],
            'receivingAccounts' => $paymentConfig['receiving_accounts'],
            'warehouses' => $warehouses,
            'defaultWarehouseId' => $warehouse?->id,
            'exchangeCatalog' => $exchangeCatalog['data'] ?? [],
            'can' => [
                'post_without_physical' => Gate::allows('create', Product::class),
                'cross_shop' => Gate::allows('create', Product::class),
                'view_cost' => Gate::allows('create', Product::class),
            ],
        ]);
    }

    public function searchInvoices(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $search = trim((string) $request->query('search', ''));
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        return response()->json($this->eligibilityService->searchEligibleInvoices(
            $business->id,
            $search ?: null,
            $shop,
            Gate::allows('create', Product::class),
            $perPage,
        ));
    }

    public function invoiceContext(Request $request, SaleInvoice $invoice): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        abort_unless((int) $invoice->business_id === $business->id, 404);
        $this->eligibilityService->assertInvoiceEligible($business->id, $invoice, $shop, Gate::allows('create', Product::class));

        return response()->json($this->eligibilityService->getInvoiceReturnContext($business->id, $invoice));
    }

    public function preview(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'sale_invoice_id' => ['required', 'integer'],
            'is_without_physical_return' => ['nullable', 'boolean'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.sale_invoice_line_id' => ['required', 'integer'],
            'lines.*.return_quantity' => ['required', 'numeric', 'gt:0'],
            'lines.*.condition_type' => ['nullable', 'string'],
            'lines.*.conditions' => ['nullable', 'array'],
        ]);

        $invoice = SaleInvoice::query()->where('business_id', $business->id)->findOrFail((int) $validated['sale_invoice_id']);
        $this->eligibilityService->assertInvoiceEligible($business->id, $invoice, $shop, Gate::allows('create', Product::class));

        return response()->json($this->calculationService->calculate(
            $invoice,
            $validated['lines'],
            (bool) ($validated['is_without_physical_return'] ?? false),
        ));
    }

    public function saveDraft(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $this->validateReturnPayload($request);
        $warehouse = ! empty($validated['receiving_warehouse_id'])
            ? Warehouse::query()->where('business_id', $business->id)->findOrFail((int) $validated['receiving_warehouse_id'])
            : $this->posWorkspaceService->resolveSellingWarehouse($business->id, $shop);

        $draft = $this->salesReturnService->saveDraft(
            $business->id,
            $shop,
            $warehouse,
            $request->user(),
            $validated,
            Gate::allows('create', Product::class),
        );

        return response()->json(['sales_return' => $draft]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $this->validateReturnPayload($request);
        $warehouse = ! empty($validated['receiving_warehouse_id'])
            ? Warehouse::query()->where('business_id', $business->id)->findOrFail((int) $validated['receiving_warehouse_id'])
            : $this->posWorkspaceService->resolveSellingWarehouse($business->id, $shop);

        $allowElevated = Gate::allows('create', Product::class);
        $res = $this->salesReturnService->postReturn(
            $business->id,
            $shop,
            $warehouse,
            $request->user(),
            $validated,
            $allowElevated,
            $allowElevated,
        );

        return response()->json($res, $res['idempotent_replay'] ? 200 : 201);
    }

    public function exchange(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);

        $validated = $request->validate([
            'return' => ['required', 'array'],
            'return.sale_invoice_id' => ['required', 'integer'],
            'return.idempotency_key' => ['nullable', 'string', 'max:100'],
            'return.reason_code' => ['nullable', 'string', 'max:64'],
            'return.lines' => ['required', 'array', 'min:1'],
            'return.settlement' => ['nullable', 'array'],
            'replacement' => ['required', 'array'],
            'replacement.items' => ['required', 'array', 'min:1'],
            'replacement.tenders' => ['nullable', 'array'],
            'replacement.settlement' => ['nullable', 'array'],
        ]);

        $warehouse = $this->posWorkspaceService->resolveSellingWarehouse($business->id, $shop);
        $allowElevated = Gate::allows('create', Product::class);

        $res = $this->exchangeService->processExchange(
            $business->id,
            $shop,
            $warehouse,
            $request->user(),
            $validated['return'],
            $validated['replacement'],
            $allowElevated,
            $allowElevated,
            $allowElevated,
        );

        return response()->json($res, 201);
    }

    public function show(Request $request, SalesReturn $salesReturn): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);
        abort_unless((int) $salesReturn->business_id === $business->id, 404);

        $relations = [
            'saleInvoice.lines',
            'saleInvoice.salePayments.tenders',
            'exchangeSaleInvoice',
            'customer',
            'shop',
            'receivingWarehouse',
            'operator:id,name',
            'lines.conditions.stockMovement',
            'refunds.paymentMethod:id,name,code',
            'refunds.financialAccount:id,name',
            'auditLogs.actor:id,name',
        ];
        if (Gate::allows('create', Product::class)) {
            $relations[] = 'costAllocations';
        }

        $salesReturn->load($relations);

        return response()->json([
            'sales_return' => $salesReturn,
            'reconciliation' => $this->reconciliationService->reconcile($salesReturn),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);
        $business = $this->businessContext->resolve($request);

        $rows = SalesReturn::query()
            ->where('business_id', $business->id)
            ->with(['saleInvoice:id,invoice_number', 'customer:id,name,primary_phone', 'shop:id,name'])
            ->orderByDesc('id')
            ->get();

        $sanitize = static function (?string $val): string {
            $s = (string) ($val ?? '');
            if ($s !== '' && in_array($s[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
                return "'" . $s;
            }
            return $s;
        };

        return response()->streamDownload(function () use ($rows, $sanitize) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Return Ref', 'Original Invoice', 'Date', 'Customer', 'Phone', 'Shop', 'Status', 'Refund Status', 'Entitlement', 'Cash Refund', 'Due Reduction', 'Advance Restored']);
            foreach ($rows as $r) {
                fputcsv($out, [
                    $sanitize($r->return_number ?: $r->draft_reference),
                    $sanitize($r->saleInvoice?->invoice_number),
                    $r->return_date?->toDateString(),
                    $sanitize($r->customer?->name),
                    $sanitize($r->customer?->primary_phone),
                    $sanitize($r->shop?->name),
                    $r->document_status,
                    $r->refund_status,
                    $r->total_return_entitlement,
                    $r->cash_refund_amount,
                    $r->due_reduction_amount,
                    $r->advance_restored_amount,
                ]);
            }
            fclose($out);
        }, 'sales-returns-' . now('Asia/Dhaka')->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    private function validateReturnPayload(Request $request): array
    {
        return $request->validate([
            'sales_return_id' => ['nullable', 'integer'],
            'sale_invoice_id' => ['required', 'integer'],
            'receiving_warehouse_id' => ['nullable', 'integer'],
            'return_date' => ['nullable', 'date'],
            'reason_code' => ['nullable', 'string', 'max:64'],
            'reason_notes' => ['nullable', 'string', 'max:1000'],
            'is_without_physical_return' => ['nullable', 'boolean'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'lines' => ['required', 'array', 'min:1'],
            'lines.*.sale_invoice_line_id' => ['required', 'integer'],
            'lines.*.return_quantity' => ['required', 'numeric', 'gt:0'],
            'lines.*.condition_type' => ['nullable', 'string', 'max:32'],
            'lines.*.conditions' => ['nullable', 'array'],
            'lines.*.reason_code' => ['nullable', 'string', 'max:64'],
            'lines.*.notes' => ['nullable', 'string', 'max:255'],
            'settlement' => ['nullable', 'array'],
            'refunds' => ['nullable', 'array'],
            'advance_restoration_amount' => ['nullable', 'numeric', 'min:0'],
            'new_advance_amount' => ['nullable', 'numeric', 'min:0'],
            'exchange_credit_amount' => ['nullable', 'numeric', 'min:0'],
        ]);
    }
}
