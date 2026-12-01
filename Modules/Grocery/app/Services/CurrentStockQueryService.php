<?php

namespace Modules\Grocery\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\BatchStatus;
use Modules\Grocery\Models\BatchStockBalance;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockBalance;

class CurrentStockQueryService
{
    public const SCALE = 6;

    public function __construct(
        protected ExpiryTrackingService $expiryService,
    ) {}

    /**
     * Query current stock across authorized business, shop, or warehouse scope.
     *
     * @param  array<string, mixed>  $filters
     * @return array{items: Collection, stats: array<string, int>}
     */
    public function query(int $businessId, array $filters = []): array
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $shopId = isset($filters['shop_id']) && $filters['shop_id'] !== 'all' && $filters['shop_id'] !== ''
            ? (int) $filters['shop_id']
            : null;
        $warehouseId = isset($filters['warehouse_id']) && $filters['warehouse_id'] !== 'all' && $filters['warehouse_id'] !== ''
            ? (int) $filters['warehouse_id']
            : null;
        $stockStatus = (string) ($filters['stock_status'] ?? 'all');
        $today = $this->expiryService->getBusinessToday($businessId);

        $authorizedWarehouseIds = Warehouse::query()
            ->where('business_id', $businessId)
            ->when($shopId !== null, fn ($q) => $q->where('shop_id', $shopId))
            ->when($warehouseId !== null, fn ($q) => $q->where('id', $warehouseId))
            ->pluck('id')
            ->all();

        $variantQuery = ProductVariant::query()
            ->where('business_id', $businessId)
            ->where('status', 'active')
            ->with([
                'product:id,name,name_bn,code,category_id,brand_id',
                'product.category:id,name',
                'product.brand:id,name',
                'baseUnit:id,name,short_name',
                'variantUnits.unit:id,name,short_name',
            ])
            ->orderBy('sku');

        if ($search !== '') {
            $variantQuery->where(function ($q) use ($search) {
                $q->where('sku', 'like', "%{$search}%")
                    ->orWhere('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhereHas('product', fn ($p) => $p->where('name', 'like', "%{$search}%")
                        ->orWhere('name_bn', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%"));
            });
        }

        $variants = $variantQuery->get();

        $balancesByVariant = StockBalance::query()
            ->where('business_id', $businessId)
            ->whereIn('warehouse_id', $authorizedWarehouseIds ?: [0])
            ->get()
            ->groupBy('variant_id');

        $batchBalancesByVariant = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->whereIn('warehouse_id', $authorizedWarehouseIds ?: [0])
            ->where('quantity_on_hand', '>', 0)
            ->with('batch')
            ->get()
            ->groupBy('variant_id');

        $rows = $variants->map(function (ProductVariant $variant) use ($balancesByVariant, $batchBalancesByVariant, $today) {
            $variantBalances = $balancesByVariant->get($variant->id, collect());
            $isInitialized = $variantBalances->isNotEmpty();

            $physical = '0.000000';
            $lastMovementAt = null;
            foreach ($variantBalances as $bal) {
                $physical = bcadd($physical, (string) $bal->quantity_on_hand, self::SCALE);
                if ($bal->last_movement_at && ($lastMovementAt === null || $bal->last_movement_at->gt($lastMovementAt))) {
                    $lastMovementAt = $bal->last_movement_at;
                }
            }

            $batchBalances = $batchBalancesByVariant->get($variant->id, collect());
            $restricted = '0.000000';
            $expiredQty = '0.000000';
            $earliestExpiry = null;

            foreach ($batchBalances as $bb) {
                $batch = $bb->batch;
                if (! $batch) {
                    continue;
                }

                $eval = $this->expiryService->evaluateBatch($batch, $today);
                if ($batch->expiry_date && ($earliestExpiry === null || $batch->expiry_date->toDateString() < $earliestExpiry)) {
                    $earliestExpiry = $batch->expiry_date->toDateString();
                }

                if ($eval['status']->value === 'expired') {
                    $expiredQty = bcadd($expiredQty, (string) $bb->quantity_on_hand, self::SCALE);
                }

                // Union of blocked and expiry-ineligible: never deduct twice
                if ($batch->status !== BatchStatus::Active || ! $eval['is_eligible_for_sale']) {
                    $restricted = bcadd($restricted, (string) $bb->quantity_on_hand, self::SCALE);
                }
            }

            $eligible = bccomp($physical, $restricted, self::SCALE) >= 0
                ? bcsub($physical, $restricted, self::SCALE)
                : '0.000000';

            if (! $isInitialized) {
                $status = 'not_initialized';
                $statusLabel = 'Not Initialized';
            } elseif (bccomp($physical, '0', self::SCALE) <= 0) {
                $status = 'zero_stock';
                $statusLabel = 'Zero Recorded Stock';
            } elseif (bccomp($eligible, '0', self::SCALE) <= 0 && bccomp($restricted, '0', self::SCALE) > 0) {
                $status = 'fully_restricted';
                $statusLabel = 'Fully Restricted';
            } elseif (bccomp($restricted, '0', self::SCALE) > 0) {
                $status = 'restricted';
                $statusLabel = 'Restricted Stock';
            } else {
                $status = 'in_stock';
                $statusLabel = 'In Stock';
            }

            return [
                'variant_id' => $variant->id,
                'product_id' => $variant->product_id,
                'product_name' => $variant->product?->name ?? '—',
                'product_name_bn' => $variant->product?->name_bn ?? '',
                'product_code' => $variant->product?->code ?? '',
                'variant_name' => $variant->name,
                'sku' => $variant->sku,
                'category_name' => $variant->product?->category?->name ?? '—',
                'brand_name' => $variant->product?->brand?->name ?? '—',
                'base_unit' => $variant->baseUnit?->short_name ?? '',
                'physical_quantity' => $physical,
                'eligible_quantity' => $eligible,
                'restricted_quantity' => $restricted,
                'expired_quantity' => $expiredQty,
                'is_initialized' => $isInitialized,
                'stock_status' => $status,
                'stock_status_label' => $statusLabel,
                'batch_count' => $batchBalances->pluck('batch_id')->unique()->count(),
                'earliest_expiry' => $earliestExpiry,
                'last_movement_at' => $lastMovementAt?->toIso8601String(),
            ];
        });

        $stats = [
            'total_variants' => $rows->count(),
            'in_stock' => $rows->where('stock_status', 'in_stock')->count(),
            'zero_stock' => $rows->where('stock_status', 'zero_stock')->count(),
            'not_initialized' => $rows->where('stock_status', 'not_initialized')->count(),
            'restricted' => $rows->whereIn('stock_status', ['restricted', 'fully_restricted'])->count(),
            'with_expired' => $rows->filter(fn ($r) => bccomp($r['expired_quantity'], '0', self::SCALE) > 0)->count(),
        ];

        if ($stockStatus !== '' && $stockStatus !== 'all') {
            $rows = $rows->where('stock_status', $stockStatus)->values();
        }

        return [
            'items' => $rows->values(),
            'stats' => $stats,
        ];
    }

    /**
     * Get detailed location and batch breakdown for a single variant.
     *
     * @return array<string, mixed>
     */
    public function detail(int $businessId, ProductVariant $variant): array
    {
        $variant->load(['product.category', 'product.brand', 'baseUnit', 'variantUnits.unit']);
        $today = $this->expiryService->getBusinessToday($businessId);

        $locationBalances = StockBalance::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variant->id)
            ->with(['warehouse.shop:id,name'])
            ->get()
            ->map(fn (StockBalance $b) => [
                'warehouse_id' => $b->warehouse_id,
                'warehouse_name' => $b->warehouse?->name ?? '—',
                'warehouse_code' => $b->warehouse?->code ?? '',
                'shop_name' => $b->warehouse?->shop?->name ?? 'Central Warehouse',
                'quantity_on_hand' => (string) $b->quantity_on_hand,
                'last_movement_at' => $b->last_movement_at?->toIso8601String(),
            ]);

        $batchBalances = BatchStockBalance::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variant->id)
            ->where('quantity_on_hand', '>', 0)
            ->with(['batch', 'warehouse:id,name'])
            ->get()
            ->map(function (BatchStockBalance $bb) use ($today) {
                $eval = $this->expiryService->evaluateBatch($bb->batch, $today);

                return [
                    'batch_id' => $bb->batch_id,
                    'batch_code' => $bb->batch->batch_code,
                    'manufacturer_batch_number' => $bb->batch->manufacturer_batch_number,
                    'warehouse_name' => $bb->warehouse?->name ?? '—',
                    'quantity_on_hand' => (string) $bb->quantity_on_hand,
                    'batch_status' => $bb->batch->status->value,
                    'expiry_date' => $bb->batch->expiry_date?->toDateString(),
                    'expiry_status' => $eval['status']->label(),
                    'remaining_days' => $eval['remaining_days'],
                    'is_eligible_for_sale' => $eval['is_eligible_for_sale'],
                ];
            });

        return [
            'variant' => [
                'id' => $variant->id,
                'name' => $variant->name,
                'sku' => $variant->sku,
                'product_name' => $variant->product?->name ?? '—',
                'product_name_bn' => $variant->product?->name_bn ?? '',
                'base_unit' => $variant->baseUnit?->short_name ?? '',
                'track_batches' => (bool) $variant->track_batches,
                'track_expiry' => (bool) $variant->track_expiry,
            ],
            'locations' => $locationBalances,
            'batches' => $batchBalances,
        ];
    }
}
