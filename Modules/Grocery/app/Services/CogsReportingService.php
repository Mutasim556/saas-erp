<?php

namespace Modules\Grocery\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\InventoryCostingSetting;
use Modules\Grocery\Models\InventoryCostLayer;
use Modules\Grocery\Models\PurchaseInvoiceItem;
use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturnCostAllocation;

class CogsReportingService
{
    public function resolveValuationMethod(int $businessId): string
    {
        $setting = InventoryCostingSetting::query()->where('business_id', $businessId)->first();

        return (string) ($setting?->valuation_method?->value ?? $setting?->valuation_method ?? 'fifo');
    }

    public function dashboard(int $businessId, array $filters): array
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        $allocQuery = SaleInvoiceCostAllocation::query()
            ->where('business_id', $businessId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('posted_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('posted_at', '<=', $to));

        $grossCogs = (string) ((clone $allocQuery)->sum('allocated_cost') ?? '0.00');
        $costedLines = (clone $allocQuery)->distinct('sale_invoice_line_id')->count('sale_invoice_line_id');

        $totalSalesLines = SaleInvoiceLine::query()
            ->whereHas('invoice', function ($q) use ($businessId, $warehouseId, $from, $to) {
                $q->where('business_id', $businessId)
                    ->where('document_status', 'posted')
                    ->when($warehouseId, fn ($wq) => $wq->where('warehouse_id', $warehouseId))
                    ->when($from, fn ($dq) => $dq->whereDate('invoice_date', '>=', $from))
                    ->when($to, fn ($dq) => $dq->whereDate('invoice_date', '<=', $to));
            })
            ->count();

        $incompleteLines = max(0, $totalSalesLines - $costedLines);
        $coveragePct = $totalSalesLines > 0 ? round(($costedLines / $totalSalesLines) * 100, 2) : null;

        $returnQuery = SalesReturnCostAllocation::query()
            ->where('business_id', $businessId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to));

        $returnRestored = (string) ((clone $returnQuery)->sum('restored_cost_amount') ?? '0.00');
        $returnImpaired = (string) ((clone $returnQuery)->sum('impaired_cost_amount') ?? '0.00');
        $netCogs = bcsub($grossCogs, $returnRestored, 2);

        $carryingValue = (string) (InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('is_cost_known', true)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->sum('remaining_value') ?? '0.00');

        $unknownLayers = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->where('is_cost_known', false)
            ->where('remaining_quantity', '>', 0)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->count();

        $dailyTrend = (clone $allocQuery)
            ->selectRaw('DATE(posted_at) as day, SUM(allocated_cost) as gross_cogs, COUNT(*) as line_count')
            ->groupBy(DB::raw('DATE(posted_at)'))
            ->orderBy('day')
            ->limit(31)
            ->get();

        $byWarehouse = (clone $allocQuery)
            ->with('warehouse:id,name')
            ->selectRaw('warehouse_id, SUM(allocated_cost) as gross_cogs, COUNT(*) as line_count')
            ->groupBy('warehouse_id')
            ->get()
            ->map(fn ($r) => [
                'warehouse_id' => $r->warehouse_id,
                'warehouse_name' => $r->warehouse?->name ?? 'Unassigned',
                'gross_cogs' => (string) $r->gross_cogs,
                'line_count' => (int) $r->line_count,
            ]);

        $topProducts = (clone $allocQuery)
            ->with(['variant:id,product_id,sku', 'variant.product:id,name,name_bn'])
            ->selectRaw('variant_id, SUM(base_quantity) as total_qty, SUM(allocated_cost) as total_cogs')
            ->groupBy('variant_id')
            ->orderByDesc('total_cogs')
            ->limit(8)
            ->get()
            ->map(fn ($r) => [
                'variant_id' => $r->variant_id,
                'sku' => $r->variant?->sku ?? '',
                'product_name' => $r->variant?->product?->name ?? 'Unknown',
                'total_qty' => (string) $r->total_qty,
                'total_cogs' => (string) $r->total_cogs,
            ]);

        return [
            'valuation_method' => $this->resolveValuationMethod($businessId),
            'kpis' => [
                'gross_sales_cogs' => $grossCogs,
                'return_cost_adjustments' => $returnRestored,
                'return_impairment' => $returnImpaired,
                'net_cogs' => $netCogs,
                'inventory_carrying_value' => $carryingValue,
                'cost_coverage_pct' => $coveragePct,
                'missing_cost_issues' => $incompleteLines + $unknownLayers,
                'total_sales_lines' => $totalSalesLines,
                'costed_lines' => $costedLines,
                'incomplete_lines' => $incompleteLines,
                'unknown_layers' => $unknownLayers,
            ],
            'daily_trend' => $dailyTrend,
            'by_warehouse' => $byWarehouse,
            'top_products' => $topProducts,
        ];
    }

    public function ledger(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $search = trim((string) ($filters['search'] ?? ''));
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;

        return SaleInvoiceCostAllocation::query()
            ->where('business_id', $businessId)
            ->with([
                'saleInvoice:id,invoice_number,invoice_date',
                'variant:id,product_id,sku,name,base_unit_id',
                'variant.product:id,name,name_bn',
                'variant.baseUnit:id,short_name',
                'warehouse:id,name,code',
                'costLayer:id,source_type,source_id,acquired_at,unit_cost',
            ])
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('posted_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('posted_at', '<=', $to))
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->whereHas('saleInvoice', fn ($iq) => $iq->where('invoice_number', 'like', "%{$search}%"))
                        ->orWhereHas('variant', fn ($vq) => $vq->where('sku', 'like', "%{$search}%"))
                        ->orWhereHas('variant.product', fn ($pq) => $pq->where('name', 'like', "%{$search}%")->orWhere('name_bn', 'like', "%{$search}%"));
                });
            })
            ->orderByDesc('posted_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function productCostHistory(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $variantId = ! empty($filters['variant_id']) ? (int) $filters['variant_id'] : null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        return PurchaseInvoiceItem::query()
            ->whereHas('purchaseInvoice', function ($q) use ($businessId, $warehouseId) {
                $q->where('business_id', $businessId)
                    ->where('document_status', 'posted')
                    ->when($warehouseId, fn ($wq) => $wq->where('warehouse_id', $warehouseId));
            })
            ->with([
                'purchaseInvoice:id,invoice_number,invoice_date,supplier_id',
                'purchaseInvoice.supplier:id,name',
                'variant:id,product_id,sku,name,base_unit_id',
                'variant.product:id,name,name_bn',
                'variant.baseUnit:id,short_name',
            ])
            ->when($variantId, fn ($q) => $q->where('variant_id', $variantId))
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function costLayers(int $businessId, array $filters, int $perPage = 10): array
    {
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;
        $status = (string) ($filters['layer_status'] ?? 'all');

        $base = InventoryCostLayer::query()
            ->where('business_id', $businessId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId));

        $kpis = [
            'active_layers' => (clone $base)->where('remaining_quantity', '>', 0)->count(),
            'exhausted_layers' => (clone $base)->where('remaining_quantity', '<=', 0)->count(),
            'known_remaining_value' => (string) ((clone $base)->where('is_cost_known', true)->sum('remaining_value') ?? '0.00'),
            'unknown_cost_layers' => (clone $base)->where('is_cost_known', false)->where('remaining_quantity', '>', 0)->count(),
        ];

        $layers = (clone $base)
            ->with(['variant:id,product_id,sku,base_unit_id', 'variant.product:id,name,name_bn', 'variant.baseUnit:id,short_name', 'warehouse:id,name'])
            ->when($status === 'active', fn ($q) => $q->where('remaining_quantity', '>', 0))
            ->when($status === 'exhausted', fn ($q) => $q->where('remaining_quantity', '<=', 0))
            ->when($status === 'unknown', fn ($q) => $q->where('is_cost_known', false))
            ->orderByDesc('acquired_at')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();

        return ['kpis' => $kpis, 'layers' => $layers];
    }

    public function returnAdjustments(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        return SalesReturnCostAllocation::query()
            ->where('business_id', $businessId)
            ->with([
                'salesReturn:id,return_number,return_date,sale_invoice_id',
                'salesReturn.saleInvoice:id,invoice_number',
                'variant:id,product_id,sku,base_unit_id',
                'variant.product:id,name,name_bn',
                'variant.baseUnit:id,short_name',
                'warehouse:id,name',
            ])
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
