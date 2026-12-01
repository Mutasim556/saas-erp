<?php

namespace Modules\Grocery\Services;

use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;

class PosWorkspaceService
{
    public function __construct(
        protected CustomerGroupPricingService $pricingService,
    ) {}

    public function resolveSellingWarehouse(int $businessId, ?Shop $shop): ?Warehouse
    {
        if (! $shop) {
            return null;
        }

        return Warehouse::query()
            ->where('business_id', $businessId)
            ->where('shop_id', $shop->id)
            ->where('status', 'active')
            ->whereNotIn('type', ['damaged', 'quarantine'])
            ->orderBy('id')
            ->first();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getCategories(int $businessId): array
    {
        return Category::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'name_bn', 'code'])
            ->toArray();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public function getCustomers(int $businessId): array
    {
        return Customer::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with('customerGroup:id,name,pricing_preference')
            ->orderByDesc('is_walk_in')
            ->orderBy('name')
            ->limit(100)
            ->get(['id', 'customer_code', 'name', 'name_bn', 'is_walk_in', 'pricing_preference', 'customer_group_id'])
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'customer_code' => $c->customer_code,
                'name' => $c->name,
                'name_bn' => $c->name_bn,
                'is_walk_in' => (bool) $c->is_walk_in,
                'pricing_preference' => $c->is_walk_in ? 'retail' : ($c->pricing_preference ?? 'retail'),
                'group_name' => $c->customerGroup?->name,
            ])
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function getCatalog(
        int $businessId,
        ?Shop $shop,
        ?Warehouse $warehouse,
        ?Customer $customer = null,
        ?int $categoryId = null,
        ?string $search = null,
        int $perPage = 24,
        int $page = 1,
    ): array {
        $query = ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->whereHas('product', function ($pq) use ($categoryId) {
                $pq->where('status', 'active');
                if ($categoryId) {
                    $pq->where('category_id', $categoryId);
                }
            })
            ->with([
                'product:id,name,name_bn,code,category_id,brand_id,product_type',
                'product.category:id,name,name_bn',
                'baseUnit:id,name,short_name',
            ])
            ->orderBy('name');

        if ($search !== null && $search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhereHas('product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"));
            });
        }

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);
        $variantIds = $paginator->getCollection()->pluck('id')->all();

        $stockByVariant = $warehouse && ! empty($variantIds)
            ? StockBalance::query()
                ->where('business_id', $businessId)
                ->where('warehouse_id', $warehouse->id)
                ->whereIn('variant_id', $variantIds)
                ->get()
                ->keyBy('variant_id')
            : collect();

        $paginator->through(function (ProductVariant $variant) use ($businessId, $shop, $customer, $stockByVariant) {
            $priceInfo = $this->pricingService->resolvePrice(
                $businessId,
                $variant->id,
                $customer,
                null,
                $shop?->id,
            );

            $stock = $stockByVariant->get($variant->id);
            $availableQty = $stock ? (string) $stock->available_quantity : '0.000000';
            $onHandQty = $stock ? (string) $stock->on_hand_quantity : '0.000000';

            return [
                'id' => $variant->id,
                'product_id' => $variant->product_id,
                'sku' => $variant->sku,
                'name' => $variant->product?->name ?? $variant->name,
                'name_bn' => $variant->product?->name_bn,
                'variant_name' => $variant->name,
                'product_type' => $variant->product?->product_type ?? 'loose',
                'category_name' => $variant->product?->category?->name,
                'unit_short_name' => $variant->baseUnit?->short_name ?? 'pcs',
                'image_path' => null,
                'resolved_price' => $priceInfo['resolved_price'],
                'resolved_tier' => $priceInfo['resolved_tier'],
                'price_status' => $priceInfo['status'],
                'available_quantity' => $availableQty,
                'on_hand_quantity' => $onHandQty,
                'stock_initialized' => $stock !== null,
            ];
        });

        return $paginator->toArray();
    }
}
