<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class StockMovementReportService
{
    public function normalizeFilters(array $filters, string $defaultTab = 'overview'): array
    {
        $period = $filters['period'] ?? 'this_month';
        $today = Carbon::today();

        switch ($period) {
            case 'today':
                $from = $today->copy()->toDateString();
                $to = $today->copy()->toDateString();
                break;
            case 'yesterday':
                $from = $today->copy()->subDay()->toDateString();
                $to = $today->copy()->subDay()->toDateString();
                break;
            case 'last_7_days':
                $from = $today->copy()->subDays(6)->toDateString();
                $to = $today->copy()->toDateString();
                break;
            case 'last_30_days':
                $from = $today->copy()->subDays(29)->toDateString();
                $to = $today->copy()->toDateString();
                break;
            case 'last_month':
                $from = $today->copy()->subMonthNoOverflow()->startOfMonth()->toDateString();
                $to = $today->copy()->subMonthNoOverflow()->endOfMonth()->toDateString();
                break;
            case 'this_quarter':
                $from = $today->copy()->firstOfQuarter()->toDateString();
                $to = $today->copy()->lastOfQuarter()->toDateString();
                break;
            case 'this_year':
                $from = $today->copy()->startOfYear()->toDateString();
                $to = $today->copy()->endOfYear()->toDateString();
                break;
            case 'custom':
                $from = $filters['from_date'] ?? $today->copy()->startOfMonth()->toDateString();
                $to = $filters['to_date'] ?? $today->copy()->toDateString();
                break;
            case 'this_month':
            default:
                $period = 'this_month';
                $from = $today->copy()->startOfMonth()->toDateString();
                $to = $today->copy()->endOfMonth()->toDateString();
                break;
        }

        if (!empty($filters['from_date']) && $period === 'custom') {
            $from = $filters['from_date'];
        }
        if (!empty($filters['to_date']) && $period === 'custom') {
            $to = $filters['to_date'];
        }

        $perPage = (int) ($filters['per_page'] ?? 10);
        if (!in_array($perPage, [10, 25, 50, 100], true)) {
            $perPage = 10;
        }

        return [
            'tab' => $filters['tab'] ?? $defaultTab,
            'period' => $period,
            'from_date' => $from,
            'to_date' => $to,
            'warehouse_id' => !empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null,
            'product_id' => !empty($filters['product_id']) ? (int) $filters['product_id'] : null,
            'movement_type' => $filters['movement_type'] ?? null,
            'direction' => $filters['direction'] ?? null,
            'search' => trim((string) ($filters['search'] ?? '')),
            'page' => max(1, (int) ($filters['page'] ?? 1)),
            'per_page' => $perPage,
        ];
    }

    public function filterOptions(int $businessId): array
    {
        $warehouses = Schema::hasTable('warehouses')
            ? DB::table('warehouses')
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
                ->values()
                ->all()
            : [];

        $products = Schema::hasTable('grocery_products')
            ? DB::table('grocery_products')
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name'])
                ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
                ->values()
                ->all()
            : [];

        return [
            'warehouses' => $warehouses,
            'products' => $products,
        ];
    }

    protected function baseMovementQuery(int $businessId, array $filters)
    {
        $q = DB::table('grocery_stock_movements as m')
            ->leftJoin('grocery_product_variants as v', 'v.id', '=', 'm.variant_id')
            ->leftJoin('grocery_products as p', 'p.id', '=', 'v.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'm.warehouse_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'm.base_unit_id')
            ->where('m.business_id', $businessId)
            ->whereDate('m.created_at', '>=', $filters['from_date'])
            ->whereDate('m.created_at', '<=', $filters['to_date']);

        if (!empty($filters['warehouse_id'])) {
            $q->where('m.warehouse_id', $filters['warehouse_id']);
        }
        if (!empty($filters['product_id'])) {
            $q->where('v.product_id', $filters['product_id']);
        }
        if (!empty($filters['movement_type'])) {
            $q->where('m.movement_type', $filters['movement_type']);
        }
        if (!empty($filters['direction'])) {
            $q->where('m.direction', $filters['direction']);
        }
        if (!empty($filters['search'])) {
            $term = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($term) {
                $w->where('p.name', 'like', $term)
                    ->orWhere('v.sku', 'like', $term)
                    ->orWhere('m.movement_type', 'like', $term)
                    ->orWhere('m.source_type', 'like', $term);
            });
        }

        return $q;
    }

    public function overview(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return [
                'kpis' => [
                    'movement_count' => 0,
                    'external_in_count' => 0,
                    'external_out_count' => 0,
                    'transfer_count' => 0,
                    'active_products' => 0,
                    'active_warehouses' => 0,
                ],
                'by_type' => [],
                'recent_movements' => [],
            ];
        }

        $base = $this->baseMovementQuery($businessId, $filters);

        $summary = (clone $base)
            ->selectRaw('
                COUNT(m.id) as movement_count,
                SUM(CASE WHEN m.direction = "in" AND m.movement_type NOT LIKE "%transfer%" THEN 1 ELSE 0 END) as external_in_count,
                SUM(CASE WHEN m.direction = "out" AND m.movement_type NOT LIKE "%transfer%" THEN 1 ELSE 0 END) as external_out_count,
                SUM(CASE WHEN m.movement_type LIKE "%transfer%" THEN 1 ELSE 0 END) as transfer_count,
                COUNT(DISTINCT v.product_id) as active_products,
                COUNT(DISTINCT m.warehouse_id) as active_warehouses
            ')
            ->first();

        $byType = (clone $base)
            ->groupBy('m.movement_type', 'm.direction')
            ->selectRaw('
                m.movement_type,
                m.direction,
                COUNT(m.id) as movement_count,
                COALESCE(SUM(m.base_quantity), 0) as total_base_qty
            ')
            ->orderByDesc('movement_count')
            ->get()
            ->map(fn ($r) => [
                'movement_type' => $r->movement_type,
                'direction' => $r->direction,
                'movement_count' => (int) $r->movement_count,
                'total_base_qty' => (float) $r->total_base_qty,
            ])
            ->values()
            ->all();

        $recent = $this->register($businessId, array_merge($filters, ['per_page' => 10, 'page' => 1]))['rows'];

        return [
            'kpis' => [
                'movement_count' => (int) ($summary->movement_count ?? 0),
                'external_in_count' => (int) ($summary->external_in_count ?? 0),
                'external_out_count' => (int) ($summary->external_out_count ?? 0),
                'transfer_count' => (int) ($summary->transfer_count ?? 0),
                'active_products' => (int) ($summary->active_products ?? 0),
                'active_warehouses' => (int) ($summary->active_warehouses ?? 0),
            ],
            'by_type' => $byType,
            'recent_movements' => $recent,
        ];
    }

    public function register(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return ['rows' => [], 'pagination' => ['total' => 0, 'per_page' => 10, 'current_page' => 1, 'last_page' => 1]];
        }

        $base = $this->baseMovementQuery($businessId, $filters);
        $total = (clone $base)->count();
        $page = $filters['page'];
        $perPage = $filters['per_page'];
        $offset = ($page - 1) * $perPage;

        $rows = (clone $base)
            ->select([
                'm.id',
                'm.created_at',
                'm.movement_type',
                'm.direction',
                'm.quantity',
                'm.base_quantity',
                'm.source_type',
                'm.source_id',
                'p.name as product_name',
                'v.sku',
                'w.name as warehouse_name',
                'u.short_name as unit_name',
            ])
            ->orderByDesc('m.created_at')
            ->orderByDesc('m.id')
            ->offset($offset)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'movement_ref' => 'MOV-' . str_pad((string) $r->id, 6, '0', STR_PAD_LEFT),
                'created_at' => $r->created_at,
                'movement_type' => $r->movement_type,
                'direction' => $r->direction,
                'quantity' => (float) $r->quantity,
                'base_quantity' => (float) $r->base_quantity,
                'source_type' => $r->source_type,
                'source_id' => $r->source_id ? (int) $r->source_id : null,
                'product_name' => $r->product_name ?? 'Unknown Product',
                'sku' => $r->sku ?? '-',
                'warehouse_name' => $r->warehouse_name ?? '-',
                'unit_name' => $r->unit_name ?? 'pcs',
            ])
            ->values()
            ->all();

        return [
            'rows' => $rows,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function products(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return ['rows' => []];
        }

        $rows = $this->baseMovementQuery($businessId, $filters)
            ->groupBy('v.id', 'p.name', 'v.sku', 'u.short_name')
            ->selectRaw('
                v.id as variant_id,
                COALESCE(p.name, "Unknown Product") as product_name,
                COALESCE(v.sku, "-") as sku,
                COALESCE(u.short_name, "pcs") as unit_name,
                COUNT(m.id) as movement_count,
                COALESCE(SUM(CASE WHEN m.direction = "in" THEN m.base_quantity ELSE 0 END), 0) as qty_in,
                COALESCE(SUM(CASE WHEN m.direction = "out" THEN m.base_quantity ELSE 0 END), 0) as qty_out
            ')
            ->orderByDesc('movement_count')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'variant_id' => (int) $r->variant_id,
                'product_name' => $r->product_name,
                'sku' => $r->sku,
                'unit_name' => $r->unit_name,
                'movement_count' => (int) $r->movement_count,
                'qty_in' => (float) $r->qty_in,
                'qty_out' => (float) $r->qty_out,
                'net_change' => round((float) $r->qty_in - (float) $r->qty_out, 4),
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function warehouses(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return ['rows' => []];
        }

        $rows = $this->baseMovementQuery($businessId, $filters)
            ->groupBy('m.warehouse_id', 'w.name')
            ->selectRaw('
                m.warehouse_id,
                COALESCE(w.name, "Unassigned") as warehouse_name,
                COUNT(m.id) as movement_count,
                SUM(CASE WHEN m.direction = "in" THEN 1 ELSE 0 END) as inbound_count,
                SUM(CASE WHEN m.direction = "out" THEN 1 ELSE 0 END) as outbound_count
            ')
            ->orderByDesc('movement_count')
            ->get()
            ->map(fn ($r) => [
                'warehouse_id' => $r->warehouse_id ? (int) $r->warehouse_id : null,
                'warehouse_name' => $r->warehouse_name,
                'movement_count' => (int) $r->movement_count,
                'inbound_count' => (int) $r->inbound_count,
                'outbound_count' => (int) $r->outbound_count,
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function inOut(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return ['rows' => []];
        }

        $rows = $this->baseMovementQuery($businessId, $filters)
            ->groupBy('m.movement_type', 'm.direction')
            ->selectRaw('
                m.movement_type,
                m.direction,
                COUNT(m.id) as movement_count,
                COALESCE(SUM(m.base_quantity), 0) as total_qty
            ')
            ->orderByDesc('movement_count')
            ->get()
            ->map(fn ($r) => [
                'movement_type' => $r->movement_type,
                'direction' => $r->direction,
                'movement_count' => (int) $r->movement_count,
                'total_qty' => (float) $r->total_qty,
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function transfers(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_transfers')) {
            return ['rows' => []];
        }

        $rows = DB::table('grocery_stock_transfers as t')
            ->leftJoin('warehouses as sw', 'sw.id', '=', 't.source_warehouse_id')
            ->leftJoin('warehouses as dw', 'dw.id', '=', 't.destination_warehouse_id')
            ->where('t.business_id', $businessId)
            ->orderByDesc('t.id')
            ->limit(100)
            ->get([
                't.id',
                't.transfer_number',
                't.created_at',
                'sw.name as source_warehouse',
                'dw.name as destination_warehouse',
            ])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'transfer_number' => $r->transfer_number ?? ('TRF-' . $r->id),
                'source_warehouse' => $r->source_warehouse ?? '-',
                'destination_warehouse' => $r->destination_warehouse ?? '-',
                'status' => 'posted',
                'created_at' => $r->created_at,
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function adjustments(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_adjustments')) {
            return ['rows' => []];
        }

        $rows = DB::table('grocery_stock_adjustments as a')
            ->leftJoin('warehouses as w', 'w.id', '=', 'a.warehouse_id')
            ->where('a.business_id', $businessId)
            ->orderByDesc('a.id')
            ->limit(100)
            ->get([
                'a.id',
                'a.adjustment_number',
                'a.created_at',
                'w.name as warehouse_name',
            ])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'adjustment_number' => $r->adjustment_number ?? ('ADJ-' . $r->id),
                'warehouse_name' => $r->warehouse_name ?? '-',
                'reason' => '-',
                'status' => 'posted',
                'created_at' => $r->created_at,
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function losses(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_movements')) {
            return ['rows' => []];
        }

        $rows = $this->baseMovementQuery($businessId, $filters)
            ->whereIn('m.movement_type', ['damage', 'expiry', 'wastage', 'disposal', 'loss'])
            ->select([
                'm.id',
                'm.created_at',
                'm.movement_type',
                'm.base_quantity',
                'p.name as product_name',
                'w.name as warehouse_name',
                'u.short_name as unit_name',
            ])
            ->orderByDesc('m.created_at')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'created_at' => $r->created_at,
                'movement_type' => $r->movement_type,
                'base_quantity' => (float) $r->base_quantity,
                'product_name' => $r->product_name ?? 'Unknown Product',
                'warehouse_name' => $r->warehouse_name ?? '-',
                'unit_name' => $r->unit_name ?? 'pcs',
            ])
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function batchesRepacking(int $businessId, array $filters): array
    {
        $batches = Schema::hasTable('grocery_inventory_batches')
            ? DB::table('grocery_inventory_batches as b')
                ->leftJoin('grocery_products as p', 'p.id', '=', 'b.product_id')
                ->where('b.business_id', $businessId)
                ->orderByDesc('b.id')
                ->limit(100)
                ->get([
                    'b.id',
                    'b.batch_number',
                    'b.expiry_date',
                    'b.remaining_quantity',
                    'p.name as product_name',
                ])
                ->map(fn ($r) => [
                    'id' => (int) $r->id,
                    'batch_number' => $r->batch_number,
                    'product_name' => $r->product_name ?? '-',
                    'expiry_date' => $r->expiry_date,
                    'remaining_quantity' => (float) ($r->remaining_quantity ?? 0),
                ])
                ->values()
                ->all()
            : [];

        return ['rows' => $batches];
    }

    public function reconciliation(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_stock_balances')) {
            return ['rows' => []];
        }

        $rows = DB::table('grocery_stock_balances as sb')
            ->leftJoin('grocery_product_variants as v', 'v.id', '=', 'sb.variant_id')
            ->leftJoin('grocery_products as p', 'p.id', '=', 'v.product_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'sb.warehouse_id')
            ->where('sb.business_id', $businessId)
            ->orderByDesc('sb.id')
            ->limit(100)
            ->get([
                'sb.id',
                'sb.variant_id',
                'sb.warehouse_id',
                'sb.quantity_on_hand',
                'p.name as product_name',
                'v.sku',
                'w.name as warehouse_name',
            ])
            ->map(function ($r) use ($businessId) {
                $movSum = Schema::hasTable('grocery_stock_movements')
                    ? (float) DB::table('grocery_stock_movements')
                        ->where('business_id', $businessId)
                        ->where('variant_id', $r->variant_id)
                        ->where('warehouse_id', $r->warehouse_id)
                        ->selectRaw('COALESCE(SUM(CASE WHEN direction = "in" THEN base_quantity ELSE -base_quantity END), 0) as net_qty')
                        ->value('net_qty')
                    : 0.0;

                $recorded = (float) ($r->quantity_on_hand ?? 0);
                $diff = round($recorded - $movSum, 4);

                return [
                    'id' => (int) $r->id,
                    'product_name' => $r->product_name ?? 'Unknown Product',
                    'sku' => $r->sku ?? '-',
                    'warehouse_name' => $r->warehouse_name ?? '-',
                    'recorded_qty' => $recorded,
                    'movement_qty' => $movSum,
                    'difference' => $diff,
                    'status' => abs($diff) < 0.0001 ? 'Reconciled' : 'Discrepancy',
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }
}
