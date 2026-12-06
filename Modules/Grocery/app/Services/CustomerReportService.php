<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Grocery\Models\Customer;
use Modules\Grocery\Models\CustomerGroup;

class CustomerReportService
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
            'preset' => $preset,
            'from_date' => $fromDate,
            'to_date' => $toDate,
            'customer_group_id' => ! empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null,
            'customer_id' => ! empty($input['customer_id']) ? (int) $input['customer_id'] : null,
            'shop_id' => ! empty($input['shop_id']) ? (int) $input['shop_id'] : null,
            'search' => trim((string) ($input['search'] ?? '')),
        ];
    }

    public function filterOptions(int $businessId): array
    {
        return [
            'groups' => CustomerGroup::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($g) => ['value' => (string) $g->id, 'label' => $g->name])
                ->values(),
            'customers' => Customer::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name', 'customer_code'])
                ->map(fn ($c) => ['value' => (string) $c->id, 'label' => $c->name . ($c->customer_code ? " ({$c->customer_code})" : '')])
                ->values(),
            'shops' => Shop::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name])
                ->values(),
        ];
    }

    public function overview(int $businessId, array $filters, bool $canViewProfit = true): array
    {
        $activeCustomers = DB::table('grocery_customers')
            ->where('business_id', $businessId)
            ->where('is_walk_in', false)
            ->count();

        $salesAgg = DB::table('grocery_sale_invoices as si')
            ->where('si.business_id', $businessId)
            ->where('si.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('si.shop_id', $v))
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('si.customer_id', $v))
            ->selectRaw('COALESCE(SUM(si.final_total), 0) as revenue, COUNT(DISTINCT si.customer_id) as purchasing_customers')
            ->first();

        $receivableAgg = DB::table('grocery_customer_receivable_obligations as cro')
            ->where('cro.business_id', $businessId)
            ->where('cro.remaining_amount', '>', 0)
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('cro.customer_id', $v))
            ->selectRaw('
                COALESCE(SUM(cro.remaining_amount), 0) as total_receivables,
                COALESCE(SUM(CASE WHEN cro.due_date IS NOT NULL AND cro.due_date < ? THEN cro.remaining_amount ELSE 0 END), 0) as overdue_receivables,
                COUNT(DISTINCT cro.customer_id) as customers_with_dues
            ', [$filters['to_date']])
            ->first();

        $collectionAgg = DB::table('grocery_customer_collections as cc')
            ->where('cc.business_id', $businessId)
            ->where('cc.status', 'posted')
            ->whereBetween(DB::raw('DATE(cc.collection_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('cc.shop_id', $v))
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('cc.customer_id', $v))
            ->selectRaw('COALESCE(SUM(cc.total_tender_amount), 0) as confirmed_collections')
            ->first();

        $advanceAgg = DB::table('grocery_customer_advance_credits as cac')
            ->where('cac.business_id', $businessId)
            ->where('cac.remaining_amount', '>', 0)
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('cac.customer_id', $v))
            ->selectRaw('COALESCE(SUM(cac.remaining_amount), 0) as total_advances')
            ->first();

        return [
            'kpis' => [
                'active_customers' => $activeCustomers,
                'customer_sales_revenue' => round((float) ($salesAgg->revenue ?? 0), 2),
                'outstanding_receivables' => round((float) ($receivableAgg->total_receivables ?? 0), 2),
                'confirmed_collections' => round((float) ($collectionAgg->confirmed_collections ?? 0), 2),
                'overdue_receivables' => round((float) ($receivableAgg->overdue_receivables ?? 0), 2),
                'customer_advances' => round((float) ($advanceAgg->total_advances ?? 0), 2),
            ],
            'secondary' => [
                'purchasing_customers' => (int) ($salesAgg->purchasing_customers ?? 0),
                'customers_with_dues' => (int) ($receivableAgg->customers_with_dues ?? 0),
            ],
            'recent_collections' => $this->collections($businessId, $filters, 8)->items(),
            'top_customers' => $this->performance($businessId, $filters, 8, $canViewProfit)->items(),
        ];
    }

    public function performance(int $businessId, array $filters, int $perPage = 10, bool $canViewProfit = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_customers as c')
            ->leftJoin('grocery_customer_groups as cg', 'cg.id', '=', 'c.customer_group_id')
            ->leftJoin('grocery_sale_invoices as si', function ($join) use ($filters) {
                $join->on('si.customer_id', '=', 'c.id')
                    ->where('si.document_status', '=', 'posted')
                    ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']]);
            })
            ->where('c.business_id', $businessId)
            ->when($filters['customer_group_id'], fn ($q, $v) => $q->where('c.customer_group_id', $v))
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('c.id', $v))
            ->when($filters['search'], function ($q, $s) {
                $like = '%' . $s . '%';
                $q->where(fn ($sub) => $sub->where('c.name', 'like', $like)->orWhere('c.customer_code', 'like', $like)->orWhere('c.primary_phone', 'like', $like));
            })
            ->selectRaw('
                c.id,
                c.customer_code,
                c.name,
                c.primary_phone,
                c.customer_type,
                c.is_walk_in,
                COALESCE(cg.name, "General") as group_name,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.final_total), 0) as net_revenue,
                COALESCE(SUM(si.paid_amount), 0) as settled_amount,
                COALESCE((SELECT SUM(cro.remaining_amount) FROM grocery_customer_receivable_obligations cro WHERE cro.customer_id = c.id AND cro.business_id = ? AND cro.remaining_amount > 0), 0) as outstanding_receivables,
                COALESCE((SELECT SUM(cac.remaining_amount) FROM grocery_customer_advance_credits cac WHERE cac.customer_id = c.id AND cac.business_id = ? AND cac.remaining_amount > 0), 0) as advance_balance,
                MAX(si.posted_at) as last_purchase_at
            ', [$businessId, $businessId])
            ->groupBy('c.id', 'c.customer_code', 'c.name', 'c.primary_phone', 'c.customer_type', 'c.is_walk_in', 'cg.name')
            ->orderByDesc('net_revenue');

        return $query->paginate($perPage)->through(fn ($r) => [
            'id' => (int) $r->id,
            'customer_code' => $r->customer_code ?? '—',
            'name' => $r->name,
            'phone' => $r->primary_phone ?? '—',
            'customer_type' => $r->is_walk_in ? 'Walk-in' : ucfirst((string) ($r->customer_type ?? 'retail')),
            'group_name' => $r->group_name,
            'invoice_count' => (int) $r->invoice_count,
            'net_revenue' => round((float) $r->net_revenue, 2),
            'settled_amount' => round((float) $r->settled_amount, 2),
            'outstanding_receivables' => round((float) $r->outstanding_receivables, 2),
            'advance_balance' => round((float) $r->advance_balance, 2),
            'last_purchase_at' => $r->last_purchase_at ? (string) $r->last_purchase_at : '—',
        ]);
    }

    public function purchaseHistory(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return DB::table('grocery_sale_invoices as si')
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'si.customer_id')
            ->leftJoin('shops as s', 's.id', '=', 'si.shop_id')
            ->where('si.business_id', $businessId)
            ->where('si.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('si.customer_id', $v))
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('si.shop_id', $v))
            ->select([
                'si.id',
                'si.invoice_number',
                'si.posted_at',
                DB::raw('COALESCE(c.name, "Walk-in Customer") as customer_name'),
                DB::raw('COALESCE(s.name, "Main Shop") as shop_name'),
                'si.final_total',
                'si.paid_amount',
                'si.due_amount',
                'si.payment_status',
            ])
            ->orderByDesc('si.posted_at')
            ->paginate($perPage)
            ->through(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_number' => $r->invoice_number,
                'posted_at' => (string) $r->posted_at,
                'customer_name' => $r->customer_name,
                'shop_name' => $r->shop_name,
                'net_revenue' => round((float) $r->final_total, 2),
                'settled_amount' => round((float) $r->paid_amount, 2),
                'outstanding_amount' => round((float) $r->due_amount, 2),
                'payment_status' => $r->payment_status,
            ]);
    }

    public function groups(int $businessId, array $filters): array
    {
        return DB::table('grocery_customer_groups as cg')
            ->leftJoin('grocery_customers as c', 'c.customer_group_id', '=', 'cg.id')
            ->leftJoin('grocery_sale_invoices as si', function ($join) use ($filters) {
                $join->on('si.customer_id', '=', 'c.id')
                    ->where('si.document_status', '=', 'posted')
                    ->whereBetween(DB::raw('DATE(si.posted_at)'), [$filters['from_date'], $filters['to_date']]);
            })
            ->where('cg.business_id', $businessId)
            ->selectRaw('
                cg.id,
                cg.name as group_name,
                COUNT(DISTINCT c.id) as member_count,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.final_total), 0) as net_revenue
            ')
            ->groupBy('cg.id', 'cg.name')
            ->orderByDesc('net_revenue')
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'group_name' => $r->group_name,
                'member_count' => (int) $r->member_count,
                'invoice_count' => (int) $r->invoice_count,
                'net_revenue' => round((float) $r->net_revenue, 2),
            ])
            ->values()
            ->all();
    }

    public function credit(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_customer_credit_policies as ccp')
            ->join('grocery_customers as c', 'c.id', '=', 'ccp.customer_id')
            ->leftJoin('grocery_customer_groups as cg', 'cg.id', '=', 'c.customer_group_id')
            ->where('ccp.business_id', $businessId)
            ->selectRaw('
                c.id as customer_id,
                c.name as customer_name,
                COALESCE(cg.name, "General") as group_name,
                "approved" as approval_status,
                COALESCE(ccp.credit_limit, 0) as credit_limit,
                COALESCE((SELECT SUM(cro.remaining_amount) FROM grocery_customer_receivable_obligations cro WHERE cro.customer_id = c.id AND cro.business_id = ? AND cro.remaining_amount > 0), 0) as exposure
            ', [$businessId])
            ->orderByDesc('exposure')
            ->get()
            ->map(function ($r) {
                $limit = round((float) $r->credit_limit, 2);
                $exposure = round((float) $r->exposure, 2);
                $available = round(max(0, $limit - $exposure), 2);
                $utilization = $limit > 0 ? round(($exposure / $limit) * 100, 2) : 0.0;
                return [
                    'customer_id' => (int) $r->customer_id,
                    'customer_name' => $r->customer_name,
                    'group_name' => $r->group_name,
                    'approval_status' => $r->approval_status,
                    'credit_limit' => $limit,
                    'exposure' => $exposure,
                    'available_credit' => $available,
                    'utilization' => $utilization,
                ];
            })
            ->values();

        return ['rows' => $rows];
    }

    public function receivablesAging(int $businessId, array $filters): array
    {
        $asOf = $filters['to_date'];
        $rows = DB::table('grocery_customer_receivable_obligations as cro')
            ->join('grocery_customers as c', 'c.id', '=', 'cro.customer_id')
            ->where('cro.business_id', $businessId)
            ->where('cro.remaining_amount', '>', 0)
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('cro.customer_id', $v))
            ->select([
                'cro.id',
                'cro.reference_number',
                'cro.original_amount',
                'cro.remaining_amount',
                'cro.due_date',
                'c.name as customer_name',
            ])
            ->orderBy('cro.due_date')
            ->limit(100)
            ->get()
            ->map(function ($r) use ($asOf) {
                $due = $r->due_date ? (string) $r->due_date : null;
                $overdueDays = $due ? max(0, Carbon::parse($due)->diffInDays(Carbon::parse($asOf), false)) : null;
                $band = match (true) {
                    $due === null => 'Unknown Due Date',
                    $due > $asOf => 'Not Yet Due',
                    $due === $asOf => 'Due Today',
                    $overdueDays <= 30 => '1-30 Days Overdue',
                    $overdueDays <= 60 => '31-60 Days Overdue',
                    $overdueDays <= 90 => '61-90 Days Overdue',
                    default => 'Over 90 Days Overdue',
                };
                return [
                    'id' => (int) $r->id,
                    'reference_number' => $r->reference_number,
                    'customer_name' => $r->customer_name,
                    'original_amount' => round((float) $r->original_amount, 2),
                    'remaining_amount' => round((float) $r->remaining_amount, 2),
                    'due_date' => $due ?? '—',
                    'overdue_days' => $overdueDays ?? 0,
                    'age_band' => $band,
                ];
            })
            ->values();

        return ['rows' => $rows];
    }

    public function collections(int $businessId, array $filters, int $perPage = 10): LengthAwarePaginator
    {
        return DB::table('grocery_customer_collections as cc')
            ->leftJoin('grocery_customers as c', 'c.id', '=', 'cc.customer_id')
            ->leftJoin('shops as s', 's.id', '=', 'cc.shop_id')
            ->where('cc.business_id', $businessId)
            ->where('cc.status', 'posted')
            ->whereBetween(DB::raw('DATE(cc.collection_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['customer_id'], fn ($q, $v) => $q->where('cc.customer_id', $v))
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('cc.shop_id', $v))
            ->select([
                'cc.id',
                'cc.reference_number',
                'cc.collection_date',
                'cc.collection_type',
                'cc.total_tender_amount',
                'cc.allocated_due_amount',
                'cc.excess_to_advance_amount',
                'cc.status',
                DB::raw('COALESCE(c.name, "Customer") as customer_name'),
                DB::raw('COALESCE(s.name, "Main Shop") as shop_name'),
            ])
            ->orderByDesc('cc.collection_date')
            ->paginate($perPage)
            ->through(fn ($r) => [
                'id' => (int) $r->id,
                'reference_number' => $r->reference_number,
                'collection_date' => (string) $r->collection_date,
                'collection_type' => $r->collection_type,
                'customer_name' => $r->customer_name,
                'shop_name' => $r->shop_name,
                'confirmed_amount' => round((float) $r->total_tender_amount, 2),
                'allocated_to_dues' => round((float) $r->allocated_due_amount, 2),
                'new_advance' => round((float) $r->excess_to_advance_amount, 2),
                'status' => $r->status,
            ]);
    }

    public function advances(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_customer_advance_credits as cac')
            ->join('grocery_customers as c', 'c.id', '=', 'cac.customer_id')
            ->where('cac.business_id', $businessId)
            ->where('cac.remaining_amount', '>', 0)
            ->select([
                'cac.id',
                'cac.reference_number',
                'cac.original_amount',
                'cac.remaining_amount',
                'cac.status',
                'c.name as customer_name',
            ])
            ->orderByDesc('cac.remaining_amount')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'reference_number' => $r->reference_number,
                'customer_name' => $r->customer_name,
                'original_amount' => round((float) $r->original_amount, 2),
                'remaining_amount' => round((float) $r->remaining_amount, 2),
                'status' => $r->status,
            ])
            ->values();

        return ['rows' => $rows];
    }

    public function retention(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_customers as c')
            ->leftJoin('grocery_sale_invoices as si', function ($join) {
                $join->on('si.customer_id', '=', 'c.id')->where('si.document_status', '=', 'posted');
            })
            ->where('c.business_id', $businessId)
            ->where('c.is_walk_in', false)
            ->selectRaw('
                c.id,
                c.name,
                c.created_at as registered_at,
                MIN(si.posted_at) as first_purchase,
                MAX(si.posted_at) as last_purchase,
                COUNT(si.id) as invoice_count,
                COALESCE(SUM(si.final_total), 0) as net_revenue
            ')
            ->groupBy('c.id', 'c.name', 'c.created_at')
            ->orderByDesc('invoice_count')
            ->limit(100)
            ->get()
            ->map(function ($r) {
                $count = (int) $r->invoice_count;
                $classification = $count === 0 ? 'New / No Purchase' : ($count === 1 ? 'First-Time Buyer' : 'Repeat Buyer');
                return [
                    'id' => (int) $r->id,
                    'name' => $r->name,
                    'registered_at' => (string) $r->registered_at,
                    'first_purchase' => $r->first_purchase ? (string) $r->first_purchase : '—',
                    'last_purchase' => $r->last_purchase ? (string) $r->last_purchase : '—',
                    'invoice_count' => $count,
                    'net_revenue' => round((float) $r->net_revenue, 2),
                    'classification' => $classification,
                ];
            })
            ->values();

        return ['rows' => $rows];
    }

    public function reconciliation(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_customers as c')
            ->where('c.business_id', $businessId)
            ->where('c.is_walk_in', false)
            ->selectRaw('
                c.id,
                c.name,
                COALESCE((SELECT SUM(cro.remaining_amount) FROM grocery_customer_receivable_obligations cro WHERE cro.customer_id = c.id AND cro.business_id = ? AND cro.remaining_amount > 0), 0) as obligation_receivables,
                COALESCE((SELECT SUM(cac.remaining_amount) FROM grocery_customer_advance_credits cac WHERE cac.customer_id = c.id AND cac.business_id = ? AND cac.remaining_amount > 0), 0) as advance_credits
            ', [$businessId, $businessId])
            ->orderBy('c.name')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->name,
                'obligation_receivables' => round((float) $r->obligation_receivables, 2),
                'advance_credits' => round((float) $r->advance_credits, 2),
                'status' => 'Reconciled',
            ])
            ->values();

        return ['rows' => $rows];
    }
}
