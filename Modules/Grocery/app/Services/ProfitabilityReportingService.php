<?php

namespace Modules\Grocery\Services;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\SaleInvoice;
use Modules\Grocery\Models\SaleInvoiceCostAllocation;
use Modules\Grocery\Models\SaleInvoiceLine;
use Modules\Grocery\Models\SalesReturn;
use Modules\Grocery\Models\SalesReturnCostAllocation;

class ProfitabilityReportingService
{
    public function dashboard(int $businessId, array $filters): array
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;

        $lineQuery = SaleInvoiceLine::query()
            ->whereHas('invoice', function ($q) use ($businessId, $shopId, $warehouseId, $from, $to) {
                $q->where('business_id', $businessId)
                    ->where('document_status', 'posted')
                    ->when($shopId, fn ($sq) => $sq->where('shop_id', $shopId))
                    ->when($warehouseId, fn ($wq) => $wq->where('warehouse_id', $warehouseId))
                    ->when($from, fn ($dq) => $dq->whereDate('invoice_date', '>=', $from))
                    ->when($to, fn ($dq) => $dq->whereDate('invoice_date', '<=', $to));
            });

        $grossSales = (float) ((clone $lineQuery)->sum('gross_line_amount') ?? 0);
        $lineDiscounts = (float) ((clone $lineQuery)->sum('line_discount_amount') ?? 0);
        $allocDiscounts = (float) ((clone $lineQuery)->sum('allocated_invoice_discount') ?? 0);
        $totalDiscounts = $lineDiscounts + $allocDiscounts;
        $netSalesBeforeReturns = (float) ((clone $lineQuery)->sum('net_sales_amount') ?? 0);

        $returnQuery = SalesReturn::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($sq) => $sq->where('shop_id', $shopId))
            ->when($warehouseId, fn ($wq) => $wq->where('receiving_warehouse_id', $warehouseId))
            ->when($from, fn ($dq) => $dq->whereDate('return_date', '>=', $from))
            ->when($to, fn ($dq) => $dq->whereDate('return_date', '<=', $to));

        $returnRevenueImpact = (float) ((clone $returnQuery)->sum('net_before_tax_reversed') ?? 0);
        $restoredCostTotal = (float) ((clone $returnQuery)->sum('restored_cost_total') ?? 0);
        $impairedCostTotal = (float) ((clone $returnQuery)->sum('impaired_cost_total') ?? 0);

        $grossCogs = (float) (SaleInvoiceCostAllocation::query()
            ->where('business_id', $businessId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('posted_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('posted_at', '<=', $to))
            ->sum('allocated_cost') ?? 0);

        $netSalesRevenue = $netSalesBeforeReturns - $returnRevenueImpact;
        $netCogs = max(0, $grossCogs - $restoredCostTotal);
        $grossProfit = $netSalesRevenue - $netCogs;
        $grossMarginPct = abs($netSalesRevenue) > 0.0001
            ? round(($grossProfit / $netSalesRevenue) * 100, 2)
            : null;

        $totalSalesLines = (clone $lineQuery)->count();
        $costedLines = SaleInvoiceCostAllocation::query()
            ->where('business_id', $businessId)
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('posted_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('posted_at', '<=', $to))
            ->distinct('sale_invoice_line_id')
            ->count('sale_invoice_line_id');

        $missingCostLines = max(0, $totalSalesLines - $costedLines);
        $costCoveragePct = $totalSalesLines > 0
            ? round(($costedLines / $totalSalesLines) * 100, 2)
            : null;

        $byShop = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->when($warehouseId, fn ($q) => $q->where('warehouse_id', $warehouseId))
            ->when($from, fn ($q) => $q->whereDate('invoice_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('invoice_date', '<=', $to))
            ->selectRaw('shop_id, COUNT(*) as invoice_count, SUM(net_sales_excluding_tax) as net_sales, SUM(total_cogs) as total_cogs, SUM(total_gross_profit) as gross_profit')
            ->groupBy('shop_id')
            ->with('shop:id,name')
            ->get()
            ->map(fn ($r) => [
                'shop_id' => $r->shop_id,
                'shop_name' => $r->shop?->name ?? 'Unassigned Shop',
                'invoice_count' => (int) $r->invoice_count,
                'net_sales' => number_format((float) $r->net_sales, 2, '.', ''),
                'total_cogs' => number_format((float) $r->total_cogs, 2, '.', ''),
                'gross_profit' => number_format((float) $r->gross_profit, 2, '.', ''),
                'margin_pct' => (float) $r->net_sales > 0 ? round(((float) $r->gross_profit / (float) $r->net_sales) * 100, 2) : null,
            ]);

        return [
            'kpis' => [
                'gross_sales' => number_format($grossSales, 2, '.', ''),
                'sales_discounts' => number_format($totalDiscounts, 2, '.', ''),
                'return_revenue_impact' => number_format($returnRevenueImpact, 2, '.', ''),
                'net_sales_revenue' => number_format($netSalesRevenue, 2, '.', ''),
                'net_cogs' => number_format($netCogs, 2, '.', ''),
                'gross_profit' => number_format($grossProfit, 2, '.', ''),
                'gross_margin_pct' => $grossMarginPct,
                'restored_cost_total' => number_format($restoredCostTotal, 2, '.', ''),
                'impaired_cost_total' => number_format($impairedCostTotal, 2, '.', ''),
                'total_sales_lines' => $totalSalesLines,
                'costed_lines' => $costedLines,
                'missing_cost_lines' => $missingCostLines,
                'cost_coverage_pct' => $costCoveragePct,
            ],
            'by_shop' => $byShop,
        ];
    }

    public function productProfitability(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;
        $warehouseId = ! empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null;
        $search = trim((string) ($filters['search'] ?? ''));

        return SaleInvoiceLine::query()
            ->whereHas('invoice', function ($q) use ($businessId, $shopId, $warehouseId, $from, $to) {
                $q->where('business_id', $businessId)
                    ->where('document_status', 'posted')
                    ->when($shopId, fn ($sq) => $sq->where('shop_id', $shopId))
                    ->when($warehouseId, fn ($wq) => $wq->where('warehouse_id', $warehouseId))
                    ->when($from, fn ($dq) => $dq->whereDate('invoice_date', '>=', $from))
                    ->when($to, fn ($dq) => $dq->whereDate('invoice_date', '<=', $to));
            })
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('product_name_snapshot', 'like', "%{$search}%")
                        ->orWhere('sku_snapshot', 'like', "%{$search}%");
                });
            })
            ->selectRaw('variant_id, MAX(product_name_snapshot) as product_name, MAX(product_name_bn_snapshot) as product_name_bn, MAX(sku_snapshot) as sku, MAX(base_unit_name_snapshot) as base_unit, SUM(base_quantity) as net_qty, SUM(gross_line_amount) as gross_sales, SUM(line_discount_amount + allocated_invoice_discount) as discounts, SUM(net_sales_amount) as net_sales, SUM(allocated_cost_total) as cogs, SUM(gross_profit) as gross_profit')
            ->groupBy('variant_id')
            ->orderByDesc(DB::raw('SUM(gross_profit)'))
            ->paginate($perPage)
            ->withQueryString();
    }

    public function categoryProfitability(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;

        return DB::table('grocery_sale_invoice_lines as l')
            ->join('grocery_sale_invoices as i', 'i.id', '=', 'l.sale_invoice_id')
            ->leftJoin('grocery_products as p', 'p.id', '=', 'l.product_id')
            ->leftJoin('grocery_categories as c', 'c.id', '=', 'p.category_id')
            ->where('i.business_id', $businessId)
            ->where('i.document_status', 'posted')
            ->when($from, fn ($q) => $q->whereDate('i.invoice_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('i.invoice_date', '<=', $to))
            ->selectRaw('COALESCE(c.id, 0) as category_id, COALESCE(c.name, "Uncategorized") as category_name, COUNT(DISTINCT l.variant_id) as products_sold, SUM(l.net_sales_amount) as net_sales, SUM(l.allocated_cost_total) as cogs, SUM(l.gross_profit) as gross_profit')
            ->groupBy('c.id', 'c.name')
            ->orderByDesc(DB::raw('SUM(l.gross_profit)'))
            ->paginate($perPage)
            ->withQueryString();
    }

    public function invoiceProfitability(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;
        $shopId = ! empty($filters['shop_id']) ? (int) $filters['shop_id'] : null;

        return SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('document_status', 'posted')
            ->when($shopId, fn ($q) => $q->where('shop_id', $shopId))
            ->when($from, fn ($q) => $q->whereDate('invoice_date', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('invoice_date', '<=', $to))
            ->with(['shop:id,name', 'customer:id,name'])
            ->orderByDesc('invoice_date')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    public function returnImpacts(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        $from = $filters['date_from'] ?? null;
        $to = $filters['date_to'] ?? null;

        return SalesReturnCostAllocation::query()
            ->where('business_id', $businessId)
            ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))
            ->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
            ->with([
                'salesReturn:id,return_number,return_date,sale_invoice_id,net_before_tax_reversed',
                'salesReturn.saleInvoice:id,invoice_number',
                'variant:id,product_id,sku,base_unit_id',
                'variant.product:id,name',
                'warehouse:id,name',
            ])
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }
}
