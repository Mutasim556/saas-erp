<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerOpeningBalance;
use Modules\Grocery\Services\CustomerStatementService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerStatementController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerStatementService $statementService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerOpeningBalance::class);
        $business = $this->businessContext->resolve($request);
        $businessId = $business->id;

        $customers = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', false)
            ->with('customerGroup:id,name')
            ->orderBy('name')
            ->get(['id', 'customer_code', 'name', 'name_bn', 'customer_group_id']);

        $selectedId = $request->query('customer_id') ? (int) $request->query('customer_id') : ($customers->first()?->id ?? null);
        $selectedCustomer = $selectedId
            ? Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->with('customerGroup:id,name')->findOrFail($selectedId)
            : null;

        $statementType = (string) $request->query('statement_type', 'account_statement');
        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $entryType = (string) $request->query('entry_type', 'all');

        $statement = $selectedCustomer
            ? $this->statementService->generateCustomerStatement($businessId, $selectedCustomer, $statementType, $startDate, $endDate, $entryType)
            : null;

        return Inertia::render('Grocery::Customers/Statements/Index', [
            'businessName' => $business->name,
            'customers' => $customers,
            'businessSummary' => $this->statementService->getBusinessSummary($businessId),
            'statement' => $statement,
            'filters' => [
                'customer_id' => $selectedId ? (string) $selectedId : '',
                'statement_type' => $statementType,
                'start_date' => $startDate ?? '',
                'end_date' => $endDate ?? '',
                'entry_type' => $entryType ?: 'all',
            ],
            'canExport' => Gate::allows('create', CustomerOpeningBalance::class),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', CustomerOpeningBalance::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $customerId = (int) $request->query('customer_id');
        $customer = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->with('customerGroup:id,name')->findOrFail($customerId);

        $statementType = (string) $request->query('statement_type', 'account_statement');
        $startDate = $request->query('start_date') ? (string) $request->query('start_date') : null;
        $endDate = $request->query('end_date') ? (string) $request->query('end_date') : null;
        $entryType = (string) $request->query('entry_type', 'all');
        $format = in_array($request->query('format'), ['csv', 'xlsx'], true) ? (string) $request->query('format') : 'csv';

        $statement = $this->statementService->generateCustomerStatement($businessId, $customer, $statementType, $startDate, $endDate, $entryType);

        return $this->statementService->exportStatement($statement, $format);
    }
}
