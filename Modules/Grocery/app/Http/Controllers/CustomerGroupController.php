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
use Modules\Business\Services\BusinessContextService;
use Modules\Grocery\Http\Requests\StoreCustomerGroupRequest;
use Modules\Grocery\Http\Requests\UpdateCustomerGroupRequest;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Services\CustomerGroupPricingService;
use Modules\Grocery\Services\CustomerGroupService;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomerGroupController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected CustomerGroupService $groupService,
        protected CustomerGroupPricingService $pricingService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', CustomerGroup::class);

        $businessId = $this->businessContext->resolve($request)->id;
        $canManage = Gate::allows('create', CustomerGroup::class);

        $search = trim((string) $request->query('search', ''));
        $status = (string) $request->query('status', 'all');
        $pricing = (string) $request->query('pricing_preference', 'all');
        $sort = (string) $request->query('sort', 'order');

        $query = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->withCount('customers');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%")
                    ->orWhere('group_code', 'like', "%{$search}%");
            });
        }

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($pricing !== '' && $pricing !== 'all') {
            $query->where('pricing_preference', $pricing);
        }

        match ($sort) {
            'name_asc' => $query->orderBy('name'),
            'members_desc' => $query->orderByDesc('customers_count'),
            default => $query->orderBy('display_order')->orderBy('id'),
        };

        $groups = $query->paginate(20)->withQueryString();

        $allGroups = CustomerGroup::query()->where('business_id', $businessId);
        $assignedCount = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->whereNotNull('customer_group_id')->count();
        $unassignedCount = Customer::query()->where('business_id', $businessId)->where('is_walk_in', false)->whereNull('customer_group_id')->count();

        $stats = [
            'total' => (clone $allGroups)->count(),
            'active' => (clone $allGroups)->where('status', 'active')->count(),
            'assigned_customers' => $assignedCount,
            'unassigned_customers' => $unassignedCount,
            'retail_groups' => (clone $allGroups)->where('pricing_preference', 'retail')->count(),
            'wholesale_groups' => (clone $allGroups)->where('pricing_preference', 'wholesale')->count(),
        ];

        return Inertia::render('Grocery::CustomerGroups/Index', [
            'groups' => $groups,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'status' => $status ?: 'all',
                'pricing_preference' => $pricing ?: 'all',
                'sort' => $sort ?: 'order',
            ],
            'canManage' => $canManage,
        ]);
    }

    public function create(Request $request): Response
    {
        Gate::authorize('create', CustomerGroup::class);
        $businessId = $this->businessContext->resolve($request)->id;

        return Inertia::render('Grocery::CustomerGroups/Create', [
            'nextCode' => $this->groupService->previewNextGroupCode($businessId),
            'approvedIcons' => CustomerGroupService::APPROVED_ICONS,
            'approvedColors' => CustomerGroupService::APPROVED_COLORS,
        ]);
    }

    public function store(StoreCustomerGroupRequest $request): RedirectResponse
    {
        $businessId = $this->businessContext->resolve($request)->id;
        $group = $this->groupService->createGroup($businessId, $request->user()->id, $request->validated());

        return redirect()
            ->route('grocery.customer-groups.show', $group->id)
            ->with('success', "Customer group {$group->group_code} created.");
    }

    public function show(Request $request, CustomerGroup $customerGroup): Response
    {
        Gate::authorize('view', $customerGroup);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId, 404);

        $customerGroup->loadCount('customers');

        $members = Customer::query()
            ->where('business_id', $businessId)
            ->where('customer_group_id', $customerGroup->id)
            ->orderBy('name')
            ->get(['id', 'customer_code', 'name', 'name_bn', 'identity_type', 'pricing_preference', 'status', 'is_walk_in']);

        $availableCustomers = Customer::query()
            ->where('business_id', $businessId)
            ->where(fn ($q) => $q->whereNull('customer_group_id')->orWhere('customer_group_id', '!=', $customerGroup->id))
            ->where('status', 'active')
            ->orderBy('name')
            ->get(['id', 'customer_code', 'name', 'is_walk_in']);

        $history = $customerGroup->membershipHistory()
            ->with(['customer:id,customer_code,name', 'fromGroup:id,name', 'toGroup:id,name', 'actor:id,name'])
            ->limit(50)
            ->get();

        $variants = ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with('product:id,name')
            ->orderBy('sku')
            ->limit(100)
            ->get(['id', 'product_id', 'name', 'sku']);

        $shops = Shop::query()->where('business_id', $businessId)->orderBy('name')->get(['id', 'name']);

        return Inertia::render('Grocery::CustomerGroups/Show', [
            'group' => $customerGroup,
            'members' => $members,
            'availableCustomers' => $availableCustomers,
            'history' => $history,
            'variants' => $variants,
            'shops' => $shops,
            'canManage' => Gate::allows('update', $customerGroup),
        ]);
    }

    public function edit(Request $request, CustomerGroup $customerGroup): Response
    {
        Gate::authorize('update', $customerGroup);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId, 404);

        return Inertia::render('Grocery::CustomerGroups/Edit', [
            'group' => $customerGroup,
            'approvedIcons' => CustomerGroupService::APPROVED_ICONS,
            'approvedColors' => CustomerGroupService::APPROVED_COLORS,
        ]);
    }

    public function update(UpdateCustomerGroupRequest $request, CustomerGroup $customerGroup): RedirectResponse
    {
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId, 404);

        $this->groupService->updateGroup($customerGroup, $request->user()->id, $request->validated());

        return redirect()
            ->route('grocery.customer-groups.show', $customerGroup->id)
            ->with('success', "Customer group {$customerGroup->group_code} updated.");
    }

    public function updateStatus(Request $request, CustomerGroup $customerGroup): RedirectResponse
    {
        Gate::authorize('update', $customerGroup);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId, 404);

        $validated = $request->validate(['status' => ['required', 'in:active,inactive,archived']]);
        $this->groupService->updateStatus($customerGroup, $request->user()->id, $validated['status']);

        return redirect()->back()->with('success', 'Group status updated.');
    }

    public function importTemplates(Request $request): RedirectResponse
    {
        Gate::authorize('create', CustomerGroup::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $created = $this->groupService->seedTemplates($businessId, $request->user()->id);

        return redirect()->back()->with('success', "{$created} customer group templates imported.");
    }

    public function bulkAssign(Request $request, CustomerGroup $customerGroup): RedirectResponse
    {
        Gate::authorize('update', $customerGroup);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId, 404);

        $validated = $request->validate([
            'customer_ids' => ['required', 'array', 'min:1'],
            'customer_ids.*' => ['integer'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $count = $this->groupService->bulkAssign(
            $businessId,
            $customerGroup,
            $validated['customer_ids'],
            $request->user()->id,
            $validated['reason'] ?? null,
        );

        return redirect()->back()->with('success', "{$count} customer(s) assigned to {$customerGroup->name}.");
    }

    public function removeMember(Request $request, CustomerGroup $customerGroup, Customer $customer): RedirectResponse
    {
        Gate::authorize('update', $customerGroup);
        $businessId = $this->businessContext->resolve($request)->id;
        abort_unless((int) $customerGroup->business_id === $businessId && (int) $customer->business_id === $businessId, 404);

        $this->groupService->assignCustomer($customer, null, $request->user()->id, 'Removed from group');

        return redirect()->back()->with('success', "{$customer->name} removed from {$customerGroup->name}.");
    }

    public function pricingPreview(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', CustomerGroup::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $validated = $request->validate([
            'variant_id' => ['required', 'integer'],
            'customer_id' => ['nullable', 'integer'],
            'customer_group_id' => ['nullable', 'integer'],
            'shop_id' => ['nullable', 'integer'],
            'quantity' => ['nullable', 'numeric', 'gt:0'],
        ]);

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->where('business_id', $businessId)->with('customerGroup')->findOrFail($validated['customer_id'])
            : null;

        $group = ! empty($validated['customer_group_id'])
            ? CustomerGroup::query()->where('business_id', $businessId)->findOrFail($validated['customer_group_id'])
            : null;

        $result = $this->pricingService->resolvePrice(
            $businessId,
            (int) $validated['variant_id'],
            $customer,
            $group,
            ! empty($validated['shop_id']) ? (int) $validated['shop_id'] : null,
            null,
            (string) ($validated['quantity'] ?? '1'),
        );

        return response()->json($result);
    }

    public function export(Request $request): StreamedResponse
    {
        Gate::authorize('create', CustomerGroup::class);
        $businessId = $this->businessContext->resolve($request)->id;

        $groups = CustomerGroup::query()
            ->where('business_id', $businessId)
            ->withCount('customers')
            ->orderBy('display_order')
            ->get();

        return response()->streamDownload(function () use ($groups) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));
            fputcsv($handle, ['Code', 'Name', 'Bangla Name', 'Pricing Preference', 'Credit Preference', 'Default', 'Members', 'Status']);
            foreach ($groups as $g) {
                fputcsv($handle, [
                    $g->group_code,
                    $g->name,
                    $g->name_bn ?? '',
                    $g->pricing_preference,
                    $g->credit_preference,
                    $g->is_default ? 'Yes' : 'No',
                    $g->customers_count,
                    $g->status,
                ]);
            }
            fclose($handle);
        }, 'customer-groups-'.now()->toDateString().'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
