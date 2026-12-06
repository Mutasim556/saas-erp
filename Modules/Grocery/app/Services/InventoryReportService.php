<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\Product;

class InventoryReportService
{
    public function normalizeFilters(array $input): array
    {
        $preset = (string) ($input['preset'] ?? 'this_month');
        $now = Carbon::now('Asia/Dhaka');

        [$defaultFrom, $defaultTo] = match ($preset) {
            'today' => [$now->copy()->startOfDay(), $now->copy()->endOfDay()],
            'yesterday' => [$now->copy()->subDay()->startOfDay(), $now->copy()->subDay()->endOfDay()],
            'last_7_days' => [$now->copy()->subDays(6)->startOfDay(), $now->copy()->endOfDay()],
            'last_30_days' => [$now->copy()->subDays(29)->startOfDay(), $now->copy()->endOfDay()],
            'last_month' => [$now->copy()->subMonthNoOverflow()->startOfMonth(), $now->copy()->subMonthNoOverflow()->endOfMonth()],
            'this_quarter' => [$now->copy()->firstOfQuarter(), $now->copy()->lastOfQuarter()],
            'this_year' => [$now->copy()->startOfYear(), $now->copy()->endOfYear()],
            default => [$now->copy()->startOfMonth(), $now->copy()->endOfDay()],
        };

        $fromDate = ! empty($input['from_date'])
            ? Carbon::parse((string) $input['from_date'], 'Asia/Dhaka')->toDateString()
            : $defaultFrom->toDateString();
        $toDate = ! empty($input['to_date'])
            ? Carbon::parse((string) $input['to_date'], 'Asia/Dhaka')->toDateString()
            : $defaultTo->toDateString();

        if ($fromDate > $toDate) {
            [$fromDate, $toDate] = [$toDate, $fromDate];
        }

        return [
            'basis' => in_array($input['basis'] ?? 'as_of', ['as_of', 'period'], true) ? (string) ($input['basis'] ?? 'as_of') : 'as_of',
            'preset' => $preset,
            'from_date' => $fromDate,
            'to_date' => $toDate,
            'warehouse_id' => ! empty($input['warehouse_id']) ? (int) $input['warehouse_id'] : null,
            'category_id' => ! empty($input['category_id']) ? (int) $input['category_id'] : null,
            'product_id' => ! empty($input['product_id']) ? (int) $input['product_id'] : null,
            'search' => trim((string) ($input['search'] ?? '')),
        ];
    }

    public function filterOptions(int $businessId): array
    {
        return [
            'warehouses' => Warehouse::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($w) => ['value' => (string) $w->id, 'label' => $w->name])
                ->values(),
            'categories' => Category::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($c) => ['value' => (string) $c->id, 'label' => $c->name])
                ->values(),
            'products' => Product::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name'])
                ->map(fn ($p) => ['value' => (string) $p->id, 'label' => $p->name])
                ->values(),
        ];
    }

    public function overview(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $valAgg = DB::table('grocery_inventory_valuation_balances as ivb')
            ->where('ivb.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('ivb.warehouse_id', $v))
            ->selectRaw('
                COALESCE(SUM(ivb.known_inventory_value), 0) as total_carrying_value,
                COUNT(*) as valued_pools,
                SUM(CASE WHEN ivb.unresolved_cost_quantity > 0 THEN 1 ELSE 0 END) as unknown_cost_pools
            ')
            ->first();

        $stockAgg = DB::table('grocery_stock_balances as sb')
            ->where('sb.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('sb.warehouse_id', $v))
            ->selectRaw('
                COUNT(DISTINCT sb.variant_id) as initialized_variants,
                SUM(CASE WHEN sb.quantity_on_hand <= 0 THEN 1 ELSE 0 END) as out_of_stock_variants,
                SUM(CASE WHEN sb.quantity_on_hand > 0 AND sb.quantity_on_hand <= 10 THEN 1 ELSE 0 END) as low_stock_variants
            ')
            ->first();

        $activeVariants = DB::table('grocery_product_variants as pv')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->where('p.business_id', $businessId)
            ->count();

        $expiringBatches = DB::table('grocery_batches')
            ->where('business_id', $businessId)
            ->whereNotNull('expiry_date')
            ->whereBetween(DB::raw('DATE(expiry_date)'), [now('Asia/Dhaka')->toDateString(), now('Asia/Dhaka')->addDays(30)->toDateString()])
            ->count();

        $totalValue = round((float) ($valAgg->total_carrying_value ?? 0), 2);
        $initialized = (int) ($stockAgg->initialized_variants ?? 0);

        return [
            'kpis' => [
                'carrying_value' => $canViewCost ? $totalValue : null,
                'saleable_value' => $canViewCost ? $totalValue : null,
                'initialized_variants' => $initialized,
                'low_stock_variants' => (int) ($stockAgg->low_stock_variants ?? 0),
                'out_of_stock_variants' => (int) ($stockAgg->out_of_stock_variants ?? 0),
                'restricted_value' => $canViewCost ? 0.00 : null,
            ],
            'secondary' => [
                'active_catalog_variants' => $activeVariants,
                'uninitialized_variants' => max(0, $activeVariants - $initialized),
                'expiring_batches' => $expiringBatches,
                'unknown_cost_pools' => (int) ($valAgg->unknown_cost_pools ?? 0),
                'valued_pools' => (int) ($valAgg->valued_pools ?? 0),
            ],
            'recent_movements' => $this->movements($businessId, $filters, 8, $canViewCost)->items(),
            'warehouse_summary' => $this->warehouses($businessId, $filters, $canViewCost),
        ];
    }

    public function stockPosition(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_stock_balances as sb')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'sb.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sb.warehouse_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'sb.base_unit_id')
            ->leftJoin('grocery_inventory_valuation_balances as ivb', function ($join) {
                $join->on('ivb.variant_id', '=', 'sb.variant_id')
                    ->on('ivb.warehouse_id', '=', 'sb.warehouse_id');
            })
            ->where('sb.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('sb.warehouse_id', $v))
            ->when($filters['category_id'], fn ($q, $v) => $q->where('p.category_id', $v))
            ->when($filters['product_id'], fn ($q, $v) => $q->where('p.id', $v))
            ->when($filters['search'], function ($q, $s) {
                $like = '%' . $s . '%';
                $q->where(fn ($sub) => $sub->where('p.name', 'like', $like)->orWhere('pv.sku', 'like', $like));
            })
            ->select([
                'sb.id',
                'sb.variant_id',
                'sb.warehouse_id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(cat.name, "Uncategorized") as category_name'),
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                DB::raw('COALESCE(u.short_name, u.name, "pcs") as base_unit'),
                'sb.quantity_on_hand',
                DB::raw('COALESCE(ivb.known_inventory_value, 0) as carrying_value'),
                DB::raw('COALESCE(ivb.cost_completeness_status, "unknown") as cost_completeness'),
            ])
            ->orderBy('p.name');

        return $query->paginate($perPage)->through(function ($r) use ($canViewCost) {
            $qty = round((float) $r->quantity_on_hand, 3);
            $val = round((float) $r->carrying_value, 2);
            $status = $qty <= 0 ? 'Out of Stock' : ($qty <= 10 ? 'Low Stock' : 'Healthy');

            return [
                'id' => (int) $r->id,
                'variant_id' => (int) $r->variant_id,
                'warehouse_id' => (int) $r->warehouse_id,
                'product_name' => $r->product_name,
                'sku' => $r->sku,
                'category_name' => $r->category_name,
                'warehouse_name' => $r->warehouse_name,
                'base_unit' => $r->base_unit,
                'quantity_on_hand' => $qty,
                'unit_cost' => ($canViewCost && $qty > 0) ? round($val / $qty, 2) : null,
                'carrying_value' => $canViewCost ? $val : null,
                'stock_status' => $status,
                'cost_completeness' => $r->cost_completeness,
            ];
        });
    }

    public function movements(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_stock_movements as sm')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'sm.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sm.warehouse_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'sm.base_unit_id')
            ->where('sm.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('sm.warehouse_id', $v))
            ->when($filters['product_id'], fn ($q, $v) => $q->where('p.id', $v))
            ->select([
                'sm.id',
                'sm.created_at',
                'sm.movement_type',
                'sm.direction',
                'sm.base_quantity',
                'sm.source_type',
                'sm.source_id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                DB::raw('COALESCE(u.short_name, u.name, "pcs") as base_unit'),
            ])
            ->orderByDesc('sm.id');

        return $query->paginate($perPage)->through(fn ($r) => [
            'id' => (int) $r->id,
            'posted_at' => (string) $r->created_at,
            'movement_type' => $r->movement_type,
            'direction' => $r->direction,
            'base_quantity' => round((float) $r->base_quantity, 3),
            'base_unit' => $r->base_unit,
            'source_type' => $r->source_type,
            'source_id' => $r->source_id,
            'product_name' => $r->product_name,
            'sku' => $r->sku,
            'warehouse_name' => $r->warehouse_name,
        ]);
    }

    public function valuation(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => null];
        }

        $rows = DB::table('grocery_inventory_valuation_balances as ivb')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'ivb.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'ivb.warehouse_id')
            ->where('ivb.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('ivb.warehouse_id', $v))
            ->select([
                'ivb.id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                'ivb.costing_method',
                'ivb.valued_quantity',
                'ivb.known_inventory_value',
                'ivb.unresolved_cost_quantity',
                'ivb.cost_completeness_status',
            ])
            ->orderByDesc('ivb.known_inventory_value')
            ->paginate($perPage)
            ->through(function ($r) {
                $qty = round((float) $r->valued_quantity, 3);
                $val = round((float) $r->known_inventory_value, 2);
                return [
                    'id' => (int) $r->id,
                    'product_name' => $r->product_name,
                    'sku' => $r->sku,
                    'warehouse_name' => $r->warehouse_name,
                    'costing_method' => $r->costing_method,
                    'valued_quantity' => $qty,
                    'unit_cost' => $qty > 0 ? round($val / $qty, 2) : 0.0,
                    'known_value' => $val,
                    'unresolved_quantity' => round((float) $r->unresolved_cost_quantity, 3),
                    'completeness' => $r->cost_completeness_status,
                ];
            });

        return ['authorized' => true, 'rows' => $rows];
    }

    public function aging(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = DB::table('grocery_inventory_cost_layers as icl')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'icl.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'icl.warehouse_id')
            ->where('icl.business_id', $businessId)
            ->where('icl.remaining_quantity', '>', 0)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('icl.warehouse_id', $v))
            ->select([
                'icl.id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                'icl.created_at as received_at',
                'icl.remaining_quantity',
                'icl.unit_cost',
                'icl.remaining_value',
            ])
            ->orderBy('icl.created_at')
            ->limit(100)
            ->get()
            ->map(function ($r) use ($canViewCost) {
                $days = $r->received_at ? Carbon::parse($r->received_at)->diffInDays(now('Asia/Dhaka')) : 0;
                $band = match (true) {
                    $days <= 30 => '0-30 Days',
                    $days <= 60 => '31-60 Days',
                    $days <= 90 => '61-90 Days',
                    $days <= 180 => '91-180 Days',
                    $days <= 365 => '181-365 Days',
                    default => '365+ Days',
                };
                return [
                    'id' => (int) $r->id,
                    'product_name' => $r->product_name,
                    'sku' => $r->sku,
                    'warehouse_name' => $r->warehouse_name,
                    'received_at' => (string) $r->received_at,
                    'age_days' => (int) $days,
                    'age_band' => $band,
                    'remaining_quantity' => round((float) $r->remaining_quantity, 3),
                    'remaining_value' => $canViewCost ? round((float) $r->remaining_value, 2) : null,
                ];
            })
            ->values();

        return ['rows' => $rows];
    }

    public function turnover(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = DB::table('grocery_stock_balances as sb')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'sb.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sb.warehouse_id')
            ->where('sb.business_id', $businessId)
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('sb.warehouse_id', $v))
            ->select([
                'sb.id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                'sb.quantity_on_hand',
                'sb.last_movement_at',
            ])
            ->orderByDesc('sb.quantity_on_hand')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $qty = round((float) $r->quantity_on_hand, 3);
                $days = $r->last_movement_at ? Carbon::parse($r->last_movement_at)->diffInDays(now('Asia/Dhaka')) : null;
                $classification = $qty <= 0 ? 'Out of Stock' : (($days !== null && $days > 60) ? 'Slow-Moving' : 'Active');
                return [
                    'id' => (int) $r->id,
                    'product_name' => $r->product_name,
                    'sku' => $r->sku,
                    'warehouse_name' => $r->warehouse_name,
                    'quantity_on_hand' => $qty,
                    'last_movement_at' => $r->last_movement_at ? (string) $r->last_movement_at : '—',
                    'classification' => $classification,
                ];
            })
            ->values();

        return ['rows' => $rows];
    }

    public function warehouses(int $businessId, array $filters, bool $canViewCost = true): array
    {
        return DB::table('warehouses as w')
            ->leftJoin('grocery_stock_balances as sb', 'sb.warehouse_id', '=', 'w.id')
            ->leftJoin('grocery_inventory_valuation_balances as ivb', function ($join) {
                $join->on('ivb.warehouse_id', '=', 'w.id')
                    ->on('ivb.variant_id', '=', 'sb.variant_id');
            })
            ->where('w.business_id', $businessId)
            ->selectRaw('
                w.id as warehouse_id,
                w.name as warehouse_name,
                COUNT(DISTINCT sb.variant_id) as initialized_variants,
                SUM(CASE WHEN sb.quantity_on_hand > 0 THEN 1 ELSE 0 END) as saleable_variants,
                SUM(CASE WHEN sb.quantity_on_hand <= 0 THEN 1 ELSE 0 END) as out_of_stock_variants,
                COALESCE(SUM(ivb.known_inventory_value), 0) as carrying_value
            ')
            ->groupBy('w.id', 'w.name')
            ->orderBy('w.name')
            ->get()
            ->map(fn ($r) => [
                'warehouse_id' => (int) $r->warehouse_id,
                'warehouse_name' => $r->warehouse_name,
                'initialized_variants' => (int) $r->initialized_variants,
                'saleable_variants' => (int) $r->saleable_variants,
                'out_of_stock_variants' => (int) $r->out_of_stock_variants,
                'carrying_value' => $canViewCost ? round((float) $r->carrying_value, 2) : null,
            ])
            ->values()
            ->all();
    }

    public function risks(int $businessId, array $filters): array
    {
        $lowStock = DB::table('grocery_stock_balances as sb')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'sb.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sb.warehouse_id')
            ->where('sb.business_id', $businessId)
            ->where('sb.quantity_on_hand', '<=', 10)
            ->select([
                'sb.id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                'sb.quantity_on_hand',
            ])
            ->orderBy('sb.quantity_on_hand')
            ->limit(50)
            ->get();

        $expiring = DB::table('grocery_batches as b')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'b.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->where('b.business_id', $businessId)
            ->whereNotNull('b.expiry_date')
            ->select([
                'b.id',
                'b.batch_code as batch_number',
                'b.expiry_date',
                'p.name as product_name',
                'pv.sku',
            ])
            ->orderBy('b.expiry_date')
            ->limit(50)
            ->get();

        return [
            'low_stock' => $lowStock,
            'expiring' => $expiring,
        ];
    }

    public function losses(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $adjustments = DB::table('grocery_stock_adjustments as sa')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sa.warehouse_id')
            ->where('sa.business_id', $businessId)
            ->where('sa.document_status', 'posted')
            ->select([
                'sa.id',
                'sa.adjustment_number',
                'sa.adjustment_date',
                'sa.reason_text',
                'sa.total_positive_value',
                'sa.total_negative_value',
                'sa.net_value_change',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
            ])
            ->orderByDesc('sa.adjustment_date')
            ->limit(50)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'adjustment_number' => $r->adjustment_number,
                'adjustment_date' => (string) $r->adjustment_date,
                'warehouse_name' => $r->warehouse_name,
                'reason' => $r->reason_text ?? '—',
                'positive_value' => $canViewCost ? round((float) $r->total_positive_value, 2) : null,
                'negative_value' => $canViewCost ? round((float) $r->total_negative_value, 2) : null,
                'net_change' => $canViewCost ? round((float) $r->net_value_change, 2) : null,
            ])
            ->values();

        return ['adjustments' => $adjustments];
    }

    public function reconciliation(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $pools = DB::table('grocery_stock_balances as sb')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'sb.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sb.warehouse_id')
            ->leftJoin('grocery_inventory_valuation_balances as ivb', function ($join) {
                $join->on('ivb.variant_id', '=', 'sb.variant_id')
                    ->on('ivb.warehouse_id', '=', 'sb.warehouse_id');
            })
            ->where('sb.business_id', $businessId)
            ->select([
                'sb.id',
                'p.name as product_name',
                'pv.sku',
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                'sb.quantity_on_hand',
                DB::raw('COALESCE(ivb.valued_quantity, 0) as valued_quantity'),
                DB::raw('COALESCE(ivb.known_inventory_value, 0) as known_value'),
                DB::raw('COALESCE(ivb.cost_completeness_status, "unknown") as completeness'),
            ])
            ->orderBy('p.name')
            ->limit(100)
            ->get()
            ->map(function ($r) use ($canViewCost) {
                $onHand = round((float) $r->quantity_on_hand, 3);
                $valued = round((float) $r->valued_quantity, 3);
                $diff = round($onHand - $valued, 3);
                return [
                    'id' => (int) $r->id,
                    'product_name' => $r->product_name,
                    'sku' => $r->sku,
                    'warehouse_name' => $r->warehouse_name,
                    'on_hand' => $onHand,
                    'valued_quantity' => $valued,
                    'quantity_diff' => $diff,
                    'known_value' => $canViewCost ? round((float) $r->known_value, 2) : null,
                    'status' => abs($diff) < 0.001 ? 'Reconciled' : 'Discrepancy',
                    'completeness' => $r->completeness,
                ];
            })
            ->values();

        return ['pools' => $pools];
    }
}
