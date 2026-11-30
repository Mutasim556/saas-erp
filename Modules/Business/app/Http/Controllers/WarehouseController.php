<?php

namespace Modules\Business\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Actions\CreateWarehouseAction;
use Modules\Business\Enums\WarehouseStatus;
use Modules\Business\Enums\WarehouseType;
use Modules\Business\Http\Requests\StoreWarehouseRequest;
use Modules\Business\Http\Requests\UpdateWarehouseRequest;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Business\Services\BusinessContextService;

class WarehouseController extends Controller
{
    use AuthorizesRequests;

    public function index(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('viewAny', [Warehouse::class, $business]);

        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status', '');
        $type = $request->query('type', '');
        $shopId = $request->query('shop_id', '');

        $query = $business->warehouses()->with('shop')->orderByDesc('is_default')->orderBy('name');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhere('name_bn', 'like', "%{$search}%");
            });
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($type !== '') {
            $query->where('type', $type);
        }

        if ($shopId === 'independent') {
            $query->independent();
        } elseif ($shopId !== '') {
            $query->forShop((int) $shopId);
        }

        $warehouses = $query->paginate(12)->withQueryString()->through(fn (Warehouse $w) => [
            'id' => $w->id,
            'name' => $w->name,
            'name_bn' => $w->name_bn,
            'code' => $w->code,
            'type' => $w->type->value,
            'type_label' => $w->type->label(),
            'shop_id' => $w->shop_id,
            'shop_name' => $w->shop?->name,
            'phone' => $w->phone,
            'is_default' => $w->is_default,
            'is_sellable' => $w->is_sellable,
            'status' => $w->status->value,
        ]);

        return Inertia::render('Business::Warehouses/Index', [
            'warehouses' => $warehouses,
            'shops' => $business->shops()->orderBy('name')->get(['id', 'name', 'code']),
            'filters' => [
                'search' => $search,
                'status' => $status,
                'type' => $type,
                'shop_id' => $shopId,
            ],
            'stats' => [
                'total' => $business->warehouses()->count(),
                'active' => $business->warehouses()->where('status', WarehouseStatus::Active->value)->count(),
                'shop' => $business->warehouses()->whereNotNull('shop_id')->count(),
                'independent' => $business->warehouses()->whereNull('shop_id')->count(),
            ],
            'canCreate' => $request->user()->can('create', [Warehouse::class, $business]),
        ]);
    }

    public function create(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Warehouse::class, $business]);

        return Inertia::render('Business::Warehouses/Create', [
            'shops' => $business->shops()->active()->orderBy('name')->get(['id', 'name', 'code']),
        ]);
    }

    public function store(StoreWarehouseRequest $request, BusinessContextService $businessContext, CreateWarehouseAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $warehouse = $action->execute($request->user(), $business, $request->validated());

        return redirect()->route('business.warehouses.show', $warehouse)->with('success', 'Warehouse created successfully.');
    }

    public function show(Request $request, BusinessContextService $businessContext, Warehouse $warehouse): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $warehouse);
        $this->authorize('view', $warehouse);

        return Inertia::render('Business::Warehouses/Show', [
            'warehouse' => [
                'id' => $warehouse->id,
                'name' => $warehouse->name,
                'name_bn' => $warehouse->name_bn,
                'code' => $warehouse->code,
                'type' => $warehouse->type->value,
                'type_label' => $warehouse->type->label(),
                'shop_id' => $warehouse->shop_id,
                'shop_name' => $warehouse->shop?->name,
                'phone' => $warehouse->phone,
                'email' => $warehouse->email,
                'address' => $warehouse->address,
                'description' => $warehouse->description,
                'is_default' => $warehouse->is_default,
                'is_sellable' => $warehouse->is_sellable,
                'status' => $warehouse->status->value,
                'can_edit' => $request->user()->can('update', $warehouse),
            ],
        ]);
    }

    public function edit(Request $request, BusinessContextService $businessContext, Warehouse $warehouse): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $warehouse);
        $this->authorize('update', $warehouse);

        return Inertia::render('Business::Warehouses/Edit', [
            'warehouse' => [
                'id' => $warehouse->id,
                'name' => $warehouse->name,
                'name_bn' => $warehouse->name_bn,
                'code' => $warehouse->code,
                'type' => $warehouse->type->value,
                'phone' => $warehouse->phone,
                'email' => $warehouse->email,
                'address' => $warehouse->address,
                'description' => $warehouse->description,
                'is_sellable' => $warehouse->is_sellable,
            ],
        ]);
    }

    public function update(UpdateWarehouseRequest $request, BusinessContextService $businessContext, Warehouse $warehouse): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $warehouse);

        $data = $request->validated();
        $type = WarehouseType::from($data['type']);
        $data['is_sellable'] = $type->isEligibleForSale() ? (bool) ($data['is_sellable'] ?? $warehouse->is_sellable) : false;

        if (! $data['is_sellable'] && $warehouse->is_default) {
            $data['is_default'] = false;
        }

        $warehouse->update($data);

        return redirect()->route('business.warehouses.show', $warehouse)->with('success', 'Warehouse updated successfully.');
    }

    public function updateStatus(Request $request, BusinessContextService $businessContext, Warehouse $warehouse): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $warehouse);
        $this->authorize('updateStatus', $warehouse);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(WarehouseStatus::class)],
        ]);

        $newStatus = WarehouseStatus::from($validated['status']);

        DB::transaction(function () use ($warehouse, $newStatus) {
            $wasDefault = $warehouse->is_default;

            $warehouse->update([
                'status' => $newStatus,
                'is_default' => $newStatus === WarehouseStatus::Active ? $warehouse->is_default : false,
            ]);

            if ($wasDefault && $newStatus !== WarehouseStatus::Active && $warehouse->shop_id !== null) {
                $replacement = Warehouse::where('shop_id', $warehouse->shop_id)
                    ->where('id', '!=', $warehouse->id)
                    ->active()
                    ->sellable()
                    ->orderBy('id')
                    ->first();

                if ($replacement) {
                    $replacement->update(['is_default' => true]);
                }
            }
        });

        return back()->with('success', 'Warehouse status updated.');
    }

    public function setDefault(Request $request, BusinessContextService $businessContext, Warehouse $warehouse): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $warehouse);
        $this->authorize('setDefault', $warehouse);

        DB::transaction(function () use ($warehouse) {
            Warehouse::where('shop_id', $warehouse->shop_id)
                ->where('is_default', true)
                ->update(['is_default' => false]);

            $warehouse->update(['is_default' => true]);
        });

        return back()->with('success', "{$warehouse->name} is now the default warehouse.");
    }

    private function ensureSameBusiness(Business $business, Warehouse $warehouse): void
    {
        if ($warehouse->business_id !== $business->id) {
            abort(403, 'Warehouse does not belong to the active business.');
        }
    }
}
