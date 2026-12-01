<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Models\BusinessCreditSetting;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerCreditPolicy;
use Modules\Grocery\Models\CustomerCreditPolicyHistory;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Services\CustomerCreditControlService;
use Modules\Grocery\Services\CustomerCreditPolicyResolver;
use Modules\Grocery\Services\CustomerCreditValidationService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerCreditController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerCreditPolicyResolver $policyResolver,
        protected CustomerCreditValidationService $validationService,
        protected CustomerCreditControlService $controlService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;
        $canManage = Gate::allows('manage', CustomerCreditPolicy::class);

        $search = trim((string) $request->query('search', ''));
        $authFilter = (string) $request->query('authorization_status', 'all');
        $groupId = (string) $request->query('customer_group_id', 'all');

        $allCustomers = Customer::query()
            ->where('business_id', $businessId)
            ->where('is_walk_in', false)
            ->with(['customerGroup:id,name'])
            ->orderBy('name')
            ->get();

        $authorizedCount = 0;
        $suspendedCount = 0;
        $pendingCount = 0;
        $rows = [];

        foreach ($allCustomers as $c) {
            $policy = $this->policyResolver->resolve($c);
            $val = $this->validationService->validate($businessId, $c, '0', '0', '0');

            if ($policy['is_authorized']) {
                $authorizedCount++;
            }
            if ($policy['authorization_status'] === 'suspended') {
                $suspendedCount++;
            }
            if (in_array($policy['authorization_status'], ['requested', 'pending_approval'], true)) {
                $pendingCount++;
            }

            if ($search !== '') {
                $needle = strtolower($search);
                if (! str_contains(strtolower($c->name), $needle) && ! str_contains(strtolower($c->customer_code), $needle)) {
                    continue;
                }
            }

            if ($groupId !== '' && $groupId !== 'all' && (string) $c->customer_group_id !== $groupId) {
                continue;
            }

            if ($authFilter !== '' && $authFilter !== 'all' && $policy['authorization_status'] !== $authFilter) {
                continue;
            }

            $rows[] = [
                'id' => $c->id,
                'customer_code' => $c->customer_code,
                'name' => $c->name,
                'name_bn' => $c->name_bn,
                'group_name' => $c->customerGroup?->name,
                'authorization_status' => $policy['authorization_status'],
                'policy_source' => $policy['policy_source'],
                'credit_limit' => $policy['credit_limit'],
                'credit_period_days' => $policy['credit_period_days'],
                'current_exposure' => $val['current_exposure'],
                'available_unused_limit' => $val['available_unused_limit'],
                'utilization_percent' => $val['utilization_percent'],
                'overdue_count' => $val['overdue_count'],
                'is_initialized' => $val['is_initialized'],
            ];
        }

        $page = max(1, (int) $request->query('page', 1));
        $perPage = 20;
        $customers = new \Illuminate\Pagination\LengthAwarePaginator(
            array_slice($rows, ($page - 1) * $perPage, $perPage),
            count($rows),
            $perPage,
            $page,
            ['path' => $request->url(), 'query' => $request->query()],
        );

        $recentHistory = CustomerCreditPolicyHistory::query()
            ->where('business_id', $businessId)
            ->with(['customer:id,customer_code,name', 'actor:id,name'])
            ->latest('id')
            ->limit(25)
            ->get();

        return Inertia::render('Grocery::CustomerCreditLimits/Index', [
            'customers' => $customers,
            'allCustomers' => $allCustomers->map(fn (Customer $c) => ['id' => $c->id, 'customer_code' => $c->customer_code, 'name' => $c->name])->values(),
            'stats' => [
                'authorized' => $authorizedCount,
                'pending' => $pendingCount,
                'suspended' => $suspendedCount,
                'total_customers' => $allCustomers->count(),
            ],
            'groups' => CustomerGroup::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']),
            'businessSettings' => BusinessCreditSetting::query()->where('business_id', $businessId)->first(),
            'recentHistory' => $recentHistory,
            'filters' => [
                'search' => $search,
                'authorization_status' => $authFilter ?: 'all',
                'customer_group_id' => $groupId ?: 'all',
            ],
            'canManage' => $canManage,
        ]);
    }

    public function edit(Request $request, Customer $customer): Response
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $policy = CustomerCreditPolicy::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->first();

        $resolved = $this->policyResolver->resolve($customer);
        $validation = $this->validationService->validate($businessId, $customer, '0', '0', '0');
        $history = CustomerCreditPolicyHistory::query()
            ->where('business_id', $businessId)
            ->where('customer_id', $customer->id)
            ->with('actor:id,name')
            ->latest('id')
            ->limit(25)
            ->get();

        return Inertia::render('Grocery::CustomerCreditLimits/Edit', [
            'customer' => $customer->only(['id', 'customer_code', 'name', 'name_bn', 'is_walk_in']),
            'policy' => $policy,
            'resolved' => $resolved,
            'validation' => $validation,
            'history' => $history,
        ]);
    }

    public function update(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'authorization_status' => ['required', 'in:not_requested,requested,pending_approval,approved,rejected,suspended,revoked'],
            'credit_limit' => ['nullable', 'numeric', 'min:0'],
            'credit_period_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'warning_threshold_percent' => ['nullable', 'integer', 'min:1', 'max:100'],
            'overdue_policy' => ['nullable', 'in:block,block_after_grace,warn_only'],
            'grace_period_days' => ['nullable', 'integer', 'min:0', 'max:90'],
            'reason' => ['nullable', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $this->controlService->saveCustomerPolicy($customer, $request->user()->id, $validated);

        return redirect()
            ->route('grocery.customer-credit-limits.edit', $customer->id)
            ->with('success', "Credit policy updated for {$customer->name}.");
    }

    public function suspend(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
            'review_date' => ['nullable', 'date'],
        ]);

        $this->controlService->suspend($customer, $request->user()->id, $validated['reason'], $validated['review_date'] ?? null);

        return redirect()->back()->with('success', "Credit suspended for {$customer->name}.");
    }

    public function reinstate(Request $request, Customer $customer): RedirectResponse
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customer->business_id === $businessId, 404);

        $validated = $request->validate([
            'reason' => ['required', 'string', 'max:500'],
        ]);

        $this->controlService->reinstate($customer, $request->user()->id, $validated['reason']);

        return redirect()->back()->with('success', "Credit reinstated for {$customer->name}.");
    }

    public function updateBusinessSettings(Request $request): RedirectResponse
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'default_credit_limit' => ['nullable', 'numeric', 'min:0'],
            'default_credit_period_days' => ['required', 'integer', 'min:0', 'max:365'],
            'default_warning_threshold_percent' => ['required', 'integer', 'min:1', 'max:100'],
            'default_overdue_policy' => ['required', 'in:block,block_after_grace,warn_only'],
            'default_grace_period_days' => ['required', 'integer', 'min:0', 'max:90'],
        ]);

        $this->controlService->updateBusinessSettings($businessId, $request->user()->id, $validated);

        return redirect()->back()->with('success', 'Business default credit settings updated.');
    }

    public function creditCheck(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'customer_id' => ['required', 'integer'],
            'proposed_sale_amount' => ['required', 'numeric', 'min:0'],
            'immediate_payment' => ['nullable', 'numeric', 'min:0'],
            'applied_advance' => ['nullable', 'numeric', 'min:0'],
        ]);

        $customer = Customer::query()->where('business_id', $businessId)->findOrFail((int) $validated['customer_id']);

        $result = $this->validationService->validate(
            $businessId,
            $customer,
            (string) $validated['proposed_sale_amount'],
            (string) ($validated['immediate_payment'] ?? '0'),
            (string) ($validated['applied_advance'] ?? '0'),
        );

        return response()->json($result);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('manage', CustomerCreditPolicy::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $customers = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->orderBy('customer_code')->get();

        return response()->streamDownload(function () use ($customers, $businessId) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Customer Code', 'Name', 'Authorization', 'Policy Source', 'Credit Limit', 'Exposure', 'Unused Limit', 'Utilization %']);
            foreach ($customers as $c) {
                $val = $this->validationService->validate($businessId, $c, '0', '0', '0');
                fputcsv($handle, [
                    $c->customer_code,
                    $c->name,
                    $val['authorization_status'],
                    $val['policy_source'],
                    $val['credit_limit'],
                    $val['current_exposure'],
                    $val['available_unused_limit'],
                    $val['utilization_percent'],
                ]);
            }
            fclose($handle);
        }, 'customer-credit-limits-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
