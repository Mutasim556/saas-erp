<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ReportCenterService
{
    public function catalog(): array
    {
        return [
            ['id' => 'sales', 'title' => 'Sales Reports', 'category' => 'Sales', 'description' => 'Daily, monthly, product, and cashier sales analytics.', 'href' => '/grocery/reports/sales'],
            ['id' => 'purchases', 'title' => 'Purchase Reports', 'category' => 'Purchases', 'description' => 'Procurement costs, supplier purchases, and landed cost analysis.', 'href' => '/grocery/reports/purchases'],
            ['id' => 'inventory', 'title' => 'Inventory Reports', 'category' => 'Inventory', 'description' => 'Stock valuation, aging, expiry, and low-stock analytics.', 'href' => '/grocery/reports/inventory'],
            ['id' => 'customers', 'title' => 'Customer Reports', 'category' => 'Customers', 'description' => 'Customer performance, credit sales, and receivables aging.', 'href' => '/grocery/reports/customers'],
            ['id' => 'suppliers', 'title' => 'Supplier Due Reports', 'category' => 'Suppliers', 'description' => 'Supplier performance, payables aging, and settlements.', 'href' => '/grocery/reports/suppliers'],
            ['id' => 'expenses', 'title' => 'Expense Reports', 'category' => 'Expenses', 'description' => 'Operating cost analytics, category spend, and reconciliation.', 'href' => '/grocery/reports/expenses'],
            ['id' => 'profitability', 'title' => 'Profitability Reports', 'category' => 'Profitability', 'description' => 'Historical COGS, gross margin, and product profitability.', 'href' => '/grocery/reports/profitability'],
            ['id' => 'stock-movements', 'title' => 'Stock Movement Reports', 'category' => 'Stock Movements', 'description' => 'Inventory receipts, deductions, transfers, and reconciliation.', 'href' => '/grocery/reports/stock-movements'],
        ];
    }

    public function datasets(): array
    {
        return [
            [
                'id' => 'sales_lines',
                'label' => 'Sales Line Items',
                'category' => 'Sales',
                'grain' => 'One record per posted sales line item',
                'fields' => [
                    ['id' => 'product_name', 'label' => 'Product', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'category_name', 'label' => 'Category', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'invoice_date', 'label' => 'Posting Date', 'type' => 'date', 'group' => 'Dates'],
                    ['id' => 'sold_qty', 'label' => 'Net Quantity', 'type' => 'quantity', 'group' => 'Quantity Measures'],
                    ['id' => 'net_revenue', 'label' => 'Net Revenue', 'type' => 'financial', 'group' => 'Financial Measures'],
                    ['id' => 'historical_cogs', 'label' => 'Historical COGS', 'type' => 'financial', 'group' => 'Financial Measures'],
                    ['id' => 'gross_profit', 'label' => 'Gross Profit', 'type' => 'financial', 'group' => 'Financial Measures'],
                    ['id' => 'gross_margin', 'label' => 'Gross Margin %', 'type' => 'financial', 'group' => 'Financial Measures'],
                ],
            ],
            [
                'id' => 'expenses',
                'label' => 'Operating Expenses',
                'category' => 'Expenses',
                'grain' => 'One record per operating expense entry',
                'fields' => [
                    ['id' => 'expense_ref', 'label' => 'Expense Ref', 'type' => 'reference', 'group' => 'Reference Fields'],
                    ['id' => 'title', 'label' => 'Title', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'expense_date', 'label' => 'Expense Date', 'type' => 'date', 'group' => 'Dates'],
                    ['id' => 'status', 'label' => 'Status', 'type' => 'status', 'group' => 'Status'],
                    ['id' => 'total_amount', 'label' => 'Total Amount', 'type' => 'financial', 'group' => 'Financial Measures'],
                    ['id' => 'paid_amount', 'label' => 'Paid Amount', 'type' => 'financial', 'group' => 'Financial Measures'],
                    ['id' => 'outstanding_amount', 'label' => 'Outstanding', 'type' => 'financial', 'group' => 'Financial Measures'],
                ],
            ],
            [
                'id' => 'stock_movements',
                'label' => 'Stock Movements',
                'category' => 'Inventory',
                'grain' => 'One record per inventory stock movement',
                'fields' => [
                    ['id' => 'product_name', 'label' => 'Product', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'movement_type', 'label' => 'Movement Type', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'direction', 'label' => 'Direction', 'type' => 'status', 'group' => 'Status'],
                    ['id' => 'warehouse_name', 'label' => 'Warehouse', 'type' => 'dimension', 'group' => 'Dimensions'],
                    ['id' => 'created_at', 'label' => 'Movement Date', 'type' => 'date', 'group' => 'Dates'],
                    ['id' => 'base_quantity', 'label' => 'Base Quantity', 'type' => 'quantity', 'group' => 'Quantity Measures'],
                ],
            ],
        ];
    }

    public function templates(): array
    {
        return [
            [
                'id' => 'tpl_product_profitability',
                'title' => 'Product Profitability',
                'description' => 'Net revenue, historical COGS, gross profit, and weighted margin by product.',
                'dataset' => 'sales_lines',
                'fields' => ['product_name', 'category_name', 'sold_qty', 'net_revenue', 'historical_cogs', 'gross_profit', 'gross_margin'],
            ],
            [
                'id' => 'tpl_expense_register',
                'title' => 'Daily Operating Expenses',
                'description' => 'Expense references, titles, settlement status, and outstanding dues.',
                'dataset' => 'expenses',
                'fields' => ['expense_ref', 'title', 'expense_date', 'status', 'total_amount', 'paid_amount', 'outstanding_amount'],
            ],
            [
                'id' => 'tpl_stock_movements',
                'title' => 'Warehouse Stock Movement',
                'description' => 'Inbound and outbound stock movements across warehouses.',
                'dataset' => 'stock_movements',
                'fields' => ['product_name', 'movement_type', 'direction', 'warehouse_name', 'created_at', 'base_quantity'],
            ],
        ];
    }

    public function resolvePeriodDates(string $period, ?string $from, ?string $to): array
    {
        $today = Carbon::today();
        return match ($period) {
            'today' => [$today->toDateString(), $today->toDateString()],
            'yesterday' => [$today->copy()->subDay()->toDateString(), $today->copy()->subDay()->toDateString()],
            'last_7_days' => [$today->copy()->subDays(6)->toDateString(), $today->toDateString()],
            'last_30_days' => [$today->copy()->subDays(29)->toDateString(), $today->toDateString()],
            'last_month' => [$today->copy()->subMonthNoOverflow()->startOfMonth()->toDateString(), $today->copy()->subMonthNoOverflow()->endOfMonth()->toDateString()],
            'this_year' => [$today->copy()->startOfYear()->toDateString(), $today->copy()->endOfYear()->toDateString()],
            'custom' => [$from ?: $today->copy()->startOfMonth()->toDateString(), $to ?: $today->toDateString()],
            default => [$today->copy()->startOfMonth()->toDateString(), $today->copy()->endOfMonth()->toDateString()],
        };
    }

    public function executeReport(int $businessId, array $config): array
    {
        $datasetId = (string) ($config['dataset'] ?? 'sales_lines');
        $period = (string) ($config['period'] ?? 'this_month');
        [$fromDate, $toDate] = $this->resolvePeriodDates($period, $config['from_date'] ?? null, $config['to_date'] ?? null);
        $page = max(1, (int) ($config['page'] ?? 1));
        $perPage = in_array((int) ($config['per_page'] ?? 10), [10, 25, 50, 100], true) ? (int) $config['per_page'] : 10;

        $allRows = $this->fetchDatasetRows($businessId, $datasetId, $fromDate, $toDate);

        // Apply allowlisted in-memory filters safely
        $filters = is_array($config['filters'] ?? null) ? $config['filters'] : [];
        foreach ($filters as $f) {
            $field = $f['field'] ?? '';
            $op = $f['operator'] ?? 'contains';
            $val = (string) ($f['value'] ?? '');
            if ($field === '' || $val === '') {
                continue;
            }
            $allRows = array_values(array_filter($allRows, function ($row) use ($field, $op, $val) {
                $cell = $row[$field] ?? '';
                return match ($op) {
                    'equals' => strtolower((string) $cell) === strtolower($val),
                    'not_equals' => strtolower((string) $cell) !== strtolower($val),
                    'gt' => (float) $cell > (float) $val,
                    'lt' => (float) $cell < (float) $val,
                    default => str_contains(strtolower((string) $cell), strtolower($val)),
                };
            }));
        }

        // Apply sorting
        $sortBy = (string) ($config['sort_by'] ?? '');
        $sortDir = strtolower((string) ($config['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';
        if ($sortBy !== '' && count($allRows) > 0 && array_key_exists($sortBy, $allRows[0])) {
            usort($allRows, function ($a, $b) use ($sortBy, $sortDir) {
                $cmp = $a[$sortBy] <=> $b[$sortBy];
                return $sortDir === 'asc' ? $cmp : -$cmp;
            });
        }

        $total = count($allRows);
        $rows = array_slice($allRows, ($page - 1) * $perPage, $perPage);

        $kpis = $this->computeKpis($datasetId, $allRows);

        return [
            'rows' => $rows,
            'kpis' => $kpis,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
            'from_date' => $fromDate,
            'to_date' => $toDate,
            'executed_at' => now()->toDateTimeString(),
        ];
    }

    private function fetchDatasetRows(int $businessId, string $datasetId, string $fromDate, string $toDate): array
    {
        if ($datasetId === 'expenses' && Schema::hasTable('grocery_expenses')) {
            return DB::table('grocery_expenses')
                ->where('business_id', $businessId)
                ->whereDate('expense_date', '>=', $fromDate)
                ->whereDate('expense_date', '<=', $toDate)
                ->orderByDesc('expense_date')
                ->limit(500)
                ->get(['expense_ref', 'title', 'expense_date', 'status', 'total_amount', 'paid_amount', 'outstanding_amount'])
                ->map(fn ($r) => [
                    'expense_ref' => $r->expense_ref,
                    'title' => $r->title,
                    'expense_date' => $r->expense_date,
                    'status' => $r->status,
                    'total_amount' => (float) $r->total_amount,
                    'paid_amount' => (float) $r->paid_amount,
                    'outstanding_amount' => (float) $r->outstanding_amount,
                ])
                ->all();
        }

        if ($datasetId === 'stock_movements' && Schema::hasTable('grocery_stock_movements')) {
            return DB::table('grocery_stock_movements as m')
                ->leftJoin('grocery_product_variants as v', 'v.id', '=', 'm.variant_id')
                ->leftJoin('grocery_products as p', 'p.id', '=', 'v.product_id')
                ->leftJoin('warehouses as w', 'w.id', '=', 'm.warehouse_id')
                ->where('m.business_id', $businessId)
                ->whereDate('m.created_at', '>=', $fromDate)
                ->whereDate('m.created_at', '<=', $toDate)
                ->orderByDesc('m.id')
                ->limit(500)
                ->get(['p.name as product_name', 'm.movement_type', 'm.direction', 'w.name as warehouse_name', 'm.created_at', 'm.base_quantity'])
                ->map(fn ($r) => [
                    'product_name' => $r->product_name ?? 'Unknown',
                    'movement_type' => $r->movement_type,
                    'direction' => $r->direction,
                    'warehouse_name' => $r->warehouse_name ?? '-',
                    'created_at' => $r->created_at,
                    'base_quantity' => (float) $r->base_quantity,
                ])
                ->all();
        }

        if (Schema::hasTable('grocery_sale_invoice_lines') && Schema::hasTable('grocery_sale_invoices')) {
            return DB::table('grocery_sale_invoice_lines as sil')
                ->join('grocery_sale_invoices as si', 'si.id', '=', 'sil.sale_invoice_id')
                ->join('grocery_products as p', 'p.id', '=', 'sil.product_id')
                ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
                ->where('si.business_id', $businessId)
                ->whereDate('si.invoice_date', '>=', $fromDate)
                ->whereDate('si.invoice_date', '<=', $toDate)
                ->groupBy('p.id', 'p.name', 'cat.name', 'si.invoice_date')
                ->selectRaw('
                    p.name as product_name,
                    COALESCE(cat.name, "Uncategorized") as category_name,
                    si.invoice_date as invoice_date,
                    COALESCE(SUM(sil.base_quantity), 0) as sold_qty,
                    COALESCE(SUM(sil.final_line_amount), 0) as net_revenue,
                    COALESCE(SUM(COALESCE(sil.allocated_cost_total, 0)), 0) as historical_cogs,
                    COALESCE(SUM(sil.final_line_amount - COALESCE(sil.allocated_cost_total, 0)), 0) as gross_profit
                ')
                ->limit(500)
                ->get()
                ->map(function ($r) {
                    $rev = (float) $r->net_revenue;
                    $gp = (float) $r->gross_profit;
                    return [
                        'product_name' => $r->product_name,
                        'category_name' => $r->category_name,
                        'invoice_date' => $r->invoice_date,
                        'sold_qty' => (float) $r->sold_qty,
                        'net_revenue' => $rev,
                        'historical_cogs' => (float) $r->historical_cogs,
                        'gross_profit' => $gp,
                        'gross_margin' => $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0,
                    ];
                })
                ->all();
        }

        return [];
    }

    private function computeKpis(string $datasetId, array $rows): array
    {
        $count = count($rows);
        if ($datasetId === 'expenses') {
            $total = array_sum(array_column($rows, 'total_amount'));
            $paid = array_sum(array_column($rows, 'paid_amount'));
            $due = array_sum(array_column($rows, 'outstanding_amount'));
            return [
                ['label' => 'Total Expenses', 'value' => $total, 'format' => 'money', 'variant' => 'amber'],
                ['label' => 'Total Paid', 'value' => $paid, 'format' => 'money', 'variant' => 'blue'],
                ['label' => 'Outstanding', 'value' => $due, 'format' => 'money', 'variant' => 'rose'],
                ['label' => 'Records', 'value' => $count, 'format' => 'number', 'variant' => 'teal'],
            ];
        }

        if ($datasetId === 'stock_movements') {
            $inCount = count(array_filter($rows, fn ($r) => ($r['direction'] ?? '') === 'in'));
            $outCount = count(array_filter($rows, fn ($r) => ($r['direction'] ?? '') === 'out'));
            return [
                ['label' => 'Total Movements', 'value' => $count, 'format' => 'number', 'variant' => 'indigo'],
                ['label' => 'Inbound', 'value' => $inCount, 'format' => 'number', 'variant' => 'emerald'],
                ['label' => 'Outbound', 'value' => $outCount, 'format' => 'number', 'variant' => 'rose'],
            ];
        }

        $rev = array_sum(array_column($rows, 'net_revenue'));
        $cogs = array_sum(array_column($rows, 'historical_cogs'));
        $gp = round($rev - $cogs, 2);
        $margin = $rev > 0 ? round(($gp / $rev) * 100, 2) : 0.0;

        return [
            ['label' => 'Net Revenue', 'value' => $rev, 'format' => 'money', 'variant' => 'blue'],
            ['label' => 'Historical COGS', 'value' => $cogs, 'format' => 'money', 'variant' => 'amber'],
            ['label' => 'Gross Profit', 'value' => $gp, 'format' => 'money', 'variant' => 'emerald'],
            ['label' => 'Gross Margin', 'value' => $margin, 'format' => 'percent', 'variant' => 'violet'],
            ['label' => 'Records', 'value' => $count, 'format' => 'number', 'variant' => 'teal'],
        ];
    }
}
