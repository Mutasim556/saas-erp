<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Supplier;
use Modules\Grocery\Models\SupplierOpeningBalance;
use Modules\Grocery\Services\SupplierOpeningBalanceService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SupplierOpeningBalanceController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected SupplierOpeningBalanceService $service,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $documents = SupplierOpeningBalance::query()
            ->where('business_id', $businessId)
            ->with(['supplier:id,name,supplier_code', 'creator:id,name', 'poster:id,name'])
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        $posted = SupplierOpeningBalance::query()->where('business_id', $businessId)->where('status', 'posted');
        $stats = [
            'posted_payable' => (string) ((clone $posted)->sum('payable_total') ?? '0'),
            'posted_advance' => (string) ((clone $posted)->sum('advance_total') ?? '0'),
            'posted_count' => (clone $posted)->count(),
            'draft_count' => SupplierOpeningBalance::query()->where('business_id', $businessId)->where('status', 'draft')->count(),
        ];

        return Inertia::render('Grocery::SupplierOpeningBalance/Index', [
            'documents' => $documents,
            'stats' => $stats,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::SupplierOpeningBalance/Create', [
            'suppliers' => Supplier::query()->where('business_id', $businessId)->where('status', 'active')->orderBy('name')->get(['id', 'name', 'supplier_code']),
            'nextReference' => $this->service->generateReferenceNumber($businessId),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $validated = $request->validate([
            'supplier_id' => ['required', 'integer'],
            'opening_date' => ['required', 'date'],
            'entry_mode' => ['required', 'in:summary,detailed'],
            'payable_total' => ['nullable', 'numeric', 'gte:0'],
            'advance_total' => ['nullable', 'numeric', 'gte:0'],
            'previous_account_reference' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'items' => ['nullable', 'array'],
            'items.*.item_type' => ['required_with:items', 'in:payable,advance'],
            'items.*.reference_no' => ['nullable', 'string', 'max:120'],
            'items.*.remaining_amount' => ['required_with:items', 'numeric', 'gt:0'],
        ]);

        $doc = $this->service->createDraft($businessId, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.supplier-opening-balances.show', $doc->id)
            ->with('success', "Supplier opening balance draft {$doc->reference_number} created.");
    }

    public function show(Request $request, SupplierOpeningBalance $openingBalance): Response
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $openingBalance->load(['supplier', 'items', 'creator:id,name', 'poster:id,name']);

        return Inertia::render('Grocery::SupplierOpeningBalance/Show', [
            'document' => $openingBalance,
        ]);
    }

    public function post(Request $request, SupplierOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $this->service->post($openingBalance, $request->user()->id, $request->input('idempotency_key'));

        return redirect()
            ->route('grocery.supplier-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} posted.");
    }

    public function reverse(Request $request, SupplierOpeningBalance $openingBalance): RedirectResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $openingBalance->business_id === $businessId, 404);

        $validated = $request->validate(['reason' => ['required', 'string', 'min:3', 'max:500']]);
        $this->service->reverse($openingBalance, $request->user()->id, $validated['reason']);

        return redirect()
            ->route('grocery.supplier-opening-balances.show', $openingBalance->id)
            ->with('success', "Opening balance {$openingBalance->reference_number} reversed.");
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', Product::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $docs = SupplierOpeningBalance::query()->where('business_id', $businessId)->with('supplier:id,name,supplier_code')->get();

        return response()->streamDownload(function () use ($docs) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Reference', 'Supplier Code', 'Supplier Name', 'Opening Date', 'Payable (BDT)', 'Advance (BDT)', 'Net (BDT)', 'Status']);

            foreach ($docs as $d) {
                fputcsv($handle, [
                    $d->reference_number,
                    $d->supplier?->supplier_code ?? '',
                    $d->supplier?->name ?? '',
                    $d->opening_date?->toDateString() ?? '',
                    $d->payable_total,
                    $d->advance_total,
                    $d->net_opening_balance,
                    $d->status,
                ]);
            }

            fclose($handle);
        }, 'supplier-opening-balances-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
