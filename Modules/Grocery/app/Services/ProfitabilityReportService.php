<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ProfitabilityReportService
{
    public function __construct(
        protected ProfitabilityReportingService $coreProfitability
    ) {
    }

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
            'shop_id' => !empty($filters['shop_id']) ? (int) $filters['shop_id'] : null,
            'product_id' => !empty($filters['product_id']) ? (int) $filters['product_id'] : null,
            'category_id' => !empty($filters['category_id']) ? (int) $filters['category_id'] : null,
            'brand_id' => !empty($filters['brand_id']) ? (int) $filters['brand_id'] : null,
            'customer_id' => !empty($filters['customer_id']) ? (int) $filters['customer_id'] : null,
            'sales_channel' => $filters['sales_channel'] ?? null,
            'sort_by' => $filters['sort_by'] ?? 'gross_profit_desc',
            'group_by' => $filters['group_by'] ?? 'categories',
            'search' => trim((string) ($filters['search'] ?? '')),
            'page' => max(1, (int) ($filters['page'] ?? 1)),
            'per_page' => $perPage,
        ];
    }

    public function filterOptions(int $businessId): array
    {
        $shops = Schema::hasTable('shops')
            ? DB::table('shops')
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
                ->values()
                ->all()
            : [];

        $categories = Schema::hasTable('grocery_categories')
            ? DB::table('grocery_categories')
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
                ->values()
                ->all()
            : [];

        $brands = Schema::hasTable('grocery_brands')
            ? DB::table('grocery_brands')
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
                ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name, 'sku' => ''])
                ->values()
                ->all()
            : [];

        return [
            'shops' => $shops,
            'categories' => $categories,
            'brands' => $brands,
            'products' => $products,
        ];
    }

    protected function lineBaseQuery(int $businessId, array $filters)
    {
        $q = DB::table('grocery_sale_invoice_lines as sil')
            ->join('grocery_sale_invoices as si', 'si.id', '=', 'sil.sale_invoice_id')
            ->join('grocery_products as p', 'p.id', '=', 'sil.product_id')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->leftJoin('grocery_brands as br', 'br.id', '=', 'p.brand_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'p.base_unit_id')
            ->where('si.business_id', $businessId)
            ->whereDate('si.invoice_date', '>=', $filters['from_date'])
            ->whereDate('si.invoice_date', '<=', $filters['to_date']);

        if (!empty($filters['shop_id'])) {
            $q->where('si.shop_id', $filters['shop_id']);
        }
        if (!empty($filters['product_id'])) {
            $q->where('sil.product_id', $filters['product_id']);
        }
        if (!empty($filters['category_id'])) {
            $q->where('p.category_id', $filters['category_id']);
        }
        if (!empty($filters['brand_id'])) {
            $q->where('p.brand_id', $filters['brand_id']);
        }
        if (!empty($filters['customer_id'])) {
            $q->where('si.customer_id', $filters['customer_id']);
        }
        if (!empty($filters['search'])) {
            $term = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($term) {
                $w->where('p.name', 'like', $term)
                    ->orWhere('p.sku', 'like', $term);
            });
        }

        return $q;
    }

    public function overview(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines') || !Schema::hasTable('grocery_sale_invoices')) {
            return $this->emptyOverview();
        }

        $agg = $this->lineBaseQuery($businessId, $filters)
            ->selectRaw('
                COUNT(sil.id) as line_count,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.line_discount_amount), 0) as total_discounts
            ')
            ->first();

        $netRevenue = (float) ($agg->net_revenue ?? 0);
        $historicalCogs = (float) ($agg->historical_cogs ?? 0);
        $grossProfit = round($netRevenue - $historicalCogs, 2);
        $grossMargin = $netRevenue > 0 ? round(($grossProfit / $netRevenue) * 100, 2) : 0.0;

        $operatingExpenses = Schema::hasTable('grocery_expenses')
            ? (float) DB::table('grocery_expenses')
                ->where('business_id', $businessId)
                ->whereNotIn('status', ['cancelled', 'reversed'])
                ->whereDate('expense_date', '>=', $filters['from_date'])
                ->whereDate('expense_date', '<=', $filters['to_date'])
                ->when(!empty($filters['shop_id']), fn ($q) => $q->where('shop_id', $filters['shop_id']))
                ->sum('total_amount')
            : 0.0;

        $operatingProfit = round($grossProfit - $operatingExpenses, 2);

        $topProducts = $this->products($businessId, array_merge($filters, ['per_page' => 10]))['rows'];
        $lossMaking = array_values(array_filter($topProducts, fn ($r) => $r['gross_profit'] < 0));

        return [
            'kpis' => [
                'net_revenue' => $netRevenue,
                'historical_cogs' => $historicalCogs,
                'gross_profit' => $grossProfit,
                'gross_margin' => $grossMargin,
                'operating_expenses' => $operatingExpenses,
                'operating_profit' => $operatingProfit,
                'line_count' => (int) ($agg->line_count ?? 0),
                'total_discounts' => (float) ($agg->total_discounts ?? 0),
                'loss_making_count' => count($lossMaking),
            ],
            'top_products' => $topProducts,
            'loss_making' => $lossMaking,
        ];
    }

    private function emptyOverview(): array
    {
        return [
            'kpis' => [
                'net_revenue' => 0.0,
                'historical_cogs' => 0.0,
                'gross_profit' => 0.0,
                'gross_margin' => 0.0,
                'operating_expenses' => 0.0,
                'operating_profit' => 0.0,
                'line_count' => 0,
                'total_discounts' => 0.0,
                'loss_making_count' => 0,
            ],
            'top_products' => [],
            'loss_making' => [],
        ];
    }

    public function products(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines')) {
            return ['rows' => [], 'pagination' => ['total' => 0, 'per_page' => 10, 'current_page' => 1, 'last_page' => 1]];
        }

        $base = $this->lineBaseQuery($businessId, $filters)
            ->groupBy('p.id', 'p.name', 'cat.name', 'br.name', 'u.short_name')
            ->selectRaw('
                p.id as product_id,
                p.name as product_name,
                COALESCE(MAX(sil.sku_snapshot), "") as sku,
                COALESCE(cat.name, "Uncategorized") as category_name,
                COALESCE(br.name, "-") as brand_name,
                COALESCE(u.short_name, "pcs") as unit_name,
                0 as current_selling_price,
                0 as latest_cost_price,
                COALESCE(SUM(sil.base_quantity), 0) as sold_qty,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            ');

        $allRows = $base->get()->map(function ($r) {
            $rev = (float) $r->net_revenue;
            $cogs = (float) $r->historical_cogs;
            $gp = (float) $r->gross_profit;
            $margin = $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0;
            $markup = $cogs > 0 ? round(($gp / $cogs) * 100, 2) : 0.0;
            $status = $gp < 0 ? 'Loss-Making' : ($margin < 10 ? 'Low Margin' : 'Profitable');

            return [
                'product_id' => (int) $r->product_id,
                'product_name' => $r->product_name,
                'sku' => $r->sku,
                'category_name' => $r->category_name,
                'brand_name' => $r->brand_name,
                'unit_name' => $r->unit_name,
                'sold_qty' => (float) $r->sold_qty,
                'net_revenue' => $rev,
                'historical_cogs' => $cogs,
                'gross_profit' => $gp,
                'gross_margin' => $margin,
                'markup' => $markup,
                'current_selling_price' => (float) $r->current_selling_price,
                'latest_cost_price' => (float) $r->latest_cost_price,
                'status' => $status,
            ];
        })->values()->all();

        usort($allRows, fn ($a, $b) => $b['gross_profit'] <=> $a['gross_profit']);

        $total = count($allRows);
        $page = $filters['page'];
        $perPage = $filters['per_page'];
        $rows = array_slice($allRows, ($page - 1) * $perPage, $perPage);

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

    public function categoriesBrands(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines')) {
            return ['rows' => []];
        }

        $isBrand = ($filters['group_by'] ?? 'categories') === 'brands';

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->groupBy($isBrand ? 'br.id' : 'cat.id', $isBrand ? 'br.name' : 'cat.name')
            ->selectRaw(
                ($isBrand ? 'br.id as group_id, COALESCE(br.name, "Unbranded") as group_name,' : 'cat.id as group_id, COALESCE(cat.name, "Uncategorized") as group_name,') . '
                COUNT(DISTINCT p.id) as sold_variants,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            '
            )
            ->orderByDesc('gross_profit')
            ->get()
            ->map(function ($r) {
                $rev = (float) $r->net_revenue;
                $gp = (float) $r->gross_profit;
                return [
                    'group_id' => $r->group_id ? (int) $r->group_id : null,
                    'group_name' => $r->group_name,
                    'sold_variants' => (int) $r->sold_variants,
                    'net_revenue' => $rev,
                    'historical_cogs' => (float) $r->historical_cogs,
                    'gross_profit' => $gp,
                    'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function shops(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines') || !Schema::hasTable('shops')) {
            return ['rows' => []];
        }

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->leftJoin('shops as s', 's.id', '=', 'si.shop_id')
            ->groupBy('si.shop_id', 's.name')
            ->selectRaw('
                si.shop_id,
                COALESCE(s.name, "Main / Unassigned") as shop_name,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            ')
            ->orderByDesc('gross_profit')
            ->get()
            ->map(function ($r) use ($businessId, $filters) {
                $rev = (float) $r->net_revenue;
                $gp = (float) $r->gross_profit;
                $expenses = Schema::hasTable('grocery_expenses') && $r->shop_id
                    ? (float) DB::table('grocery_expenses')
                        ->where('business_id', $businessId)
                        ->where('shop_id', $r->shop_id)
                        ->whereNotIn('status', ['cancelled', 'reversed'])
                        ->whereDate('expense_date', '>=', $filters['from_date'])
                        ->whereDate('expense_date', '<=', $filters['to_date'])
                        ->sum('total_amount')
                    : 0.0;

                return [
                    'shop_id' => $r->shop_id ? (int) $r->shop_id : null,
                    'shop_name' => $r->shop_name,
                    'net_revenue' => $rev,
                    'historical_cogs' => (float) $r->historical_cogs,
                    'gross_profit' => $gp,
                    'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                    'direct_expenses' => $expenses,
                    'operating_profit' => round($gp - $expenses, 2),
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function salesChannels(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines')) {
            return ['rows' => []];
        }

        $channelExpr = Schema::hasColumn('grocery_sale_invoices', 'sales_type') ? 'si.sales_type' : '"retail"';

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->groupBy(DB::raw($channelExpr))
            ->selectRaw("
                COALESCE({$channelExpr}, \"retail\") as channel,
                COUNT(DISTINCT si.id) as invoice_count,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            ")
            ->get()
            ->map(function ($r) {
                $rev = (float) $r->net_revenue;
                $gp = (float) $r->gross_profit;
                return [
                    'channel' => ucfirst((string) $r->channel),
                    'invoice_count' => (int) $r->invoice_count,
                    'net_revenue' => $rev,
                    'historical_cogs' => (float) $r->historical_cogs,
                    'gross_profit' => $gp,
                    'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function customers(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines') || !Schema::hasTable('grocery_customers')) {
            return ['rows' => []];
        }

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->leftJoin('grocery_customers as cu', 'cu.id', '=', 'si.customer_id')
            ->groupBy('si.customer_id', 'cu.name')
            ->selectRaw('
                si.customer_id,
                COALESCE(cu.name, "Walk-in Customer") as customer_name,
                COUNT(DISTINCT si.id) as invoice_count,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            ')
            ->orderByDesc('gross_profit')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $rev = (float) $r->net_revenue;
                $gp = (float) $r->gross_profit;
                return [
                    'customer_id' => $r->customer_id ? (int) $r->customer_id : null,
                    'customer_name' => $r->customer_name,
                    'invoice_count' => (int) $r->invoice_count,
                    'net_revenue' => $rev,
                    'historical_cogs' => (float) $r->historical_cogs,
                    'gross_profit' => $gp,
                    'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function costPrices(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_products')) {
            return ['rows' => []];
        }

        $rows = DB::table('grocery_products as p')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->where('p.business_id', $businessId)
            ->when(!empty($filters['product_id']), fn ($q) => $q->where('p.id', $filters['product_id']))
            ->when(!empty($filters['category_id']), fn ($q) => $q->where('p.category_id', $filters['category_id']))
            ->select([
                'p.id as product_id',
                'p.name as product_name',
                'cat.name as category_name',
            ])
            ->orderBy('p.name')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $cost = 0.0;
                $sell = 0.0;
                $estProfit = round($sell - $cost, 2);
                $estMargin = $sell > 0 ? round(($estProfit / $sell) * 100, 2) : 0.0;
                $estMarkup = $cost > 0 ? round(($estProfit / $cost) * 100, 2) : 0.0;

                return [
                    'product_id' => (int) $r->product_id,
                    'product_name' => $r->product_name,
                    'sku' => '',
                    'category_name' => $r->category_name ?? 'Uncategorized',
                    'cost_price' => $cost,
                    'selling_price' => $sell,
                    'est_profit' => $estProfit,
                    'est_margin' => $estMargin,
                    'est_markup' => $estMarkup,
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function discountsReturns(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines')) {
            return ['rows' => []];
        }

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->groupBy('p.id', 'p.name')
            ->selectRaw('
                p.id as product_id,
                p.name as product_name,
                COALESCE(MAX(sil.sku_snapshot), "") as sku,
                COALESCE(SUM(sil.final_line_amount + sil.line_discount_amount), 0) as gross_sales,
                COALESCE(SUM(sil.line_discount_amount), 0) as line_discounts,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
            ')
            ->orderByDesc('line_discounts')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $rev = (float) $r->net_revenue;
                $gp = (float) $r->gross_profit;
                return [
                    'product_id' => (int) $r->product_id,
                    'product_name' => $r->product_name,
                    'sku' => '',
                    'gross_sales' => (float) $r->gross_sales,
                    'line_discounts' => (float) $r->line_discounts,
                    'net_revenue' => $rev,
                    'historical_cogs' => (float) $r->historical_cogs,
                    'gross_profit' => $gp,
                    'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                ];
            })
            ->values()
            ->all();

        return ['rows' => $rows];
    }

    public function marginAlerts(int $businessId, array $filters): array
    {
        $products = $this->products($businessId, array_merge($filters, ['per_page' => 100]))['rows'];
        $alerts = array_values(array_filter($products, fn ($p) => $p['gross_profit'] < 0 || $p['gross_margin'] < 10));

        return [
            'rows' => $alerts,
            'loss_making_count' => count(array_filter($alerts, fn ($a) => $a['gross_profit'] < 0)),
            'low_margin_count' => count(array_filter($alerts, fn ($a) => $a['gross_profit'] >= 0 && $a['gross_margin'] < 10)),
        ];
    }

    public function reconciliation(int $businessId, array $filters): array
    {
        if (!Schema::hasTable('grocery_sale_invoice_lines')) {
            return ['rows' => [], 'missing_cost_lines' => 0];
        }

        $rows = $this->lineBaseQuery($businessId, $filters)
            ->select([
                'si.id as invoice_id',
                'si.invoice_number',
                'si.invoice_date',
                'p.name as product_name',
                'sil.final_line_amount as recorded_revenue',
                'sil.allocated_cost_total as recorded_cogs',
            ])
            ->orderByDesc('si.invoice_date')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $rev = (float) $r->recorded_revenue;
                $cogs = $r->recorded_cogs !== null ? (float) $r->recorded_cogs : null;
                $hasCost = $cogs !== null;
                return [
                    'invoice_id' => (int) $r->invoice_id,
                    'invoice_number' => $r->invoice_number,
                    'invoice_date' => $r->invoice_date,
                    'product_name' => $r->product_name,
                    'recorded_revenue' => $rev,
                    'recorded_cogs' => $cogs ?? 0.0,
                    'gross_profit' => $hasCost ? round($rev - $cogs, 2) : 0.0,
                    'cost_completeness' => $hasCost ? 'Complete' : 'Missing Cost',
                ];
            })
            ->values()
            ->all();

        $missingCount = count(array_filter($rows, fn ($r) => $r['cost_completeness'] === 'Missing Cost'));

        return [
            'rows' => $rows,
            'missing_cost_lines' => $missingCount,
        ];
    }
}
