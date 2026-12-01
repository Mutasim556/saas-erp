<?php

namespace Modules\Grocery\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Modules\Business\Models\Business;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Enums\StockMovementType;
use Modules\Grocery\Models\ProductVariant;
use Modules\Grocery\Models\StockMovement;
use Modules\Grocery\Models\StockMovementBatchAllocation;

class StockLedgerQueryService
{
    public const SCALE = 6;

    public const DEFAULT_TIMEZONE = 'Asia/Dhaka';

    /**
     * Build a complete stock ledger statement for a compatible inventory scope.
     *
     * @param  array<string, mixed>  $filters
     * @return array<string, mixed>
     */
    public function query(int $businessId, array $filters = []): array
    {
        $variantId = isset($filters['variant_id']) && $filters['variant_id'] !== '' ? (int) $filters['variant_id'] : null;
        $shopId = isset($filters['shop_id']) && $filters['shop_id'] !== 'all' && $filters['shop_id'] !== '' ? (int) $filters['shop_id'] : null;
        $warehouseId = isset($filters['warehouse_id']) && $filters['warehouse_id'] !== 'all' && $filters['warehouse_id'] !== '' ? (int) $filters['warehouse_id'] : null;
        $batchId = isset($filters['batch_id']) && $filters['batch_id'] !== 'all' && $filters['batch_id'] !== '' ? (int) $filters['batch_id'] : null;
        $dateBasis = ($filters['date_basis'] ?? 'occurred_at') === 'created_at' ? 'created_at' : 'occurred_at';
        $movementType = (string) ($filters['movement_type'] ?? 'all');
        $direction = (string) ($filters['direction'] ?? 'all');

        $timezone = Business::query()->where('id', $businessId)->value('timezone') ?: self::DEFAULT_TIMEZONE;
        $dateFrom = ! empty($filters['date_from'])
            ? CarbonImmutable::parse((string) $filters['date_from'], $timezone)->startOfDay()
            : CarbonImmutable::now($timezone)->subDays(30)->startOfDay();
        $dateTo = ! empty($filters['date_to'])
            ? CarbonImmutable::parse((string) $filters['date_to'], $timezone)->addDay()->startOfDay()
            : CarbonImmutable::now($timezone)->addDay()->startOfDay();

        $startUtc = $dateFrom->setTimezone('UTC');
        $endUtc = $dateTo->setTimezone('UTC');

        if (! $variantId) {
            return [
                'opening_balance' => '0.000000',
                'total_in' => '0.000000',
                'total_out' => '0.000000',
                'closing_balance' => '0.000000',
                'rows' => collect(),
                'date_from' => $dateFrom->toDateString(),
                'date_to' => $dateTo->subDay()->toDateString(),
                'date_basis' => $dateBasis,
            ];
        }

        $authorizedWarehouseIds = Warehouse::query()
            ->where('business_id', $businessId)
            ->when($shopId !== null, fn ($q) => $q->where('shop_id', $shopId))
            ->when($warehouseId !== null, fn ($q) => $q->where('id', $warehouseId))
            ->pluck('id')
            ->all();

        $baseQuery = StockMovement::query()
            ->where('business_id', $businessId)
            ->where('variant_id', $variantId)
            ->whereIn('warehouse_id', $authorizedWarehouseIds ?: [0]);

        if ($batchId !== null) {
            $baseQuery->whereHas('batchAllocations', fn ($q) => $q->where('batch_id', $batchId));
        }

        // Opening balance: all movements strictly before startUtc
        $priorMovements = (clone $baseQuery)
            ->where($dateBasis, '<', $startUtc)
            ->with($batchId !== null ? ['batchAllocations' => fn ($q) => $q->where('batch_id', $batchId)] : [])
            ->get();

        $openingBalance = '0.000000';
        foreach ($priorMovements as $m) {
            $qty = $this->resolveEffectiveQuantity($m, $batchId);
            $openingBalance = $m->direction === 'in'
                ? bcadd($openingBalance, $qty, self::SCALE)
                : bcsub($openingBalance, $qty, self::SCALE);
        }

        // Period movements
        $periodMovements = (clone $baseQuery)
            ->where($dateBasis, '>=', $startUtc)
            ->where($dateBasis, '<', $endUtc)
            ->with([
                'warehouse:id,name,code',
                'unit:id,short_name',
                'creator:id,name',
                'batchAllocations' => fn ($q) => $batchId !== null ? $q->where('batch_id', $batchId) : $q,
            ])
            ->orderBy($dateBasis)
            ->orderBy('id')
            ->get();

        $running = $openingBalance;
        $totalIn = '0.000000';
        $totalOut = '0.000000';

        $allRows = $periodMovements->map(function (StockMovement $m) use (&$running, &$totalIn, &$totalOut, $batchId) {
            $qty = $this->resolveEffectiveQuantity($m, $batchId);
            $inQty = '0.000000';
            $outQty = '0.000000';

            if ($m->direction === 'in') {
                $inQty = $qty;
                $totalIn = bcadd($totalIn, $qty, self::SCALE);
                $running = bcadd($running, $qty, self::SCALE);
            } else {
                $outQty = $qty;
                $totalOut = bcadd($totalOut, $qty, self::SCALE);
                $running = bcsub($running, $qty, self::SCALE);
            }

            return [
                'id' => $m->id,
                'occurred_at' => $m->occurred_at?->toIso8601String(),
                'created_at' => $m->created_at?->toIso8601String(),
                'movement_type' => $m->movement_type instanceof StockMovementType ? $m->movement_type->value : (string) $m->movement_type,
                'movement_type_label' => $m->movement_type instanceof StockMovementType ? $m->movement_type->label() : (string) $m->movement_type,
                'direction' => (string) $m->direction,
                'warehouse_name' => $m->warehouse?->name ?? '—',
                'quantity' => (string) $m->quantity,
                'unit_short_name' => $m->unit?->short_name ?? '',
                'stock_in' => $inQty,
                'stock_out' => $outQty,
                'running_balance' => $running,
                'source_type' => $m->source_type,
                'source_id' => $m->source_id,
                'source_url' => $this->resolveSourceUrl($m->source_type, $m->source_id),
                'actor_name' => $m->creator?->name ?? 'System',
                'notes' => $m->notes,
            ];
        });

        $closingBalance = bcsub(bcadd($openingBalance, $totalIn, self::SCALE), $totalOut, self::SCALE);

        // Display-only filters preserve authoritative running balances
        $filteredRows = $allRows;
        if ($movementType !== '' && $movementType !== 'all') {
            $filteredRows = $filteredRows->where('movement_type', $movementType)->values();
        }
        if ($direction !== '' && $direction !== 'all') {
            $filteredRows = $filteredRows->where('direction', $direction)->values();
        }

        return [
            'opening_balance' => $openingBalance,
            'total_in' => $totalIn,
            'total_out' => $totalOut,
            'closing_balance' => $closingBalance,
            'rows' => $filteredRows->values(),
            'date_from' => $dateFrom->toDateString(),
            'date_to' => $dateTo->subDay()->toDateString(),
            'date_basis' => $dateBasis,
        ];
    }

    protected function resolveEffectiveQuantity(StockMovement $movement, ?int $batchId): string
    {
        if ($batchId === null) {
            return (string) $movement->base_quantity;
        }

        $sum = '0.000000';
        foreach ($movement->batchAllocations as $alloc) {
            if ((int) $alloc->batch_id === $batchId) {
                $sum = bcadd($sum, (string) $alloc->base_quantity, self::SCALE);
            }
        }

        return $sum;
    }

    protected function resolveSourceUrl(?string $sourceType, ?int $sourceId): ?string
    {
        if (! $sourceType || ! $sourceId) {
            return null;
        }

        return match ($sourceType) {
            'opening_stock' => "/grocery/opening-stock/{$sourceId}",
            default => null,
        };
    }
}
