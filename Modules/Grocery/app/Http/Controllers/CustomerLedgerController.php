<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerAdvanceCredit;
use Modules\Grocery\Models\CustomerCollection;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Models\CustomerReceivableObligation;
use Modules\Grocery\Models\FinancialAccount;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Business\Models\Shop;
use Modules\Grocery\Services\CustomerAccountReconciliationService;
use Modules\Grocery\Services\CustomerCollectionService;
use Modules\Grocery\Services\CustomerLedgerQueryService;
use Modules\Grocery\Services\CustomerStatementService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerLedgerController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerLedgerQueryService $ledgerService,
        protected CustomerAccountReconciliationService $reconciliationService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $customers = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', false)
            ->with('customerGroup:id,name')
            ->orderBy('name')
            ->get(['id', 'customer_code', 'name', 'name_bn', 'customer_group_id']);

        $viewMode = (string) $request->query('view_mode', $request->query('customer_id') ? 'individual' : 'all_customers');
        $selectedId = $request->query('customer_id') ? (int) $request->query('customer_id') : ($customers->first()?->id ?? null);
        $selectedCustomer = ($viewMode === 'individual' && $selectedId)
            ? Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->with('customerGroup:id,name')->findOrFail($selectedId)
            : null;

        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $entryType = (string) $request->query('entry_type', 'all');
        $search = trim((string) $request->query('search', ''));
        $initStatus = (string) $request->query('init_status', 'all');
        $customerGroupId = $request->query('customer_group_id') ? (int) $request->query('customer_group_id') : null;
        $sortBy = (string) $request->query('sort_by', 'name');
        $sortDir = (string) $request->query('sort_dir', 'asc');
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;
        $page = max(1, (int) $request->query('page', 1));

        $allCustomersSummary = $this->ledgerService->getAllCustomersSummary(
            $businessId,
            $search ?: null,
            $initStatus !== 'all' ? $initStatus : null,
            $customerGroupId,
            $perPage,
            $page,
            $sortBy,
            $sortDir,
        );
        $allTransactions = $viewMode === 'all_transactions'
            ? $this->ledgerService->getAllTransactions($businessId, $startDate, $endDate, $entryType, $search ?: null, $perPage)
            : null;

        $ledger = $selectedCustomer
            ? $this->ledgerService->getLedger($businessId, $selectedCustomer, $startDate, $endDate, $entryType, $search, $perPage, $page)
            : null;

        $reconciliation = $selectedCustomer
            ? $this->reconciliationService->reconcile($businessId, $selectedCustomer)
            : null;

        $customerGroups = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('Grocery::Customers/Ledger/Index', [
            'viewMode' => $viewMode,
            'customers' => $customers,
            'customerGroups' => $customerGroups,
            'selectedCustomer' => $selectedCustomer,
            'allCustomersSummary' => $allCustomersSummary,
            'allTransactions' => $allTransactions,
            'ledger' => $ledger,
            'reconciliation' => $reconciliation,
            'filters' => [
                'view_mode' => $viewMode,
                'customer_id' => $selectedId ? (string) $selectedId : '',
                'start_date' => $startDate ?? '',
                'end_date' => $endDate ?? '',
                'entry_type' => $entryType ?: 'all',
                'init_status' => $initStatus ?: 'all',
                'customer_group_id' => $customerGroupId ? (string) $customerGroupId : '',
                'sort_by' => $sortBy,
                'sort_dir' => $sortDir,
                'per_page' => $perPage,
                'page' => $page,
                'search' => $search,
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $customerId = (int) $request->query('customer_id');
        $customer = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->findOrFail($customerId);

        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $entryType = (string) $request->query('entry_type', 'all');
        $search = trim((string) $request->query('search', ''));

        $ledger = $this->ledgerService->getLedger($businessId, $customer, $startDate, $endDate, $entryType, $search, 10000, 1);

        return response()->streamDownload(function () use ($ledger, $customer) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Customer', $customer->customer_code.' - '.$customer->name]);
            fputcsv($handle, ['Opening Balance', $ledger['summary']['opening_balance']]);
            fputcsv($handle, ['Date', 'Reference', 'Type', 'Debit (BDT)', 'Credit (BDT)', 'Running Balance (BDT)', 'Notes']);
            foreach ($ledger['all_filtered_entries'] as $row) {
                fputcsv($handle, [
                    $row['effective_date'],
                    $row['reference_number'],
                    $row['entry_type'],
                    $row['debit_amount'],
                    $row['credit_amount'],
                    $row['running_balance'],
                    $row['notes'] ?? '',
                ]);
            }
            fputcsv($handle, ['Closing Balance', $ledger['summary']['closing_balance']]);
            fclose($handle);
        }, "customer-ledger-{$customer->customer_code}.csv", ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function modalLedger(Request $request, Customer $customer): JsonResponse
    {
        Gate::authorize('viewAny', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless($customer->business_id === $businessId && ! $customer->is_walk_in, 404);

        $customer->load('customerGroup:id,name');

        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $entryType = (string) $request->query('entry_type', 'all');
        $search = trim((string) $request->query('search', ''));
        $perPage = in_array((int) $request->query('per_page', 10), [10, 25, 50, 100], true)
            ? (int) $request->query('per_page', 10)
            : 10;
        $page = max(1, (int) $request->query('page', 1));
        $obPage = max(1, (int) $request->query('ob_page', 1));
        $colPage = max(1, (int) $request->query('col_page', 1));
        $advPage = max(1, (int) $request->query('adv_page', 1));

        $ledger = $this->ledgerService->getLedger($businessId, $customer, $startDate, $endDate, $entryType, $search, $perPage, $page);
        $reconciliation = $this->reconciliationService->reconcile($businessId, $customer);

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->orderByDesc('id')
            ->paginate($perPage, ['*'], 'ob_page', $obPage);

        $collections = CustomerCollection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->orderByDesc('collection_date')
            ->orderByDesc('id')
            ->paginate($perPage, ['*'], 'col_page', $colPage);

        $advances = CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->orderByDesc('id')
            ->paginate($perPage, ['*'], 'adv_page', $advPage);

        return response()->json([
            'customer' => $customer,
            'ledger' => $ledger,
            'reconciliation' => $reconciliation,
            'obligations' => $obligations,
            'collections' => $collections,
            'advances' => $advances,
        ]);
    }

    public function modalCollectionForm(Request $request, Customer $customer, CustomerCollectionService $collectionService): JsonResponse
    {
        Gate::authorize('create', CustomerCollection::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless($customer->business_id === $businessId && ! $customer->is_walk_in, 404);

        $customer->load(['customerGroup:id,name']);
        $projection = \Modules\Grocery\Models\CustomerAccountProjection::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $obligations = CustomerReceivableObligation::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->where('remaining_amount', '>', 0)
            ->orderBy('due_date')
            ->orderBy('id')
            ->get()
            ->map(fn ($o) => [
                'id' => $o->id,
                'source_type' => $o->source_type,
                'source_reference' => $o->source_reference,
                'due_date' => $o->due_date?->toDateString(),
                'original_amount' => (string) $o->original_amount,
                'settled_amount' => (string) $o->settled_amount,
                'remaining_amount' => (string) $o->remaining_amount,
                'is_overdue' => $o->due_date && $o->due_date->isPast(),
            ]);

        $advances = CustomerAdvanceCredit::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->where('remaining_amount', '>', 0)
            ->orderBy('id')
            ->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'reference_number' => $a->reference_number,
                'original_amount' => (string) $a->original_amount,
                'remaining_amount' => (string) $a->remaining_amount,
            ]);

        $shops = Shop::query()
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name']);

        $paymentMethods = PaymentMethod::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $financialAccounts = FinancialAccount::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'name', 'account_type', 'current_balance']);

        return response()->json([
            'customer' => [
                'id' => $customer->id,
                'customer_code' => $customer->customer_code,
                'name' => $customer->name,
                'name_bn' => $customer->name_bn,
                'group_name' => $customer->customerGroup?->name,
                'gross_receivables' => (string) ($projection?->gross_receivables ?? '0.00'),
                'available_advances' => (string) ($projection?->available_advances ?? '0.00'),
                'net_position' => (string) ($projection?->net_position ?? '0.00'),
            ],
            'nextCode' => sprintf('CDC-%06d', ((int) CustomerCollection::where('business_id', $businessId)->max('id')) + 1),
            'obligations' => $obligations,
            'advances' => $advances,
            'shops' => $shops,
            'paymentMethods' => $paymentMethods,
            'financialAccounts' => $financialAccounts,
        ]);
    }

    public function modalStatement(Request $request, Customer $customer, CustomerStatementService $statementService): JsonResponse
    {
        Gate::authorize('viewAny', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless($customer->business_id === $businessId && ! $customer->is_walk_in, 404);

        $statementType = (string) $request->query('statement_type', 'account_statement');
        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : now()->startOfMonth()->toDateString();
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : now()->toDateString();

        $statement = $statementService->generateCustomerStatement($businessId, $customer, $statementType, $startDate, $endDate);

        return response()->json([
            'statement' => $statement,
        ]);
    }
}
