<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ExpenseReportService
{
    public function normalizeFilters(array $filters): array
    {
        $period = $filters['period'] ?? 'this_month';
        $today = Carbon::today();

        switch ($period) {
            case 'today':
                $from = $today->copy()->toDateString();
                $to = $today->copy()->toDateString();
                break;
            case 'this_week':
                $from = $today->copy()->startOfWeek()->toDateString();
                $to = $today->copy()->endOfWeek()->toDateString();
                break;
            case 'last_30_days':
                $from = $today->copy()->subDays(29)->toDateString();
                $to = $today->copy()->toDateString();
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

        $perPage = (int) ($filters['per_page'] ?? 15);
        if (!in_array($perPage, [10, 15, 25, 50, 100], true)) {
            $perPage = 15;
        }

        return [
            'tab' => $filters['tab'] ?? 'overview',
            'period' => $period,
            'from_date' => $from,
            'to_date' => $to,
            'shop_id' => !empty($filters['shop_id']) ? (int) $filters['shop_id'] : null,
            'warehouse_id' => !empty($filters['warehouse_id']) ? (int) $filters['warehouse_id'] : null,
            'category_id' => !empty($filters['category_id']) ? (int) $filters['category_id'] : null,
            'status' => $filters['status'] ?? null,
            'payment_status' => $filters['payment_status'] ?? null,
            'search' => trim((string) ($filters['search'] ?? '')),
            'page' => max(1, (int) ($filters['page'] ?? 1)),
            'per_page' => $perPage,
        ];
    }

    public function filterOptions(int $businessId): array
    {
        $shops = DB::table('shops')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
            ->values()
            ->all();

        $warehouses = DB::table('warehouses')
            ->where('business_id', $businessId)
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($r) => ['id' => (int) $r->id, 'name' => $r->name])
            ->values()
            ->all();

        $categories = DB::table('grocery_expense_categories')
            ->where('business_id', $businessId)
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'classification'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->name,
                'classification' => $r->classification,
            ])
            ->values()
            ->all();

        return [
            'shops' => $shops,
            'warehouses' => $warehouses,
            'categories' => $categories,
        ];
    }

    protected function baseExpenseQuery(int $businessId, array $filters)
    {
        $q = DB::table('grocery_expenses as e')
            ->where('e.business_id', $businessId)
            ->whereDate('e.expense_date', '>=', $filters['from_date'])
            ->whereDate('e.expense_date', '<=', $filters['to_date']);

        if (!empty($filters['shop_id'])) {
            $q->where('e.shop_id', $filters['shop_id']);
        }
        if (!empty($filters['warehouse_id'])) {
            $q->where('e.warehouse_id', $filters['warehouse_id']);
        }
        if (!empty($filters['status'])) {
            $q->where('e.status', $filters['status']);
        }
        if (!empty($filters['payment_status'])) {
            $q->where('e.payment_status', $filters['payment_status']);
        }
        if (!empty($filters['category_id'])) {
            $q->whereExists(function ($sub) use ($filters) {
                $sub->select(DB::raw(1))
                    ->from('grocery_expense_lines as l')
                    ->whereColumn('l.expense_id', 'e.id')
                    ->where('l.category_id', $filters['category_id']);
            });
        }
        if (!empty($filters['search'])) {
            $term = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($term) {
                $w->where('e.expense_ref', 'like', $term)
                    ->orWhere('e.title', 'like', $term)
                    ->orWhere('e.payee_name', 'like', $term)
                    ->orWhere('e.external_ref', 'like', $term);
            });
        }

        return $q;
    }

    public function overview(int $businessId, array $filters): array
    {
        $base = $this->baseExpenseQuery($businessId, $filters);

        $summary = (clone $base)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->selectRaw('
                COUNT(*) as total_count,
                COALESCE(SUM(e.total_amount), 0) as total_expenses,
                COALESCE(SUM(e.paid_amount), 0) as total_paid,
                COALESCE(SUM(e.outstanding_amount), 0) as total_outstanding,
                COALESCE(SUM(CASE WHEN e.status IN ("draft", "submitted", "pending_approval") THEN 1 ELSE 0 END), 0) as pending_approval_count,
                COALESCE(SUM(CASE WHEN e.status IN ("draft", "submitted", "pending_approval") THEN e.total_amount ELSE 0 END), 0) as pending_approval_amount
            ')
            ->first();

        $salesTotal = Schema::hasTable('grocery_sale_invoices') && Schema::hasColumn('grocery_sale_invoices', 'total_amount')
            ? (float) DB::table('grocery_sale_invoices')
                ->where('business_id', $businessId)
                ->where('status', 'posted')
                ->whereDate('invoice_date', '>=', $filters['from_date'])
                ->whereDate('invoice_date', '<=', $filters['to_date'])
                ->sum('total_amount')
            : 0.0;

        $totalExpenses = (float) ($summary->total_expenses ?? 0);
        $expenseToSalesRatio = $salesTotal > 0 ? round(($totalExpenses / $salesTotal) * 100, 2) : 0.0;

        $topCategories = DB::table('grocery_expense_lines as l')
            ->join('grocery_expenses as e', 'e.id', '=', 'l.expense_id')
            ->leftJoin('grocery_expense_categories as c', 'c.id', '=', 'l.category_id')
            ->where('e.business_id', $businessId)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->whereDate('e.expense_date', '>=', $filters['from_date'])
            ->whereDate('e.expense_date', '<=', $filters['to_date'])
            ->groupBy('l.category_id', 'c.name', 'c.classification')
            ->selectRaw('
                l.category_id,
                COALESCE(c.name, "Uncategorized") as category_name,
                COALESCE(c.classification, "operating") as classification,
                COALESCE(SUM(l.line_total), 0) as total_amount,
                COUNT(DISTINCT e.id) as expense_count
            ')
            ->orderByDesc('total_amount')
            ->limit(6)
            ->get()
            ->map(fn ($r) => [
                'category_id' => $r->category_id ? (int) $r->category_id : null,
                'category_name' => $r->category_name,
                'classification' => $r->classification,
                'total_amount' => (float) $r->total_amount,
                'expense_count' => (int) $r->expense_count,
            ])
            ->values()
            ->all();

        $dailyTrend = DB::table('grocery_expenses as e')
            ->where('e.business_id', $businessId)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->whereDate('e.expense_date', '>=', $filters['from_date'])
            ->whereDate('e.expense_date', '<=', $filters['to_date'])
            ->groupBy(DB::raw('DATE(e.expense_date)'))
            ->selectRaw('
                DATE(e.expense_date) as date,
                COALESCE(SUM(e.total_amount), 0) as total_amount,
                COALESCE(SUM(e.paid_amount), 0) as paid_amount,
                COUNT(*) as expense_count
            ')
            ->orderBy('date')
            ->get()
            ->map(fn ($r) => [
                'date' => $r->date,
                'total_amount' => (float) $r->total_amount,
                'paid_amount' => (float) $r->paid_amount,
                'expense_count' => (int) $r->expense_count,
            ])
            ->values()
            ->all();

        return [
            'kpis' => [
                'total_expenses' => $totalExpenses,
                'total_paid' => (float) ($summary->total_paid ?? 0),
                'total_outstanding' => (float) ($summary->total_outstanding ?? 0),
                'expense_count' => (int) ($summary->total_count ?? 0),
                'pending_approval_count' => (int) ($summary->pending_approval_count ?? 0),
                'pending_approval_amount' => (float) ($summary->pending_approval_amount ?? 0),
                'sales_total' => $salesTotal,
                'expense_to_sales_ratio' => $expenseToSalesRatio,
            ],
            'top_categories' => $topCategories,
            'daily_trend' => $dailyTrend,
        ];
    }

    public function register(int $businessId, array $filters): array
    {
        $base = $this->baseExpenseQuery($businessId, $filters)
            ->leftJoin('shops as s', 's.id', '=', 'e.shop_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'e.warehouse_id');

        $total = (clone $base)->count();
        $page = $filters['page'];
        $perPage = $filters['per_page'];
        $offset = ($page - 1) * $perPage;

        $rows = (clone $base)
            ->select([
                'e.id',
                'e.expense_ref',
                'e.title',
                'e.expense_date',
                'e.due_date',
                'e.payee_type',
                'e.payee_name',
                'e.status',
                'e.payment_status',
                'e.total_amount',
                'e.paid_amount',
                'e.outstanding_amount',
                's.name as shop_name',
                'w.name as warehouse_name',
            ])
            ->orderByDesc('e.expense_date')
            ->orderByDesc('e.id')
            ->offset($offset)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'expense_ref' => $r->expense_ref,
                'title' => $r->title,
                'expense_date' => $r->expense_date,
                'due_date' => $r->due_date,
                'payee_type' => $r->payee_type,
                'payee_name' => $r->payee_name,
                'status' => $r->status,
                'payment_status' => $r->payment_status,
                'total_amount' => (float) $r->total_amount,
                'paid_amount' => (float) $r->paid_amount,
                'outstanding_amount' => (float) $r->outstanding_amount,
                'shop_name' => $r->shop_name,
                'warehouse_name' => $r->warehouse_name,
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

    public function categories(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_expense_categories as c')
            ->leftJoin('grocery_expense_lines as l', 'l.category_id', '=', 'c.id')
            ->leftJoin('grocery_expenses as e', function ($join) use ($businessId, $filters) {
                $join->on('e.id', '=', 'l.expense_id')
                    ->where('e.business_id', '=', $businessId)
                    ->whereNotIn('e.status', ['cancelled', 'reversed'])
                    ->whereDate('e.expense_date', '>=', $filters['from_date'])
                    ->whereDate('e.expense_date', '<=', $filters['to_date']);

                if (!empty($filters['shop_id'])) {
                    $join->where('e.shop_id', '=', $filters['shop_id']);
                }
                if (!empty($filters['warehouse_id'])) {
                    $join->where('e.warehouse_id', '=', $filters['warehouse_id']);
                }
            })
            ->where('c.business_id', $businessId)
            ->where('c.is_active', true)
            ->groupBy('c.id', 'c.code', 'c.name', 'c.classification')
            ->selectRaw('
                c.id as category_id,
                c.code as category_code,
                c.name as category_name,
                COALESCE(c.classification, "operating") as classification,
                COUNT(DISTINCT e.id) as expense_count,
                COUNT(DISTINCT CASE WHEN e.id IS NOT NULL THEN l.id END) as line_count,
                COALESCE(SUM(CASE WHEN e.id IS NOT NULL THEN l.line_total ELSE 0 END), 0) as total_amount
            ')
            ->orderByDesc('total_amount')
            ->orderBy('c.name')
            ->get()
            ->map(fn ($r) => [
                'category_id' => (int) $r->category_id,
                'category_code' => $r->category_code,
                'category_name' => $r->category_name,
                'classification' => $r->classification,
                'expense_count' => (int) $r->expense_count,
                'line_count' => (int) $r->line_count,
                'total_amount' => (float) $r->total_amount,
            ])
            ->values()
            ->all();

        $grandTotal = array_sum(array_column($rows, 'total_amount'));
        foreach ($rows as &$row) {
            $row['share_pct'] = $grandTotal > 0 ? round(($row['total_amount'] / $grandTotal) * 100, 2) : 0.0;
        }

        return [
            'rows' => $rows,
            'grand_total' => $grandTotal,
        ];
    }

    public function trends(int $businessId, array $filters): array
    {
        $monthly = DB::table('grocery_expenses as e')
            ->where('e.business_id', $businessId)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->whereDate('e.expense_date', '>=', $filters['from_date'])
            ->whereDate('e.expense_date', '<=', $filters['to_date'])
            ->when(!empty($filters['shop_id']), fn ($q) => $q->where('e.shop_id', $filters['shop_id']))
            ->groupBy(DB::raw('SUBSTR(e.expense_date, 1, 7)'))
            ->selectRaw('
                SUBSTR(e.expense_date, 1, 7) as month,
                COUNT(*) as expense_count,
                COALESCE(SUM(e.total_amount), 0) as total_amount,
                COALESCE(SUM(e.paid_amount), 0) as paid_amount,
                COALESCE(SUM(e.outstanding_amount), 0) as outstanding_amount
            ')
            ->orderBy('month')
            ->get()
            ->map(fn ($r) => [
                'month' => $r->month,
                'expense_count' => (int) $r->expense_count,
                'total_amount' => (float) $r->total_amount,
                'paid_amount' => (float) $r->paid_amount,
                'outstanding_amount' => (float) $r->outstanding_amount,
            ])
            ->values()
            ->all();

        return [
            'monthly' => $monthly,
        ];
    }

    public function shops(int $businessId, array $filters): array
    {
        $shopRows = DB::table('grocery_expenses as e')
            ->leftJoin('shops as s', 's.id', '=', 'e.shop_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'e.warehouse_id')
            ->where('e.business_id', $businessId)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->whereDate('e.expense_date', '>=', $filters['from_date'])
            ->whereDate('e.expense_date', '<=', $filters['to_date'])
            ->groupBy('e.shop_id', 's.name', 'e.warehouse_id', 'w.name')
            ->selectRaw('
                e.shop_id,
                COALESCE(s.name, "Head Office / Shared") as shop_name,
                e.warehouse_id,
                COALESCE(w.name, "N/A") as warehouse_name,
                COUNT(*) as expense_count,
                COALESCE(SUM(e.total_amount), 0) as total_amount,
                COALESCE(SUM(e.paid_amount), 0) as paid_amount,
                COALESCE(SUM(e.outstanding_amount), 0) as outstanding_amount
            ')
            ->orderByDesc('total_amount')
            ->get()
            ->map(fn ($r) => [
                'shop_id' => $r->shop_id ? (int) $r->shop_id : null,
                'shop_name' => $r->shop_name,
                'warehouse_id' => $r->warehouse_id ? (int) $r->warehouse_id : null,
                'warehouse_name' => $r->warehouse_name,
                'expense_count' => (int) $r->expense_count,
                'total_amount' => (float) $r->total_amount,
                'paid_amount' => (float) $r->paid_amount,
                'outstanding_amount' => (float) $r->outstanding_amount,
            ])
            ->values()
            ->all();

        return [
            'rows' => $shopRows,
        ];
    }

    public function payments(int $businessId, array $filters): array
    {
        $base = DB::table('grocery_expense_payments as p')
            ->join('grocery_expenses as e', 'e.id', '=', 'p.expense_id')
            ->where('p.business_id', $businessId)
            ->whereDate('p.payment_date', '>=', $filters['from_date'])
            ->whereDate('p.payment_date', '<=', $filters['to_date'])
            ->when(!empty($filters['shop_id']), fn ($q) => $q->where('e.shop_id', $filters['shop_id']));

        $total = (clone $base)->count();
        $page = $filters['page'];
        $perPage = $filters['per_page'];
        $offset = ($page - 1) * $perPage;

        $rows = (clone $base)
            ->select([
                'p.id',
                'p.payment_ref',
                'p.payment_date',
                'p.payment_method',
                'p.amount',
                'p.reference',
                'e.expense_ref',
                'e.title as expense_title',
                'e.payee_name',
            ])
            ->orderByDesc('p.payment_date')
            ->orderByDesc('p.id')
            ->offset($offset)
            ->limit($perPage)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'payment_ref' => $r->payment_ref,
                'payment_date' => $r->payment_date,
                'payment_method' => $r->payment_method,
                'amount' => (float) $r->amount,
                'reference' => $r->reference,
                'expense_ref' => $r->expense_ref,
                'expense_title' => $r->expense_title,
                'payee_name' => $r->payee_name,
            ])
            ->values()
            ->all();

        $byMethod = DB::table('grocery_expense_payments as p')
            ->where('p.business_id', $businessId)
            ->whereDate('p.payment_date', '>=', $filters['from_date'])
            ->whereDate('p.payment_date', '<=', $filters['to_date'])
            ->groupBy('p.payment_method')
            ->selectRaw('p.payment_method, COUNT(*) as payment_count, COALESCE(SUM(p.amount), 0) as total_amount')
            ->orderByDesc('total_amount')
            ->get()
            ->map(fn ($r) => [
                'payment_method' => $r->payment_method ?: 'unspecified',
                'payment_count' => (int) $r->payment_count,
                'total_amount' => (float) $r->total_amount,
            ])
            ->values()
            ->all();

        return [
            'rows' => $rows,
            'by_method' => $byMethod,
            'pagination' => [
                'total' => $total,
                'per_page' => $perPage,
                'current_page' => $page,
                'last_page' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function outstanding(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_expenses as e')
            ->leftJoin('shops as s', 's.id', '=', 'e.shop_id')
            ->where('e.business_id', $businessId)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->where('e.outstanding_amount', '>', 0)
            ->when(!empty($filters['shop_id']), fn ($q) => $q->where('e.shop_id', $filters['shop_id']))
            ->select([
                'e.id',
                'e.expense_ref',
                'e.title',
                'e.expense_date',
                'e.due_date',
                'e.payee_name',
                'e.total_amount',
                'e.paid_amount',
                'e.outstanding_amount',
                'e.payment_status',
                's.name as shop_name',
            ])
            ->orderBy('e.due_date')
            ->orderByDesc('e.outstanding_amount')
            ->get()
            ->map(function ($r) {
                $daysOverdue = 0;
                if ($r->due_date) {
                    $daysOverdue = max(0, Carbon::parse($r->due_date)->diffInDays(Carbon::today(), false));
                }
                return [
                    'id' => (int) $r->id,
                    'expense_ref' => $r->expense_ref,
                    'title' => $r->title,
                    'expense_date' => $r->expense_date,
                    'due_date' => $r->due_date,
                    'payee_name' => $r->payee_name,
                    'total_amount' => (float) $r->total_amount,
                    'paid_amount' => (float) $r->paid_amount,
                    'outstanding_amount' => (float) $r->outstanding_amount,
                    'payment_status' => $r->payment_status,
                    'shop_name' => $r->shop_name,
                    'days_overdue' => $daysOverdue,
                ];
            })
            ->values()
            ->all();

        return [
            'rows' => $rows,
            'total_outstanding' => array_sum(array_column($rows, 'outstanding_amount')),
        ];
    }

    public function approvals(int $businessId, array $filters): array
    {
        $rows = $this->baseExpenseQuery($businessId, $filters)
            ->leftJoin('users as u_created', 'u_created.id', '=', 'e.created_by')
            ->leftJoin('users as u_approved', 'u_approved.id', '=', 'e.approved_by')
            ->select([
                'e.id',
                'e.expense_ref',
                'e.title',
                'e.expense_date',
                'e.status',
                'e.total_amount',
                'e.approved_at',
                'e.posted_at',
                'u_created.name as created_by_name',
                'u_approved.name as approved_by_name',
            ])
            ->orderByDesc('e.expense_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'expense_ref' => $r->expense_ref,
                'title' => $r->title,
                'expense_date' => $r->expense_date,
                'status' => $r->status,
                'total_amount' => (float) $r->total_amount,
                'approved_at' => $r->approved_at,
                'posted_at' => $r->posted_at,
                'created_by_name' => $r->created_by_name,
                'approved_by_name' => $r->approved_by_name,
            ])
            ->values()
            ->all();

        $byStatus = $this->baseExpenseQuery($businessId, $filters)
            ->groupBy('e.status')
            ->selectRaw('e.status, COUNT(*) as count, COALESCE(SUM(e.total_amount), 0) as total_amount')
            ->get()
            ->map(fn ($r) => [
                'status' => $r->status,
                'count' => (int) $r->count,
                'total_amount' => (float) $r->total_amount,
            ])
            ->values()
            ->all();

        return [
            'rows' => $rows,
            'by_status' => $byStatus,
        ];
    }

    public function efficiency(int $businessId, array $filters): array
    {
        $totalExpenses = (float) $this->baseExpenseQuery($businessId, $filters)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->sum('e.total_amount');

        $salesTotal = Schema::hasTable('grocery_sale_invoices') && Schema::hasColumn('grocery_sale_invoices', 'total_amount')
            ? (float) DB::table('grocery_sale_invoices')
                ->where('business_id', $businessId)
                ->where('status', 'posted')
                ->whereDate('invoice_date', '>=', $filters['from_date'])
                ->whereDate('invoice_date', '<=', $filters['to_date'])
                ->sum('total_amount')
            : 0.0;

        $purchaseTotal = Schema::hasTable('grocery_purchases')
            ? (float) DB::table('grocery_purchases')
                ->where('business_id', $businessId)
                ->where('status', 'posted')
                ->whereDate('purchase_date', '>=', $filters['from_date'])
                ->whereDate('purchase_date', '<=', $filters['to_date'])
                ->sum('net_total')
            : 0.0;

        return [
            'metrics' => [
                'total_expenses' => $totalExpenses,
                'sales_total' => $salesTotal,
                'purchase_total' => $purchaseTotal,
                'expense_to_sales_pct' => $salesTotal > 0 ? round(($totalExpenses / $salesTotal) * 100, 2) : 0.0,
                'expense_to_purchase_pct' => $purchaseTotal > 0 ? round(($totalExpenses / $purchaseTotal) * 100, 2) : 0.0,
            ],
        ];
    }

    public function reconciliation(int $businessId, array $filters): array
    {
        $rows = $this->baseExpenseQuery($businessId, $filters)
            ->whereNotIn('e.status', ['cancelled', 'reversed'])
            ->select([
                'e.id',
                'e.expense_ref',
                'e.title',
                'e.expense_date',
                'e.total_amount',
                'e.paid_amount',
                'e.outstanding_amount',
                'e.payment_status',
            ])
            ->orderByDesc('e.expense_date')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $paymentSum = (float) DB::table('grocery_expense_payments')
                    ->where('expense_id', $r->id)
                    ->sum('amount');
                $expectedOutstanding = round((float) $r->total_amount - $paymentSum, 2);
                $variance = round((float) $r->outstanding_amount - $expectedOutstanding, 2);

                return [
                    'id' => (int) $r->id,
                    'expense_ref' => $r->expense_ref,
                    'title' => $r->title,
                    'expense_date' => $r->expense_date,
                    'total_amount' => (float) $r->total_amount,
                    'recorded_paid' => (float) $r->paid_amount,
                    'payment_ledger_sum' => $paymentSum,
                    'recorded_outstanding' => (float) $r->outstanding_amount,
                    'variance' => $variance,
                    'is_reconciled' => abs($variance) < 0.01,
                ];
            })
            ->values()
            ->all();

        $unreconciledCount = count(array_filter($rows, fn ($r) => !$r['is_reconciled']));

        return [
            'rows' => $rows,
            'unreconciled_count' => $unreconciledCount,
        ];
    }
}
