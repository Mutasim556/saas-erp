<?php

namespace Modules\Grocery\Http\Controllers;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Modules\Business\Services\BusinessContextService;
use Modules\Business\Services\ShopContextService;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Services\PosWorkspaceService;

class PosController extends Controller
{
    public function __construct(
        protected BusinessContextService $businessContext,
        protected ShopContextService $shopContext,
        protected PosWorkspaceService $posService,
    ) {}

    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customer = $customerId
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($customerId)
            : Customer::query()->where('business_id', $business->id)->where('is_walk_in', true)->first();

        $categoryId = $request->query('category_id') ? (int) $request->query('category_id') : null;
        $search = trim((string) $request->query('search', ''));
        $page = max(1, (int) $request->query('page', 1));

        $catalog = $this->posService->getCatalog(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $categoryId,
            $search ?: null,
            24,
            $page,
        );

        return Inertia::render('Grocery::Pos/Index', [
            'business' => ['id' => $business->id, 'name' => $business->name],
            'shop' => $shop ? ['id' => $shop->id, 'name' => $shop->name, 'code' => $shop->code] : null,
            'warehouse' => $warehouse ? ['id' => $warehouse->id, 'name' => $warehouse->name, 'code' => $warehouse->code] : null,
            'operator' => ['id' => $request->user()->id, 'name' => $request->user()->name],
            'categories' => $this->posService->getCategories($business->id),
            'customers' => $this->posService->getCustomers($business->id),
            'selectedCustomerId' => $customer?->id ? (string) $customer->id : '',
            'catalog' => $catalog,
            'filters' => [
                'category_id' => $categoryId ? (string) $categoryId : 'all',
                'search' => $search,
            ],
        ]);
    }

    public function catalog(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Product::class);

        $business = $this->businessContext->resolve($request);
        $shop = $this->shopContext->resolve($request, $business);
        $warehouse = $this->posService->resolveSellingWarehouse($business->id, $shop);

        $customerId = $request->query('customer_id') ? (int) $request->query('customer_id') : null;
        $customer = $customerId
            ? Customer::query()->where('business_id', $business->id)->with('customerGroup')->find($customerId)
            : null;

        $categoryId = $request->query('category_id') && $request->query('category_id') !== 'all'
            ? (int) $request->query('category_id')
            : null;
        $search = trim((string) $request->query('search', ''));
        $page = max(1, (int) $request->query('page', 1));

        return response()->json($this->posService->getCatalog(
            $business->id,
            $shop,
            $warehouse,
            $customer,
            $categoryId,
            $search ?: null,
            24,
            $page,
        ));
    }
}
