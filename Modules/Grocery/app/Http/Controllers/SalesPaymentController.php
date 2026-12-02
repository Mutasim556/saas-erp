<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\SalePayment;
use Modules\Grocery\Services\SalesPaymentService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SalesPaymentController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected SalesPaymentService $paymentService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $baseScope = SalePayment::query()->where('business_id', $business->id);
        $stats = [
            'net_received_total' => (string) (clone $baseScope)->where('posting_status', 'posted')->sum('net_total_retained'),
            'cash_retained_total' => (string) (clone $baseScope)->where('posting_status', 'posted')->sum('net_cash_retained'),
            'electronic_retained_total' => (string) (clone $baseScope)->where('posting_status', 'posted')->sum('net_electronic_retained'),
            'confirmed_count' => (clone $baseScope)->where('confirmation_status', 'confirmed')->count(),
            'pending_count' => (clone $baseScope)->where('confirmation_status', 'pending_confirmation')->count(),
            'recovery_count' => (clone $baseScope)->where('posting_status', 'recovery_needed')->count(),
        ];

        $query = $this->buildFilteredQuery($business->id, $request);
        $payments = $query
            ->with([
                'shop:id,name,code',
                'invoice:id,draft_reference,invoice_number,final_total',
                'customer:id,customer_code,name,primary_phone,is_walk_in',
                'operator:id,name',
                'tenders:id,sale_payment_id,payment_method_id,financial_account_id,method_type_snapshot,method_name_snapshot,account_name_snapshot,tendered_amount,cash_change_amount,net_retained_amount,external_reference,confirmation_status',
            ])
            ->orderByDesc('payment_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('Grocery::SalesPayments/Index', [
            'business' => ['id' => $business->id, 'name' => $business->name],
            'payments' => $payments,
            'stats' => $stats,
            'shops' => Shop::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'code']),
            'methods' => PaymentMethod::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'method_type']),
            'accounts' => FinancialAccount::query()->where('business_id', $business->id)->orderBy('name')->get(['id', 'name', 'account_type']),
            'filters' => [
                'search' => (string) $request->query('search', ''),
                'shop_id' => (string) $request->query('shop_id', 'all'),
                'payment_method_id' => (string) $request->query('payment_method_id', 'all'),
                'financial_account_id' => (string) $request->query('financial_account_id', 'all'),
                'confirmation_status' => (string) $request->query('confirmation_status', 'all'),
                'posting_status' => (string) $request->query('posting_status', 'all'),
                'date_from' => (string) $request->query('date_from', ''),
                'date_to' => (string) $request->query('date_to', ''),
                'per_page' => $perPage,
            ],
        ]);
    }

    public function show(Request $request, SalePayment $salePayment): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        abort_unless((int) $salePayment->business_id === $business->id, 404);

        $salePayment->load([
            'shop:id,name,code',
            'invoice:id,draft_reference,invoice_number,invoice_date,final_total,document_status,payment_status',
            'customer:id,customer_code,name,name_bn,primary_phone,is_walk_in',
            'operator:id,name',
            'tenders.paymentMethod:id,code,name,method_type',
            'tenders.financialAccount:id,name,account_type,account_number',
            'allocations',
            'auditLogs.actor:id,name',
        ]);

        return response()->json([
            'payment' => $salePayment,
            'reconciliation' => $this->paymentService->reconcileSalesPayment($salePayment),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $rows = $this->buildFilteredQuery($business->id, $request)
            ->with(['invoice:id,invoice_number,draft_reference', 'customer:id,name,primary_phone', 'shop:id,name', 'operator:id,name'])
            ->orderByDesc('payment_date')
            ->limit(2000)
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'Payment Reference',
                'Invoice Reference',
                'Date',
                'Customer',
                'Phone',
                'Shop',
                'Cashier',
                'Cash Tendered',
                'Cash Change',
                'Net Retained (BDT)',
                'Allocated',
                'Confirmation Status',
                'Posting Status',
            ]);
            foreach ($rows as $r) {
                fputcsv($out, [
                    $r->payment_reference,
                    $r->invoice?->invoice_number ?: ($r->invoice?->draft_reference ?? '—'),
                    optional($r->payment_date)->format('Y-m-d H:i'),
                    $r->customer?->name ?? 'Walk-in Customer',
                    $r->customer?->primary_phone ?? '',
                    $r->shop?->name ?? '',
                    $r->operator?->name ?? '',
                    $r->total_cash_tendered,
                    $r->cash_change_amount,
                    $r->net_total_retained,
                    $r->allocated_to_invoice_amount,
                    $r->confirmation_status,
                    $r->posting_status,
                ]);
            }
            fclose($out);
        }, 'grocery-sales-payments.csv', ['Content-Type' => 'text/csv']);
    }

    private function buildFilteredQuery(int $businessId, Request $request)
    {
        $query = SalePayment::query()->where('business_id', $businessId);

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('payment_reference', 'like', "%{$search}%")
                    ->orWhereHas('invoice', fn ($iq) => $iq->where('invoice_number', 'like', "%{$search}%")->orWhere('draft_reference', 'like', "%{$search}%"))
                    ->orWhereHas('customer', fn ($cq) => $cq->where('name', 'like', "%{$search}%")->orWhere('primary_phone', 'like', "%{$search}%"))
                    ->orWhereHas('tenders', fn ($tq) => $tq->where('external_reference', 'like', "%{$search}%"));
            });
        }

        if (($shopId = (string) $request->query('shop_id', '')) !== '' && $shopId !== 'all') {
            $query->where('shop_id', (int) $shopId);
        }
        if (($pmId = (string) $request->query('payment_method_id', '')) !== '' && $pmId !== 'all') {
            $query->whereHas('tenders', fn ($tq) => $tq->where('payment_method_id', (int) $pmId));
        }
        if (($faId = (string) $request->query('financial_account_id', '')) !== '' && $faId !== 'all') {
            $query->whereHas('tenders', fn ($tq) => $tq->where('financial_account_id', (int) $faId));
        }
        if (($cStat = (string) $request->query('confirmation_status', '')) !== '' && $cStat !== 'all') {
            $query->where('confirmation_status', $cStat);
        }
        if (($pStat = (string) $request->query('posting_status', '')) !== '' && $pStat !== 'all') {
            $query->where('posting_status', $pStat);
        }
        if (($from = (string) $request->query('date_from', '')) !== '') {
            $query->whereDate('payment_date', '>=', $from);
        }
        if (($to = (string) $request->query('date_to', '')) !== '') {
            $query->whereDate('payment_date', '<=', $to);
        }

        return $query;
    }
}
