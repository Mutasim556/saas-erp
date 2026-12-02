<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Services\CustomerCollectionReceiptService;
use Modules\Grocery\Services\CustomerCollectionService;
use Mpdf\Mpdf;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerCollectionController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerCollectionService $collectionService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $canManage = Gate::allows('create', CustomerCollection::class);

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customerGroupId = $request->query('customer_group_id') ? (int) $request->query('customer_group_id') : null;
        $shopId = $request->query('shop_id') ? (int) $request->query('shop_id') : null;
        $paymentMethodId = $request->query('payment_method_id') ? (int) $request->query('payment_method_id') : null;
        $financialAccountId = $request->query('financial_account_id') ? (int) $request->query('financial_account_id') : null;
        $collectionType = (string) $request->query('collection_type', 'all');
        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $sortBy = (string) $request->query('sort_by', 'id');
        $sortDir = strtolower((string) $request->query('sort_dir', 'desc')) === 'asc' ? 'asc' : 'desc';
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;

        $query = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->with([
                'customer:id,customer_code,name,name_bn,customer_group_id',
                'customer.customerGroup:id,name',
                'shop:id,name',
                'tenders.paymentMethod:id,name',
                'tenders.financialAccount:id,name',
                'creator:id,name',
                'poster:id,name',
            ]);

        if ($search !== '') {
            $query->where(fn ($q) => $q->where('reference_number', 'like', "%{$search}%")
                ->orWhereHas('customer', fn ($cq) => $cq
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('customer_code', 'like', "%{$search}%")));
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }
        if ($customerId) {
            $query->where('customer_id', $customerId);
        }
        if ($customerGroupId) {
            $query->whereHas('customer', fn ($cq) => $cq->where('customer_group_id', $customerGroupId));
        }
        if ($shopId) {
            $query->where('shop_id', $shopId);
        }
        if ($paymentMethodId) {
            $query->whereHas('tenders', fn ($tq) => $tq->where('payment_method_id', $paymentMethodId));
        }
        if ($financialAccountId) {
            $query->whereHas('tenders', fn ($tq) => $tq->where('financial_account_id', $financialAccountId));
        }
        if ($collectionType !== '' && $collectionType !== 'all') {
            $query->where('collection_type', $collectionType);
        }
        if ($startDate) {
            $query->whereDate('collection_date', '>=', $startDate);
        }
        if ($endDate) {
            $query->whereDate('collection_date', '<=', $endDate);
        }

        $allowedSort = ['id', 'collection_date', 'total_tender_amount', 'allocated_due_amount', 'reference_number'];
        $sortCol = in_array($sortBy, $allowedSort, true) ? $sortBy : 'id';
        $query->orderBy($sortCol, $sortDir);
        if ($sortCol !== 'id') {
            $query->orderByDesc('id');
        }

        $filteredTotals = [
            'total_received' => (string) ((clone $query)->where('status', 'posted')->sum('total_tender_amount') ?: '0'),
            'total_allocated' => (string) ((clone $query)->where('status', 'posted')->sum('allocated_due_amount') ?: '0'),
            'total_advance_applied' => (string) ((clone $query)->where('status', 'posted')->sum('applied_advance_amount') ?: '0'),
        ];

        $collections = $query->paginate($perPage)->withQueryString();

        $posted = CustomerCollection::query()->where('business_id', $businessId)->where('status', 'posted');
        $stats = [
            'today_collections' => (string) ((clone $posted)->whereDate('collection_date', now('Asia/Dhaka')->toDateString())->sum('total_tender_amount') ?: '0'),
            'period_collections' => (string) ((clone $posted)->sum('total_tender_amount') ?: '0'),
            'gross_receivables' => (string) (CustomerAccountProjection::query()->where('business_id', $businessId)->sum('gross_receivables') ?: '0'),
            'available_advances' => (string) (CustomerAccountProjection::query()->where('business_id', $businessId)->sum('available_advances') ?: '0'),
            'draft_count' => CustomerCollection::query()->where('business_id', $businessId)->where('status', 'draft')->count(),
        ];

        $outstandingDues = CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('gross_receivables', '>', 0)
            ->with('customer:id,customer_code,name')
            ->orderByDesc('gross_receivables')
            ->get();

        $advances = CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->whereIn('status', ['available', 'partially_used'])
            ->with('customer:id,customer_code,name')
            ->orderByDesc('id')
            ->get();

        return Inertia::render('Grocery::CustomerCollections/Index', [
            'collections' => $collections,
            'filteredTotals' => $filteredTotals,
            'outstandingDues' => $outstandingDues,
            'advances' => $advances,
            'stats' => $stats,
            'customers' => Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->orderBy('name')->get(['id', 'customer_code', 'name']),
            'customerGroups' => CustomerGroup::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'paymentMethods' => PaymentMethod::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name']),
            'financialAccounts' => FinancialAccount::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'customer_id' => $customerId ? (string) $customerId : '',
                'customer_group_id' => $customerGroupId ? (string) $customerGroupId : '',
                'shop_id' => $shopId ? (string) $shopId : '',
                'payment_method_id' => $paymentMethodId ? (string) $paymentMethodId : '',
                'financial_account_id' => $financialAccountId ? (string) $financialAccountId : '',
                'collection_type' => $collectionType ?: 'all',
                'start_date' => $startDate ?? '',
                'end_date' => $endDate ?? '',
                'sort_by' => $sortCol,
                'sort_dir' => $sortDir,
                'per_page' => $perPage,
            ],
            'canManage' => $canManage,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::CustomerCollections/Create', [
            'nextReference' => $this->collectionService->previewNextReference($businessId),
            'customers' => Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->where('status', 'active')->orderBy('name')->get(['id', 'customer_code', 'name']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'paymentMethods' => PaymentMethod::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'code']),
            'financialAccounts' => FinancialAccount::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'account_type', 'current_balance']),
            'obligations' => CustomerReceivableObligation::query()->where('business_id', $businessId)->whereIn('status', ['open', 'partially_settled'])->orderBy('due_date')->get(['id', 'customer_id', 'reference_number', 'remaining_amount', 'due_date']),
            'advances' => CustomerAdvanceCredit::query()->where('business_id', $businessId)->whereIn('status', ['available', 'partially_used'])->get(['id', 'customer_id', 'remaining_amount']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'customer_id' => ['required', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'collection_type' => ['required', 'in:due_collection,advance_receipt,advance_application'],
            'collection_date' => ['required', 'date'],
            'applied_advance_amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'tenders' => ['array'],
            'tenders.*.payment_method_id' => ['required', 'integer'],
            'tenders.*.financial_account_id' => ['required', 'integer'],
            'tenders.*.amount' => ['required', 'numeric', 'gt:0'],
            'tenders.*.reference' => ['nullable', 'string', 'max:150'],
            'allocations' => ['array'],
            'allocations.*.obligation_id' => ['required', 'integer'],
            'allocations.*.allocated_amount' => ['required', 'numeric', 'min:0'],
        ]);

        $collection = $this->collectionService->createDraft($businessId, $request->user()->id, $validated);

        $posted = false;
        if ($request->boolean('post_now')) {
            Gate::authorize('post', $collection);
            $this->collectionService->postCollection($collection, $request->user()->id, $request->input('idempotency_key'));
            $posted = true;
        }

        $message = $posted
            ? "Collection {$collection->reference_number} posted."
            : "Collection draft {$collection->reference_number} saved.";

        if ($request->boolean('stay_in_modal')) {
            return back()->with('success', $message);
        }

        return redirect()
            ->route('grocery.customer-collections.show', $collection->id)
            ->with('success', $message);
    }

    public function show(Request $request, CustomerCollection $customerCollection): Response
    {
        Gate::authorize('view', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        $customerCollection->load([
            'customer:id,customer_code,name,name_bn',
            'shop:id,name',
            'tenders.paymentMethod:id,name',
            'tenders.financialAccount:id,name',
            'allocations.obligation:id,reference_number,original_amount,remaining_amount',
            'creator:id,name',
            'poster:id,name',
        ]);

        return Inertia::render('Grocery::CustomerCollections/Show', [
            'collection' => $customerCollection,
            'canManage' => Gate::allows('post', $customerCollection),
        ]);
    }

    public function edit(Request $request, CustomerCollection $customerCollection): Response
    {
        Gate::authorize('update', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        $customerCollection->load(['tenders', 'allocations']);

        return Inertia::render('Grocery::CustomerCollections/Edit', [
            'collection' => $customerCollection,
            'customers' => Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->orderBy('name')->get(['id', 'customer_code', 'name']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'paymentMethods' => PaymentMethod::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'code']),
            'financialAccounts' => FinancialAccount::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'account_type', 'current_balance']),
            'obligations' => CustomerReceivableObligation::query()->where('business_id', $businessId)->whereIn('status', ['open', 'partially_settled'])->orderBy('due_date')->get(['id', 'customer_id', 'reference_number', 'remaining_amount', 'due_date']),
            'advances' => CustomerAdvanceCredit::query()->where('business_id', $businessId)->whereIn('status', ['available', 'partially_used'])->get(['id', 'customer_id', 'remaining_amount']),
        ]);
    }

    public function update(Request $request, CustomerCollection $customerCollection): RedirectResponse
    {
        Gate::authorize('update', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        $validated = $request->validate([
            'shop_id' => ['nullable', 'integer'],
            'collection_type' => ['required', 'in:due_collection,advance_receipt,advance_application'],
            'collection_date' => ['required', 'date'],
            'applied_advance_amount' => ['nullable', 'numeric', 'min:0'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'tenders' => ['array'],
            'tenders.*.payment_method_id' => ['required', 'integer'],
            'tenders.*.financial_account_id' => ['required', 'integer'],
            'tenders.*.amount' => ['required', 'numeric', 'gt:0'],
            'tenders.*.reference' => ['nullable', 'string', 'max:150'],
            'allocations' => ['array'],
            'allocations.*.obligation_id' => ['required', 'integer'],
            'allocations.*.allocated_amount' => ['required', 'numeric', 'min:0'],
        ]);

        $this->collectionService->updateDraft($customerCollection, $validated);

        return redirect()
            ->route('grocery.customer-collections.show', $customerCollection->id)
            ->with('success', "Collection {$customerCollection->reference_number} updated.");
    }

    public function post(Request $request, CustomerCollection $customerCollection): RedirectResponse
    {
        Gate::authorize('post', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        $this->collectionService->postCollection($customerCollection, $request->user()->id, $request->input('idempotency_key'));

        return redirect()
            ->route('grocery.customer-collections.show', $customerCollection->id)
            ->with('success', "Collection {$customerCollection->reference_number} posted.");
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $rows = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->with('customer:id,customer_code,name')
            ->orderBy('reference_number')
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Reference', 'Customer Code', 'Customer Name', 'Type', 'Date', 'Tender (BDT)', 'Advance Applied', 'Allocated to Dues', 'Status']);
            foreach ($rows as $r) {
                fputcsv($handle, [
                    $r->reference_number,
                    $r->customer?->customer_code ?? '',
                    $r->customer?->name ?? '',
                    $r->collection_type,
                    $r->collection_date?->format('Y-m-d') ?? '',
                    $r->total_tender_amount,
                    $r->applied_advance_amount,
                    $r->allocated_due_amount,
                    $r->status,
                ]);
            }
            fclose($handle);
        }, 'customer-collections-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function receipt(
        Request $request,
        CustomerCollection $customerCollection,
        CustomerCollectionReceiptService $receiptService,
    ): JsonResponse {
        Gate::authorize('view', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        return response()->json([
            'receipt' => $receiptService->buildReceiptData($customerCollection),
        ]);
    }

    public function pdf(
        Request $request,
        CustomerCollection $customerCollection,
        CustomerCollectionReceiptService $receiptService,
    ): HttpResponse {
        Gate::authorize('view', $customerCollection);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerCollection->business_id === $businessId, 404);

        $format = in_array((string) $request->query('format', 'a4'), ['a4', '80mm', '58mm'], true)
            ? (string) $request->query('format', 'a4')
            : 'a4';
        $language = in_array((string) $request->query('language', 'en'), ['en', 'bn', 'bilingual'], true)
            ? (string) $request->query('language', 'en')
            : 'en';
        $copy = in_array((string) $request->query('copy', 'customer'), ['customer', 'office', 'both'], true)
            ? (string) $request->query('copy', 'customer')
            : 'customer';

        $receipt = $receiptService->buildReceiptData($customerCollection);
        $html = view('grocery::receipts.customer-collection', [
            'receipt' => $receipt,
            'format' => $format,
            'language' => $language,
            'copy' => $copy,
        ])->render();

        if (! class_exists(Mpdf::class)) {
            return response($html.'<script>window.onload=function(){window.print();}</script>', 200, [
                'Content-Type' => 'text/html; charset=UTF-8',
            ]);
        }

        $mpdfConfig = match ($format) {
            '80mm' => ['format' => [80, 297], 'margin_left' => 4, 'margin_right' => 4, 'margin_top' => 4, 'margin_bottom' => 4],
            '58mm' => ['format' => [58, 297], 'margin_left' => 3, 'margin_right' => 3, 'margin_top' => 3, 'margin_bottom' => 3],
            default => ['format' => 'A4', 'margin_left' => 12, 'margin_right' => 12, 'margin_top' => 12, 'margin_bottom' => 12],
        };

        $mpdf = new Mpdf(array_merge($mpdfConfig, [
            'mode' => 'utf-8',
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
            'tempDir' => storage_path('app/mpdf-temp'),
        ]));
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');

        return response($pdfContent, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$customerCollection->reference_number.'-Customer-Payment-Receipt.pdf"',
        ]);
    }

    public function customerHistory(Request $request, Customer $customer): JsonResponse
    {
        Gate::authorize('viewAny', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId && ! $customer->is_walk_in, 404);

        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;
        $status = (string) $request->query('status', 'all');
        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;

        $query = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->with(['tenders.paymentMethod:id,name', 'shop:id,name'])
            ->latest('id');

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }
        if ($startDate) {
            $query->whereDate('collection_date', '>=', $startDate);
        }
        if ($endDate) {
            $query->whereDate('collection_date', '<=', $endDate);
        }

        return response()->json([
            'collections' => $query->paginate($perPage),
        ]);
    }
}
