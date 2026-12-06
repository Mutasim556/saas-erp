<?php

namespace Modules\Grocery\Services;

use Modules\Business\Models\Shop;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Modules\Grocery\Models\Brand;
use Modules\Grocery\Models\Category;
use Modules\Grocery\Models\CustomerGroup;
use Modules\Grocery\Models\PaymentMethod;
use Modules\Grocery\Models\SaleInvoice;

class SalesReportService
{
    public function __construct(
        private readonly CogsReportingService $cogsService,
        private readonly ProfitabilityReportingService $profitabilityService,
    ) {
    }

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
            'preset' => $preset,
            'from_date' => $fromDate,
            'to_date' => $toDate,
            'shop_id' => ! empty($input['shop_id']) ? (int) $input['shop_id'] : null,
            'warehouse_id' => ! empty($input['warehouse_id']) ? (int) $input['warehouse_id'] : null,
            'sales_type' => ! empty($input['sales_type']) ? (string) $input['sales_type'] : null,
            'category_id' => ! empty($input['category_id']) ? (int) $input['category_id'] : null,
            'brand_id' => ! empty($input['brand_id']) ? (int) $input['brand_id'] : null,
            'customer_id' => ! empty($input['customer_id']) ? (int) $input['customer_id'] : null,
            'customer_group_id' => ! empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null,
            'cashier_id' => ! empty($input['cashier_id']) ? (int) $input['cashier_id'] : null,
            'payment_method_id' => ! empty($input['payment_method_id']) ? (int) $input['payment_method_id'] : null,
            'settlement_status' => ! empty($input['settlement_status']) ? (string) $input['settlement_status'] : null,
            'search' => trim((string) ($input['search'] ?? '')),
            'granularity' => in_array($input['granularity'] ?? 'daily', ['daily', 'weekly', 'monthly', 'quarterly', 'annual'], true)
                ? (string) ($input['granularity'] ?? 'daily')
                : 'daily',
            'sort_by' => (string) ($input['sort_by'] ?? 'posted_at'),
            'sort_dir' => strtolower((string) ($input['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc',
        ];
    }

    public function filterOptions(int $businessId): array
    {
        return [
            'shops' => Shop::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name])
                ->values(),
            'categories' => Category::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name', 'parent_id'])
                ->map(fn ($c) => ['value' => (string) $c->id, 'label' => $c->name, 'parent_id' => $c->parent_id])
                ->values(),
            'brands' => Brand::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($b) => ['value' => (string) $b->id, 'label' => $b->name])
                ->values(),
            'customer_groups' => CustomerGroup::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($g) => ['value' => (string) $g->id, 'label' => $g->name])
                ->values(),
            'cashiers' => User::query()
                ->join('business_users as bu', 'bu.user_id', '=', 'users.id')
                ->where('bu.business_id', $businessId)
                ->orderBy('users.name')
                ->get(['users.id', 'users.name'])
                ->map(fn ($u) => ['value' => (string) $u->id, 'label' => $u->name])
                ->values(),
            'payment_methods' => PaymentMethod::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($m) => ['value' => (string) $m->id, 'label' => $m->name])
                ->values(),
        ];
    }

    public function overview(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $invoiceAgg = $this->baseInvoiceQuery($businessId, $filters)
            ->selectRaw('
                COUNT(*) as invoice_count,
                COALESCE(SUM(si.gross_subtotal), 0) as gross_sales,
                COALESCE(SUM(si.product_discount_total + si.invoice_discount_amount), 0) as total_discounts,
                COALESCE(SUM(si.total_tax), 0) as total_tax,
                COALESCE(SUM(si.final_total), 0) as original_net_invoice_revenue,
                COALESCE(SUM(si.paid_amount), 0) as confirmed_settlements,
                COALESCE(SUM(si.due_amount), 0) as outstanding_balances,
                COALESCE(SUM(CASE WHEN si.due_amount > 0 THEN si.due_amount ELSE 0 END), 0) as new_credit_sales,
                COALESCE(SUM(CASE WHEN si.pricing_mode = "retail" THEN si.final_total ELSE 0 END), 0) as retail_revenue,
                COALESCE(SUM(CASE WHEN si.pricing_mode = "wholesale" THEN si.final_total ELSE 0 END), 0) as wholesale_revenue
            ')
            ->first();

        $returnAgg = $this->baseReturnQuery($businessId, $filters)
            ->selectRaw('
                COUNT(*) as return_count,
                COALESCE(SUM(sr.net_before_tax_reversed), 0) as return_revenue_adjustment
            ')
            ->first();

        $grossSales = round((float) ($invoiceAgg->gross_sales ?? 0), 2);
        $discounts = round((float) ($invoiceAgg->total_discounts ?? 0), 2);
        $originalNetInvoiceRevenue = round((float) ($invoiceAgg->original_net_invoice_revenue ?? 0), 2);
        $returnAdjustment = round((float) ($returnAgg->return_revenue_adjustment ?? 0), 2);
        $netSalesRevenue = round($originalNetInvoiceRevenue - $returnAdjustment, 2);
        $invoiceCount = (int) ($invoiceAgg->invoice_count ?? 0);
        $avgInvoiceValue = $invoiceCount > 0 ? round($originalNetInvoiceRevenue / $invoiceCount, 2) : 0.0;

        $cogsData = $canViewCost
            ? $this->cogsService->dashboard($businessId, $filters)
            : null;

        $netCogs = $canViewCost ? round((float) ($cogsData['summary']['net_cogs'] ?? 0), 2) : null;
        $grossProfit = $canViewCost ? round($netSalesRevenue - $netCogs, 2) : null;
        $grossMargin = ($canViewCost && $netSalesRevenue > 0)
            ? round(($grossProfit / $netSalesRevenue) * 100, 2)
            : null;

        $paymentReceiptsTotal = round((float) $this->basePaymentQuery($businessId, $filters)
            ->selectRaw('COALESCE(SUM(sp.net_total_retained), 0) as total')
            ->value('total'), 2);

        $trend = $this->buildTrendSeries($businessId, $filters, $canViewCost);
        $paymentBreakdown = $this->basePaymentQuery($businessId, $filters)
            ->selectRaw('
                SUM(sp.net_cash_retained) as cash_amount,
                SUM(sp.net_electronic_retained) as electronic_amount,
                COUNT(*) as tx_count
            ')
            ->first();
        $paymentBreakdown = collect([
            ['method' => 'Cash', 'amount' => round((float) ($paymentBreakdown->cash_amount ?? 0), 2), 'count' => (int) ($paymentBreakdown->tx_count ?? 0)],
            ['method' => 'Electronic / Non-Cash', 'amount' => round((float) ($paymentBreakdown->electronic_amount ?? 0), 2), 'count' => (int) ($paymentBreakdown->tx_count ?? 0)],
        ])->filter(fn ($r) => $r['amount'] > 0)->values();

        $topProducts = $this->products($businessId, $filters, 5, $canViewCost)->items();
        $recentInvoices = $this->register($businessId, $filters, 8, $canViewCost)->items();
        $locations = $this->locations($businessId, $filters, $canViewCost);

        return [
            'kpis' => [
                'net_sales_revenue' => $netSalesRevenue,
                'gross_profit' => $grossProfit,
                'gross_margin' => $grossMargin,
                'posted_invoices' => $invoiceCount,
                'sales_discounts' => $discounts,
                'sales_returns' => $returnAdjustment,
                'average_invoice_value' => $avgInvoiceValue,
                'gross_sales' => $grossSales,
                'original_net_invoice_revenue' => $originalNetInvoiceRevenue,
                'net_cogs' => $netCogs,
            ],
            'secondary' => [
                'confirmed_sales_receipts' => $paymentReceiptsTotal,
                'new_credit_sales' => round((float) ($invoiceAgg->new_credit_sales ?? 0), 2),
                'outstanding_invoice_balances' => round((float) ($invoiceAgg->outstanding_balances ?? 0), 2),
                'return_transaction_count' => (int) ($returnAgg->return_count ?? 0),
                'retail_revenue' => round((float) ($invoiceAgg->retail_revenue ?? 0), 2),
                'wholesale_revenue' => round((float) ($invoiceAgg->wholesale_revenue ?? 0), 2),
            ],
            'completeness' => $canViewCost ? ($cogsData['completeness'] ?? [
                'total_lines' => 0,
                'verified_lines' => 0,
                'missing_lines' => 0,
                'coverage_percent' => null,
                'status' => 'no_data',
            ]) : null,
            'trend' => $trend,
            'payment_breakdown' => $paymentBreakdown,
            'top_products' => $topProducts,
            'recent_invoices' => $recentInvoices,
            'shop_performance' => $locations['shops'],
            'cashier_performance' => $locations['cashiers'],
        ];
    }

    public function register(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'si.customer_id')
            ->leftJoin('shops as s', 's.id', '=', 'si.shop_id')
            ->leftJoin('users as u', 'u.id', '=', 'si.cashier_user_id')
            ->select([
                'si.id',
                'si.invoice_number',
                'si.posted_at',
                'si.pricing_mode as sale_type',
                'si.document_status as status',
                'si.payment_status',
                'si.gross_subtotal',
                DB::raw('(si.product_discount_total + si.invoice_discount_amount) as discount_total'),
                'si.total_tax as tax_total',
                'si.final_total as grand_total',
                'si.paid_amount as paid_total',
                'si.due_amount as due_total',
                DB::raw('COALESCE(c.name, "Walk-in Customer") as customer_name'),
                DB::raw('COALESCE(c.customer_type, "walk_in") as customer_type'),
                DB::raw('COALESCE(s.name, "Main Shop") as shop_name'),
                DB::raw('COALESCE(u.name, "System") as cashier_name'),
                DB::raw('(SELECT COUNT(*) FROM grocery_sale_invoice_lines sil WHERE sil.sale_invoice_id = si.id) as item_count'),
                DB::raw('COALESCE((SELECT SUM(sr.net_before_tax_reversed) FROM grocery_sales_returns sr WHERE sr.sale_invoice_id = si.id AND sr.document_status = "posted"), 0) as return_adjustment'),
            ]);

        if ($canViewCost) {
            $query->addSelect([
                DB::raw('COALESCE((SELECT SUM(sil.allocated_cost_total) FROM grocery_sale_invoice_lines sil WHERE sil.sale_invoice_id = si.id), 0) as original_cogs'),
            ]);
        }

        $allowedSorts = [
            'posted_at' => 'si.posted_at',
            'invoice_number' => 'si.invoice_number',
            'grand_total' => 'si.final_total',
            'due_total' => 'si.due_amount',
        ];
        $sortCol = $allowedSorts[$filters['sort_by'] ?? 'posted_at'] ?? 'si.posted_at';
        $sortDir = $filters['sort_dir'] ?? 'desc';

        return $query->orderBy($sortCol, $sortDir)
            ->paginate($perPage)
            ->through(function ($row) use ($canViewCost) {
                $netRevenue = round((float) $row->grand_total - (float) $row->return_adjustment, 2);
                $item = [
                    'id' => (int) $row->id,
                    'invoice_number' => $row->invoice_number,
                    'posted_at' => $row->posted_at,
                    'customer_name' => $row->customer_name,
                    'customer_type' => $row->customer_type,
                    'shop_name' => $row->shop_name,
                    'cashier_name' => $row->cashier_name,
                    'sale_type' => $row->sale_type ?? 'retail',
                    'item_count' => (int) $row->item_count,
                    'gross_sales' => round((float) $row->gross_subtotal, 2),
                    'discount' => round((float) $row->discount_total, 2),
                    'tax' => round((float) $row->tax_total, 2),
                    'original_total' => round((float) $row->grand_total, 2),
                    'return_adjustment' => round((float) $row->return_adjustment, 2),
                    'net_revenue' => $netRevenue,
                    'confirmed_settlement' => round((float) $row->paid_total, 2),
                    'outstanding_balance' => round((float) $row->due_total, 2),
                    'payment_status' => $row->payment_status,
                    'status' => $row->status,
                ];

                if ($canViewCost) {
                    $cogs = round((float) ($row->original_cogs ?? 0), 2);
                    $profit = round($netRevenue - $cogs, 2);
                    $item['historical_cogs'] = $cogs;
                    $item['gross_profit'] = $profit;
                    $item['gross_margin'] = $netRevenue > 0 ? round(($profit / $netRevenue) * 100, 2) : null;
                }

                return $item;
            });
    }

    public function periodic(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = $this->buildTrendSeries($businessId, $filters, $canViewCost);
        $totalRevenue = round(collect($rows)->sum('net_revenue'), 2);
        $totalInvoices = (int) collect($rows)->sum('invoice_count');
        $totalReturns = round(collect($rows)->sum('returns'), 2);
        $totalProfit = $canViewCost ? round(collect($rows)->sum('gross_profit'), 2) : null;
        $days = max(1, Carbon::parse($filters['from_date'])->diffInDays(Carbon::parse($filters['to_date'])) + 1);
        $highest = collect($rows)->sortByDesc('net_revenue')->first();

        return [
            'kpis' => [
                'total_net_revenue' => $totalRevenue,
                'gross_profit' => $totalProfit,
                'total_invoices' => $totalInvoices,
                'average_daily_revenue' => round($totalRevenue / $days, 2),
                'evaluated_days' => $days,
                'highest_period' => $highest ? $highest['period'] : '—',
                'highest_period_revenue' => $highest ? $highest['net_revenue'] : 0,
                'sales_returns' => $totalReturns,
            ],
            'rows' => $rows,
        ];
    }

    public function products(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_sale_invoice_lines as sil')
            ->join('grocery_sale_invoices as si', 'si.id', '=', 'sil.sale_invoice_id')
            ->join('grocery_products as p', 'p.id', '=', 'sil.product_id')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->leftJoin('grocery_brands as br', 'br.id', '=', 'p.brand_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'p.base_unit_id')
            ->where('si.business_id', $businessId)
            ->where('si.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']]);

        $this->applyInvoiceScopes($query, $filters);

        $query->select([
            'p.id as product_id',
            'p.name as product_name',
            DB::raw('COALESCE(MAX(sil.sku_snapshot), "") as sku'),
            DB::raw('COALESCE(cat.name, "Uncategorized") as category_name'),
            DB::raw('COALESCE(br.name, "—") as brand_name'),
            DB::raw('COALESCE(u.short_name, u.name, "pcs") as base_unit'),
            DB::raw('COALESCE(SUM(sil.base_quantity), 0) as sold_qty'),
            DB::raw('COALESCE(SUM(sil.gross_line_amount), 0) as gross_sales'),
            DB::raw('COALESCE(SUM(sil.line_discount_amount + sil.allocated_invoice_discount), 0) as discounts'),
            DB::raw('COALESCE(SUM(sil.final_line_amount), 0) as original_net_revenue'),
            DB::raw('COALESCE((SELECT SUM(sri.base_quantity) FROM grocery_sales_return_lines sri JOIN grocery_sales_returns sr ON sr.id = sri.sales_return_id WHERE sri.product_id = p.id AND sr.business_id = ' . $businessId . ' AND sr.document_status = "posted" AND DATE(sr.return_date) BETWEEN "' . $filters['from_date'] . '" AND "' . $filters['to_date'] . '"), 0) as returned_qty'),
            DB::raw('COALESCE((SELECT SUM(sri.net_before_tax_reversed) FROM grocery_sales_return_lines sri JOIN grocery_sales_returns sr ON sr.id = sri.sales_return_id WHERE sri.product_id = p.id AND sr.business_id = ' . $businessId . ' AND sr.document_status = "posted" AND DATE(sr.return_date) BETWEEN "' . $filters['from_date'] . '" AND "' . $filters['to_date'] . '"), 0) as return_amount'),
        ]);

        if ($canViewCost) {
            $query->addSelect([
                DB::raw('COALESCE(SUM(sil.allocated_cost_total), 0) as original_cogs'),
                DB::raw('COALESCE((SELECT SUM(srca.restored_cost_amount) FROM grocery_sales_return_cost_allocations srca JOIN grocery_sales_returns sr ON sr.id = srca.sales_return_id JOIN grocery_sales_return_lines srl ON srl.id = srca.sales_return_line_id WHERE srl.product_id = p.id AND sr.business_id = ' . $businessId . ' AND sr.document_status = "posted" AND DATE(sr.return_date) BETWEEN "' . $filters['from_date'] . '" AND "' . $filters['to_date'] . '"), 0) as restored_cogs'),
            ]);
        }

        return $query->groupBy('p.id', 'p.name', 'cat.name', 'br.name', 'u.short_name', 'u.name')
            ->orderByDesc('original_net_revenue')
            ->paginate($perPage)
            ->through(function ($row) use ($canViewCost) {
                $netQty = round((float) $row->sold_qty - (float) $row->returned_qty, 3);
                $netRevenue = round((float) $row->original_net_revenue - (float) $row->return_amount, 2);
                $item = [
                    'product_id' => (int) $row->product_id,
                    'product_name' => $row->product_name,
                    'sku' => $row->sku,
                    'category_name' => $row->category_name,
                    'brand_name' => $row->brand_name,
                    'base_unit' => $row->base_unit,
                    'sold_qty' => round((float) $row->sold_qty, 3),
                    'returned_qty' => round((float) $row->returned_qty, 3),
                    'net_qty' => $netQty,
                    'gross_sales' => round((float) $row->gross_sales, 2),
                    'discounts' => round((float) $row->discounts, 2),
                    'returns' => round((float) $row->return_amount, 2),
                    'net_revenue' => $netRevenue,
                ];

                if ($canViewCost) {
                    $netCogs = round((float) $row->original_cogs - (float) $row->restored_cogs, 2);
                    $profit = round($netRevenue - $netCogs, 2);
                    $item['net_cogs'] = $netCogs;
                    $item['gross_profit'] = $profit;
                    $item['gross_margin'] = $netRevenue > 0 ? round(($profit / $netRevenue) * 100, 2) : null;
                }

                return $item;
            });
    }

    public function categories(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = DB::table('grocery_sale_invoice_lines as sil')
            ->join('grocery_sale_invoices as si', 'si.id', '=', 'sil.sale_invoice_id')
            ->join('grocery_products as p', 'p.id', '=', 'sil.product_id')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->where('si.business_id', $businessId)
            ->where('si.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('si.shop_id', $v))
            ->selectRaw('
                COALESCE(cat.id, 0) as category_id,
                COALESCE(cat.name, "Uncategorized") as category_name,
                COUNT(DISTINCT p.id) as products_sold,
                COUNT(sil.id) as line_count,
                COALESCE(SUM(sil.gross_line_amount), 0) as gross_sales,
                COALESCE(SUM(sil.line_discount_amount + sil.allocated_invoice_discount), 0) as discounts,
                COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                COALESCE(SUM(sil.allocated_cost_total), 0) as net_cogs
            ')
            ->groupBy('cat.id', 'cat.name')
            ->orderByDesc('net_revenue')
            ->get();

        $totalRevenue = max(0.01, (float) $rows->sum('net_revenue'));

        $items = $rows->map(function ($r) use ($canViewCost, $totalRevenue) {
            $rev = round((float) $r->net_revenue, 2);
            $item = [
                'category_id' => (int) $r->category_id,
                'category_name' => $r->category_name,
                'products_sold' => (int) $r->products_sold,
                'line_count' => (int) $r->line_count,
                'gross_sales' => round((float) $r->gross_sales, 2),
                'discounts' => round((float) $r->discounts, 2),
                'net_revenue' => $rev,
                'contribution_percent' => round(($rev / $totalRevenue) * 100, 2),
            ];
            if ($canViewCost) {
                $cogs = round((float) $r->net_cogs, 2);
                $profit = round($rev - $cogs, 2);
                $item['net_cogs'] = $cogs;
                $item['gross_profit'] = $profit;
                $item['gross_margin'] = $rev > 0 ? round(($profit / $rev) * 100, 2) : null;
            }
            return $item;
        })->values();

        return [
            'items' => $items,
            'total_revenue' => round((float) $rows->sum('net_revenue'), 2),
            'total_profit' => $canViewCost ? round((float) $items->sum('gross_profit'), 2) : null,
        ];
    }

    public function customers(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'si.customer_id')
            ->leftJoin('grocery_customer_groups as cg', 'cg.id', '=', 'c.customer_group_id')
            ->selectRaw('
                COALESCE(c.id, 0) as customer_id,
                COALESCE(c.name, "Walk-in Customer") as customer_name,
                COALESCE(cg.name, "Walk-in") as group_name,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.final_total), 0) as original_revenue,
                COALESCE(SUM(si.paid_amount), 0) as confirmed_settlement,
                COALESCE(SUM(si.due_amount), 0) as outstanding_balance,
                MAX(si.posted_at) as last_purchase_at
            ')
            ->groupBy('c.id', 'c.name', 'cg.name')
            ->orderByDesc('original_revenue');

        return $query->paginate($perPage)->through(fn ($r) => [
            'customer_id' => (int) $r->customer_id,
            'customer_name' => $r->customer_name,
            'phone' => '—',
            'group_name' => $r->group_name,
            'invoice_count' => (int) $r->invoice_count,
            'original_revenue' => round((float) $r->original_revenue, 2),
            'confirmed_settlement' => round((float) $r->confirmed_settlement, 2),
            'outstanding_balance' => round((float) $r->outstanding_balance, 2),
            'last_purchase_at' => $r->last_purchase_at,
        ]);
    }

    public function locations(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $shops = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('shops as s', 's.id', '=', 'si.shop_id')
            ->selectRaw('
                COALESCE(s.id, 0) as shop_id,
                COALESCE(s.name, "Main Shop") as shop_name,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.product_discount_total + si.invoice_discount_amount), 0) as discounts,
                COALESCE(SUM(si.final_total), 0) as net_revenue,
                COALESCE(SUM(si.paid_amount), 0) as confirmed_receipts,
                COALESCE(SUM(si.due_amount), 0) as new_credit_sales
            ')
            ->groupBy('s.id', 's.name')
            ->orderByDesc('net_revenue')
            ->get()
            ->map(fn ($r) => [
                'shop_id' => (int) $r->shop_id,
                'shop_name' => $r->shop_name,
                'invoice_count' => (int) $r->invoice_count,
                'discounts' => round((float) $r->discounts, 2),
                'net_revenue' => round((float) $r->net_revenue, 2),
                'confirmed_receipts' => round((float) $r->confirmed_receipts, 2),
                'new_credit_sales' => round((float) $r->new_credit_sales, 2),
            ])->values();

        $cashiers = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('users as u', 'u.id', '=', 'si.cashier_user_id')
            ->leftJoin('shops as s', 's.id', '=', 'si.shop_id')
            ->selectRaw('
                COALESCE(u.id, 0) as cashier_id,
                COALESCE(u.name, "System") as cashier_name,
                COALESCE(s.name, "Main Shop") as shop_name,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.product_discount_total + si.invoice_discount_amount), 0) as discounts,
                COALESCE(SUM(si.final_total), 0) as net_revenue,
                COALESCE(SUM(si.paid_amount), 0) as confirmed_receipts
            ')
            ->groupBy('u.id', 'u.name', 's.name')
            ->orderByDesc('net_revenue')
            ->get()
            ->map(function ($r) {
                $count = max(1, (int) $r->invoice_count);
                $rev = round((float) $r->net_revenue, 2);
                return [
                    'cashier_id' => (int) $r->cashier_id,
                    'cashier_name' => $r->cashier_name,
                    'shop_name' => $r->shop_name,
                    'invoice_count' => (int) $r->invoice_count,
                    'discounts' => round((float) $r->discounts, 2),
                    'net_revenue' => $rev,
                    'average_invoice_value' => round($rev / $count, 2),
                    'confirmed_receipts' => round((float) $r->confirmed_receipts, 2),
                ];
            })->values();

        return [
            'shops' => $shops,
            'cashiers' => $cashiers,
        ];
    }

    public function payments(int $businessId, array $filters, int $perPage = 10): array
    {
        $receiptsQuery = $this->basePaymentQuery($businessId, $filters)
            ->leftJoin('grocery_sale_invoices as si', 'si.id', '=', 'sp.sale_invoice_id')
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'si.customer_id')
            ->select([
                'sp.id',
                'sp.payment_date as paid_at',
                'sp.total_confirmed_tendered as tendered_amount',
                'sp.cash_change_amount as change_amount',
                'sp.net_total_retained as retained_amount',
                'sp.net_cash_retained',
                'sp.net_electronic_retained',
                DB::raw('"confirmed" as status'),
                'si.invoice_number',
                DB::raw('COALESCE(c.name, "Walk-in Customer") as customer_name'),
            ])
            ->orderByDesc('sp.payment_date');

        $paginated = $receiptsQuery->paginate($perPage)->through(fn ($r) => [
            'id' => (int) $r->id,
            'paid_at' => $r->paid_at,
            'invoice_number' => $r->invoice_number,
            'customer_name' => $r->customer_name,
            'method_name' => ((float) $r->net_electronic_retained > 0 && (float) $r->net_cash_retained > 0)
                ? 'Mixed'
                : ((float) $r->net_electronic_retained > 0 ? 'Electronic' : 'Cash'),
            'method_type' => (float) $r->net_electronic_retained > 0 ? 'electronic' : 'cash',
            'tendered_amount' => round((float) $r->tendered_amount, 2),
            'change_amount' => round((float) $r->change_amount, 2),
            'retained_amount' => round((float) $r->retained_amount, 2),
            'status' => $r->status,
        ]);

        $summary = $this->basePaymentQuery($businessId, $filters)
            ->selectRaw('
                COALESCE(SUM(sp.net_total_retained), 0) as confirmed_receipts,
                COALESCE(SUM(sp.net_cash_retained), 0) as cash_receipts,
                COALESCE(SUM(sp.net_electronic_retained), 0) as non_cash_receipts
            ')
            ->first();

        return [
            'summary' => [
                'confirmed_receipts' => round((float) ($summary->confirmed_receipts ?? 0), 2),
                'cash_receipts' => round((float) ($summary->cash_receipts ?? 0), 2),
                'non_cash_receipts' => round((float) ($summary->non_cash_receipts ?? 0), 2),
            ],
            'receipts' => $paginated,
        ];
    }

    public function returnsDiscounts(int $businessId, array $filters, int $perPage = 10): array
    {
        $returns = $this->baseReturnQuery($businessId, $filters)
            ->leftJoin('grocery_sale_invoices as si', 'si.id', '=', 'sr.sale_invoice_id')
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'sr.customer_id')
            ->select([
                'sr.id',
                'sr.return_number',
                'sr.return_date as returned_at',
                'sr.net_before_tax_reversed as net_return_total',
                'sr.cash_refund_amount as cash_refund_total',
                DB::raw('0 as receivable_reduction_total'),
                'sr.document_status as status',
                'si.invoice_number',
                DB::raw('COALESCE(c.name, "Walk-in Customer") as customer_name'),
            ])
            ->orderByDesc('sr.return_date')
            ->paginate($perPage)
            ->through(fn ($r) => [
                'id' => (int) $r->id,
                'return_number' => $r->return_number,
                'invoice_number' => $r->invoice_number,
                'returned_at' => $r->returned_at,
                'customer_name' => $r->customer_name,
                'return_revenue' => round((float) $r->net_return_total, 2),
                'cash_refund' => round((float) $r->cash_refund_total, 2),
                'receivable_reduction' => round((float) $r->receivable_reduction_total, 2),
                'status' => $r->status,
            ]);

        $discountInvoices = $this->baseInvoiceQuery($businessId, $filters)
            ->whereRaw('(si.product_discount_total + si.invoice_discount_amount) > 0')
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'si.customer_id')
            ->leftJoin('users as u', 'u.id', '=', 'si.cashier_user_id')
            ->select([
                'si.id',
                'si.invoice_number',
                'si.posted_at',
                'si.gross_subtotal',
                DB::raw('(si.product_discount_total + si.invoice_discount_amount) as discount_total'),
                'si.final_total as grand_total',
                DB::raw('COALESCE(c.name, "Walk-in Customer") as customer_name'),
                DB::raw('COALESCE(u.name, "System") as cashier_name'),
            ])
            ->orderByDesc('discount_total')
            ->limit(25)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_number' => $r->invoice_number,
                'posted_at' => $r->posted_at,
                'customer_name' => $r->customer_name,
                'cashier_name' => $r->cashier_name,
                'gross_revenue' => round((float) $r->gross_subtotal, 2),
                'total_discount' => round((float) $r->discount_total, 2),
                'net_revenue' => round((float) $r->grand_total, 2),
            ])->values();

        return [
            'returns' => $returns,
            'discounts' => $discountInvoices,
        ];
    }

    public function profitability(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return [
                'authorized' => false,
                'summary' => null,
                'products' => null,
            ];
        }

        $dash = $this->profitabilityService->dashboard($businessId, $filters);
        $products = $this->products($businessId, $filters, $perPage, true);

        return [
            'authorized' => true,
            'summary' => $dash['summary'] ?? [],
            'completeness' => $dash['completeness'] ?? [],
            'products' => $products,
        ];
    }

    public function invoiceDetails(int $businessId, int $invoiceId, bool $canViewCost = true): ?array
    {
        $invoice = SaleInvoice::query()
            ->where('business_id', $businessId)
            ->where('id', $invoiceId)
            ->with(['customer', 'shop', 'lines'])
            ->first();

        if (! $invoice) {
            return null;
        }

        return [
            'id' => $invoice->id,
            'invoice_number' => $invoice->invoice_number,
            'posted_at' => optional($invoice->posted_at)->toDateTimeString(),
            'customer_name' => $invoice->customer?->name ?? 'Walk-in Customer',
            'shop_name' => $invoice->shop?->name ?? 'Main Shop',
            'cashier_name' => DB::table('users')->where('id', $invoice->cashier_user_id)->value('name') ?? 'System',
            'sale_type' => $invoice->pricing_mode ?? 'retail',
            'status' => $invoice->document_status,
            'payment_status' => $invoice->payment_status,
            'gross_subtotal' => round((float) $invoice->gross_subtotal, 2),
            'discount_total' => round((float) $invoice->product_discount_total + (float) $invoice->invoice_discount_amount, 2),
            'tax_total' => round((float) $invoice->total_tax, 2),
            'grand_total' => round((float) $invoice->final_total, 2),
            'paid_total' => round((float) $invoice->paid_amount, 2),
            'due_total' => round((float) $invoice->due_amount, 2),
            'lines' => $invoice->lines->map(function ($line) use ($canViewCost) {
                $row = [
                    'id' => $line->id,
                    'product_name' => $line->product_name_snapshot ?? 'Product',
                    'sku' => $line->sku_snapshot ?? '',
                    'quantity' => round((float) $line->quantity, 3),
                    'unit_price' => round((float) $line->unit_price, 2),
                    'discount_amount' => round((float) $line->line_discount_amount + (float) $line->allocated_invoice_discount, 2),
                    'line_total' => round((float) $line->final_line_amount, 2),
                ];
                if ($canViewCost) {
                    $row['total_cost'] = round((float) $line->allocated_cost_total, 2);
                    $row['gross_profit'] = round((float) $line->final_line_amount - (float) $line->allocated_cost_total, 2);
                }
                return $row;
            })->values(),
            'payments' => DB::table('grocery_sale_payments')
                ->where('sale_invoice_id', $invoice->id)
                ->get()
                ->map(fn ($p) => [
                    'id' => (int) $p->id,
                    'method' => ((float) $p->net_electronic_retained > 0 && (float) $p->net_cash_retained > 0)
                        ? 'Mixed'
                        : ((float) $p->net_electronic_retained > 0 ? 'Electronic' : 'Cash'),
                    'retained_amount' => round((float) $p->net_total_retained, 2),
                    'tendered_amount' => round((float) $p->total_confirmed_tendered, 2),
                    'change_amount' => round((float) $p->cash_change_amount, 2),
                    'paid_at' => (string) $p->payment_date,
                ])->values(),
        ];
    }

    private function buildTrendSeries(int $businessId, array $filters, bool $canViewCost): array
    {
        $granularity = $filters['granularity'] ?? 'daily';
        $periodExpr = match ($granularity) {
            'weekly' => 'DATE_FORMAT(si.posted_at, "%x-W%v")',
            'monthly' => 'DATE_FORMAT(si.posted_at, "%Y-%m")',
            'quarterly' => 'CONCAT(YEAR(si.posted_at), "-Q", QUARTER(si.posted_at))',
            'annual' => 'CAST(YEAR(si.posted_at) AS CHAR)',
            default => 'DATE(si.posted_at)',
        };

        $rows = $this->baseInvoiceQuery($businessId, $filters)
            ->selectRaw("
                {$periodExpr} as period,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.gross_subtotal), 0) as gross_sales,
                COALESCE(SUM(si.product_discount_total + si.invoice_discount_amount), 0) as discounts,
                COALESCE(SUM(si.final_total), 0) as net_revenue,
                COALESCE(SUM(si.paid_amount), 0) as confirmed_receipts
            ")
            ->groupByRaw($periodExpr)
            ->orderByRaw($periodExpr)
            ->get();

        return $rows->map(function ($r) use ($canViewCost) {
            $rev = round((float) $r->net_revenue, 2);
            $item = [
                'period' => (string) $r->period,
                'invoice_count' => (int) $r->invoice_count,
                'gross_sales' => round((float) $r->gross_sales, 2),
                'discounts' => round((float) $r->discounts, 2),
                'returns' => 0.0,
                'net_revenue' => $rev,
                'confirmed_receipts' => round((float) $r->confirmed_receipts, 2),
            ];
            if ($canViewCost) {
                $item['net_cogs'] = 0.0;
                $item['gross_profit'] = $rev;
                $item['gross_margin'] = $rev > 0 ? 100.0 : null;
            }
            return $item;
        })->values()->all();
    }

    private function baseInvoiceQuery(int $businessId, array $filters): Builder
    {
        $query = DB::table('grocery_sale_invoices as si')
            ->where('si.business_id', $businessId)
            ->where('si.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']]);

        $this->applyInvoiceScopes($query, $filters);

        return $query;
    }

    private function applyInvoiceScopes(Builder $query, array $filters): void
    {
        if (! empty($filters['shop_id'])) {
            $query->where('si.shop_id', $filters['shop_id']);
        }
        if (! empty($filters['sales_type'])) {
            $query->where('si.pricing_mode', $filters['sales_type']);
        }
        if (! empty($filters['customer_id'])) {
            $query->where('si.customer_id', $filters['customer_id']);
        }
        if (! empty($filters['cashier_id'])) {
            $query->where('si.cashier_user_id', $filters['cashier_id']);
        }
        if (! empty($filters['settlement_status'])) {
            $query->where('si.payment_status', $filters['settlement_status']);
        }
        if (! empty($filters['search'])) {
            $s = '%' . $filters['search'] . '%';
            $query->where(function ($q) use ($s) {
                $q->where('si.invoice_number', 'like', $s)
                    ->orWhereExists(function ($sub) use ($s) {
                        $sub->selectRaw('1')
                            ->from('grocery_customers as gc')
                            ->whereColumn('gc.id', 'si.customer_id')
                            ->where(fn ($c) => $c->where('gc.name', 'like', $s)->orWhere('gc.phone', 'like', $s));
                    });
            });
        }
    }

    private function baseReturnQuery(int $businessId, array $filters): Builder
    {
        return DB::table('grocery_sales_returns as sr')
            ->where('sr.business_id', $businessId)
            ->where('sr.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(sr.return_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('sr.shop_id', $v));
    }

    private function basePaymentQuery(int $businessId, array $filters): Builder
    {
        return DB::table('grocery_sale_payments as sp')
            ->where('sp.business_id', $businessId)
            ->whereBetween(DB::raw('DATE(sp.payment_date)'), [$filters['from_date'], $filters['to_date']]);
    }
}
