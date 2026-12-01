<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAccountProjection;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Services\CustomerAccountService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerOpeningBalanceController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerAccountService $accountService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $canManage = Gate::allows('create', CustomerOpeningBalance::class);

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $openingType = (string) $request->query('opening_type', 'all');

        $query = CustomerOpeningBalance::query()
            ->where('business_id', $businessId)
            ->with(['customer:id,customer_code,name,name_bn,customer_group_id', 'customer.customerGroup:id,name', 'shop:id,name'])
            ->latest('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('reference_number', 'like', "%{$search}%")
                    ->orWhere('source_reference', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($cq) => $cq->where('name', 'like', "%{$search}%")->orWhere('customer_code', 'like', "%{$search}%"));
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($openingType !== '' && $openingType !== 'all') {
            $query->where('opening_type', $openingType);
        }

        $openingBalances = $query->paginate(20)->withQueryString();

        $posted = CustomerOpeningBalance::query()->where('business_id', $businessId)->where('status', 'posted');
        $totalCustomers = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->count();
        $initializedCustomers = CustomerAccountProjection::query()->where('business_id', $businessId)->where('is_initialized', true)->count();

        $stats = [
            'total_receivables' => (string) ((clone $posted)->where('opening_type', 'receivable')->sum('amount') ?: '0'),
            'total_advances' => (string) ((clone $posted)->where('opening_type', 'advance')->sum('amount') ?: '0'),
            'initialized_customers' => $initializedCustomers,
            'confirmed_zero_customers' => (clone $posted)->where('opening_type', 'confirmed_zero')->count(),
            'uninitialized_customers' => max(0, $totalCustomers - $initializedCustomers),
            'draft_count' => CustomerOpeningBalance::query()->where('business_id', $businessId)->where('status', 'draft')->count(),
        ];

        return Inertia::render('Grocery::CustomerOpeningBalances/Index', [
            'openingBalances' => $openingBalances,
            'stats' => $stats,
            'groups' => CustomerGroup::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'opening_type' => $openingType ?: 'all',
            ],
            'canManage' => $canManage,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::CustomerOpeningBalances/Create', [
            'nextReference' => $this->accountService->previewNextReference($businessId),
            'customers' => Customer::query()
                ->where('business_id', $businessId)
                ->where('is_walk_in', false)
                ->where('status', 'active')
                ->orderBy('name')
                ->get(['id', 'customer_code', 'name', 'name_bn']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'preselectedCustomerId' => $request->query('customer_id') ? (string) $request->query('customer_id') : '',
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'customer_id' => ['required', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'opening_type' => ['required', 'in:receivable,advance,confirmed_zero'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'opening_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date'],
            'source_reference' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $ob = $this->accountService->createDraft($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.customer-opening-balances.show', $ob->id)
            ->with('success', "Opening balance draft {$ob->reference_number} saved.");
    }

    public function show(Request $request, CustomerOpeningBalance $openingBalance): Response
    {
        Gate::authorize('view', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $openingBalance->load(['customer:id,customer_code,name,name_bn', 'shop:id,name', 'creator:id,name', 'poster:id,name', 'reverser:id,name']);

        return Inertia::render('Grocery::CustomerOpeningBalances/Show', [
            'openingBalance' => $openingBalance,
            'canManage' => Gate::allows('update', $openingBalance),
        ]);
    }

    public function edit(Request $request, CustomerOpeningBalance $openingBalance): Response
    {
        Gate::authorize('update', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        return Inertia::render('Grocery::CustomerOpeningBalances/Edit', [
            'openingBalance' => $openingBalance,
            'customers' => Customer::query()
                ->where('business_id', $businessId)
                ->where('is_walk_in', false)
                ->orderBy('name')
                ->get(['id', 'customer_code', 'name', 'name_bn']),
            'shops' => Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function update(Request $request, CustomerOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('update', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $validated = $request->validate([
            'shop_id' => ['nullable', 'integer'],
            'opening_type' => ['required', 'in:receivable,advance,confirmed_zero'],
            'amount' => ['nullable', 'numeric', 'min:0'],
            'opening_date' => ['required', 'date'],
            'due_date' => ['nullable', 'date'],
            'source_reference' => ['nullable', 'string', 'max:150'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $this->accountService->updateDraft($openingBalance, $validated);

        return redirect()
            ->route('grocery.customer-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} updated.");
    }

    public function post(Request $request, CustomerOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('post', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $this->accountService->postOpeningBalance(
            $openingBalance,
            $request->user()->id,
            $request->input('idempotency_key'),
        );

        return redirect()
            ->route('grocery.customer-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} posted.");
    }

    public function reverse(Request $request, CustomerOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('reverse', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $this->accountService->reverseOpeningBalance($openingBalance, $request->user()->id, $validated['reason']);

        return redirect()
            ->route('grocery.customer-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} reversed.");
    }

    public function cancel(Request $request, CustomerOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('update', $openingBalance);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $this->accountService->cancelDraft($openingBalance);

        return redirect()
            ->route('grocery.customer-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} cancelled.");
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $rows = CustomerOpeningBalance::query()
            ->where('business_id', $businessId)
            ->with('customer:id,customer_code,name')
            ->orderBy('reference_number')
            ->get();

        return response()->streamDownload(function () use ($rows) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Reference', 'Customer Code', 'Customer Name', 'Type', 'Amount (BDT)', 'Opening Date', 'Due Date', 'Status']);
            foreach ($rows as $r) {
                fputcsv($handle, [
                    $r->reference_number,
                    $r->customer?->customer_code ?? '',
                    $r->customer?->name ?? '',
                    $r->opening_type,
                    $r->amount,
                    $r->opening_date?->format('Y-m-d') ?? '',
                    $r->due_date?->format('Y-m-d') ?? '',
                    $r->status,
                ]);
            }
            fclose($handle);
        }, 'customer-opening-balances-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
