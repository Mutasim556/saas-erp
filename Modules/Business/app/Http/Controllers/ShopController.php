<?php

namespace Modules\Business\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Actions\CreateShopAction;
use Modules\Business\Enums\ShopStatus;
use Modules\Business\Http\Requests\StoreShopRequest;
use Modules\Business\Http\Requests\UpdateShopRequest;
use Modules\Business\Models\Business;
use Modules\Business\Models\Shop;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;

class ShopController extends Controller
{
    use AuthorizesRequests;

    public function index(Request $request, BusinessContextService $businessContext, ShopContextService $shopContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('viewAny', [Shop::class, $business]);

        $activeShop = $shopContext->resolve($request);
        $search = trim((string) $request->query('search', ''));
        $status = $request->query('status', '');
        $type = $request->query('type', '');

        $query = $business->shops()->orderByDesc('is_primary')->orderBy('name');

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

        $shops = $query->paginate(12)->withQueryString()->through(fn (Shop $shop) => [
            'id' => $shop->id,
            'name' => $shop->name,
            'name_bn' => $shop->name_bn,
            'code' => $shop->code,
            'slug' => $shop->slug,
            'type' => $shop->type->value,
            'phone' => $shop->phone,
            'email' => $shop->email,
            'division' => $shop->division,
            'district' => $shop->district,
            'logo_url' => $shop->logo ? Storage::disk('public')->url($shop->logo) : null,
            'is_primary' => $shop->is_primary,
            'status' => $shop->status->value,
            'is_current' => $activeShop?->id === $shop->id,
        ]);

        return Inertia::render('Business::Shops/Index', [
            'shops' => $shops,
            'filters' => [
                'search' => $search,
                'status' => $status,
                'type' => $type,
            ],
            'stats' => [
                'total' => $business->shops()->count(),
                'active' => $business->shops()->where('status', ShopStatus::Active->value)->count(),
                'inactive' => $business->shops()->where('status', ShopStatus::Inactive->value)->count(),
            ],
            'canCreate' => $request->user()->can('create', [Shop::class, $business]),
        ]);
    }

    public function create(Request $request, BusinessContextService $businessContext): Response
    {
        $business = $businessContext->resolve($request);
        $this->authorize('create', [Shop::class, $business]);

        return Inertia::render('Business::Shops/Create');
    }

    public function store(StoreShopRequest $request, BusinessContextService $businessContext, CreateShopAction $action): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $shop = $action->execute($request->user(), $business, $request->validated(), $request);

        return redirect()->route('business.shops.show', $shop)->with('success', 'Shop created successfully.');
    }

    public function show(Request $request, BusinessContextService $businessContext, Shop $shop): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);
        $this->authorize('view', $shop);

        return Inertia::render('Business::Shops/Show', [
            'shop' => [
                'id' => $shop->id,
                'name' => $shop->name,
                'name_bn' => $shop->name_bn,
                'code' => $shop->code,
                'slug' => $shop->slug,
                'type' => $shop->type->value,
                'phone' => $shop->phone,
                'email' => $shop->email,
                'logo_url' => $shop->logo ? Storage::disk('public')->url($shop->logo) : null,
                'address' => $shop->address,
                'division' => $shop->division,
                'district' => $shop->district,
                'upazila' => $shop->upazila,
                'postal_code' => $shop->postal_code,
                'is_primary' => $shop->is_primary,
                'status' => $shop->status->value,
                'opened_at' => $shop->opened_at?->format('Y-m-d'),
                'can_edit' => $request->user()->can('update', $shop),
            ],
        ]);
    }

    public function edit(Request $request, BusinessContextService $businessContext, Shop $shop): Response
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);
        $this->authorize('update', $shop);

        return Inertia::render('Business::Shops/Edit', [
            'shop' => [
                'id' => $shop->id,
                'name' => $shop->name,
                'name_bn' => $shop->name_bn,
                'code' => $shop->code,
                'type' => $shop->type->value,
                'phone' => $shop->phone,
                'email' => $shop->email,
                'address' => $shop->address,
                'division' => $shop->division,
                'district' => $shop->district,
                'upazila' => $shop->upazila,
                'postal_code' => $shop->postal_code,
                'opened_at' => $shop->opened_at?->format('Y-m-d'),
            ],
        ]);
    }

    public function update(UpdateShopRequest $request, BusinessContextService $businessContext, Shop $shop): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);

        $data = $request->safe()->except(['logo']);

        if ($request->hasFile('logo')) {
            if ($shop->logo) {
                Storage::disk('public')->delete($shop->logo);
            }
            $data['logo'] = $request->file('logo')->store("businesses/{$business->id}/shops/{$shop->id}/logos", 'public');
        }

        $shop->update($data);

        return redirect()->route('business.shops.show', $shop)->with('success', 'Shop updated successfully.');
    }

    public function updateStatus(Request $request, BusinessContextService $businessContext, ShopContextService $shopContext, Shop $shop): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);
        $this->authorize('updateStatus', $shop);

        $validated = $request->validate([
            'status' => ['required', Rule::enum(ShopStatus::class)],
        ]);

        $newStatus = ShopStatus::from($validated['status']);

        DB::transaction(function () use ($business, $shop, $newStatus) {
            $wasPrimary = $shop->is_primary;

            $shop->update([
                'status' => $newStatus,
                'is_primary' => $newStatus === ShopStatus::Active ? $shop->is_primary : false,
            ]);

            if ($wasPrimary && $newStatus !== ShopStatus::Active) {
                $replacement = $business->shops()
                    ->where('id', '!=', $shop->id)
                    ->active()
                    ->orderBy('id')
                    ->first();

                if ($replacement) {
                    $replacement->update(['is_primary' => true]);
                }
            }
        });

        if ($newStatus !== ShopStatus::Active && $request->session()->get(ShopContextService::SESSION_KEY) === $shop->id) {
            $shopContext->clear($request);
        }

        return back()->with('success', 'Shop status updated.');
    }

    public function setPrimary(Request $request, BusinessContextService $businessContext, Shop $shop): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);
        $this->authorize('setPrimary', $shop);

        DB::transaction(function () use ($business, $shop) {
            $business->shops()->where('is_primary', true)->update(['is_primary' => false]);
            $shop->update(['is_primary' => true]);
        });

        return back()->with('success', "{$shop->name} is now the primary shop.");
    }

    public function switch(Request $request, BusinessContextService $businessContext, ShopContextService $shopContext, Shop $shop): RedirectResponse
    {
        $business = $businessContext->resolve($request);
        $this->ensureSameBusiness($business, $shop);
        $this->authorize('switch', $shop);

        if (! $shopContext->switchTo($request, $business, $shop)) {
            abort(403, 'Unauthorized shop context.');
        }

        return back()->with('success', "Switched to {$shop->name}.");
    }

    private function ensureSameBusiness(Business $business, Shop $shop): void
    {
        if ($shop->business_id !== $business->id) {
            abort(403, 'Shop does not belong to the active business.');
        }
    }
}
