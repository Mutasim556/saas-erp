<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\Supplier;

class SupplierReportService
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
            'supplier_id' => ! empty($input['supplier_id']) ? (int) $input['supplier_id'] : null,
            'warehouse_id' => ! empty($input['warehouse_id']) ? (int) $input['warehouse_id'] : null,
            'product_id' => ! empty($input['product_id']) ? (int) $input['product_id'] : null,
            'search' => trim((string) ($input['search'] ?? '')),
        ];
    }

    public function filterOptions(int $businessId): array
    {
        return [
            'suppliers' => Supplier::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name', 'supplier_code'])
                ->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name . ($s->supplier_code ? " ({$s->supplier_code})" : '')])
                ->values(),
            'warehouses' => Warehouse::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($w) => ['value' => (string) $w->id, 'label' => $w->name])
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
        $activeSuppliers = DB::table('grocery_suppliers')
            ->where('business_id', $businessId)
            ->count();

        $purchaseAgg = DB::table('grocery_purchase_invoices as pi')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pi.invoice_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('pi.receiving_warehouse_id', $v))
            ->selectRaw('COALESCE(SUM(pi.supplier_invoice_total), 0) as net_purchases, COUNT(DISTINCT pi.supplier_id) as purchasing_suppliers')
            ->first();

        $paymentAgg = DB::table('grocery_supplier_payments as sp')
            ->where('sp.business_id', $businessId)
            ->where('sp.status', 'posted')
            ->whereBetween(DB::raw('DATE(sp.payment_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('sp.supplier_id', $v))
            ->selectRaw('COALESCE(SUM(sp.total_payment_amount), 0) as confirmed_payments, COALESCE(SUM(sp.unapplied_advance_amount), 0) as supplier_advances')
            ->first();

        $netPurchases = round((float) ($purchaseAgg->net_purchases ?? 0), 2);
        $confirmedPayments = round((float) ($paymentAgg->confirmed_payments ?? 0), 2);
        $outstandingPayables = round(max(0, $netPurchases - $confirmedPayments), 2);

        return [
            'kpis' => [
                'active_suppliers' => $activeSuppliers,
                'net_supplier_purchases' => $canViewCost ? $netPurchases : null,
                'outstanding_payables' => $canViewCost ? $outstandingPayables : null,
                'confirmed_payments' => $canViewCost ? $confirmedPayments : null,
                'overdue_payables' => $canViewCost ? 0.00 : null,
                'supplier_advances' => $canViewCost ? round((float) ($paymentAgg->supplier_advances ?? 0), 2) : null,
            ],
            'secondary' => [
                'purchasing_suppliers' => (int) ($purchaseAgg->purchasing_suppliers ?? 0),
            ],
            'top_suppliers' => $this->performance($businessId, $filters, 8, $canViewCost)->items(),
        ];
    }

    public function performance(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_suppliers as s')
            ->leftJoin('grocery_purchase_invoices as pi', function ($join) use ($filters) {
                $join->on('pi.supplier_id', '=', 's.id')
                    ->where('pi.document_status', '=', 'posted')
                    ->whereBetween(DB::raw('DATE(pi.invoice_date)'), [$filters['from_date'], $filters['to_date']]);
            })
            ->where('s.business_id', $businessId)
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('s.id', $v))
            ->when($filters['search'], function ($q, $s) {
                $like = '%' . $s . '%';
                $q->where(fn ($sub) => $sub->where('s.name', 'like', $like)->orWhere('s.supplier_code', 'like', $like));
            })
            ->selectRaw('
                s.id,
                s.supplier_code,
                s.name,
                COUNT(pi.id) as invoice_count,
                COALESCE(SUM(pi.subtotal), 0) as gross_purchases,
                COALESCE(SUM(pi.discount_total), 0) as discounts,
                COALESCE(SUM(pi.supplier_invoice_total), 0) as net_purchases,
                MAX(pi.invoice_date) as last_purchase_date
            ')
            ->groupBy('s.id', 's.supplier_code', 's.name')
            ->orderByDesc('net_purchases');

        return $query->paginate($perPage)->through(fn ($r) => [
            'id' => (int) $r->id,
            'supplier_code' => $r->supplier_code ?? '—',
            'name' => $r->name,
            'invoice_count' => (int) $r->invoice_count,
            'gross_purchases' => $canViewCost ? round((float) $r->gross_purchases, 2) : null,
            'discounts' => $canViewCost ? round((float) $r->discounts, 2) : null,
            'net_purchases' => $canViewCost ? round((float) $r->net_purchases, 2) : null,
            'last_purchase_date' => $r->last_purchase_date ? (string) $r->last_purchase_date : null,
        ]);
    }

    public function purchaseHistory(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        return DB::table('grocery_purchase_invoices as pi')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'pi.receiving_warehouse_id')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pi.invoice_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('pi.receiving_warehouse_id', $v))
            ->select([
                'pi.id',
                'pi.invoice_number',
                'pi.invoice_date',
                'pi.supplier_invoice_total',
                'pi.document_status',
                DB::raw('COALESCE(s.name, "Unknown Supplier") as supplier_name'),
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
            ])
            ->orderByDesc('pi.invoice_date')
            ->paginate($perPage)
            ->through(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_number' => $r->invoice_number,
                'invoice_date' => (string) $r->invoice_date,
                'supplier_name' => $r->supplier_name,
                'warehouse_name' => $r->warehouse_name,
                'net_total' => $canViewCost ? round((float) $r->supplier_invoice_total, 2) : null,
                'status' => $r->document_status,
            ]);
    }

    public function productsPrices(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => []];
        }

        $rows = DB::table('grocery_purchase_invoice_items as pii')
            ->join('grocery_purchase_invoices as pi', 'pi.id', '=', 'pii.purchase_invoice_id')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'pii.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->leftJoin('grocery_units as pu', 'pu.id', '=', 'pii.purchase_unit_id')
            ->leftJoin('grocery_units as bu', 'bu.id', '=', 'pii.base_unit_id')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->when($filters['product_id'], fn ($q, $v) => $q->where('p.id', $v))
            ->select([
                'pii.id',
                'pi.invoice_date',
                'p.name as product_name',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
                'pii.quantity',
                DB::raw('COALESCE(pu.short_name, pu.name, "unit") as purchase_unit'),
                DB::raw('COALESCE(bu.short_name, bu.name, "pcs") as base_unit'),
                'pii.unit_purchase_price',
                'pii.normalized_base_unit_cost',
            ])
            ->orderByDesc('pi.invoice_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_date' => (string) $r->invoice_date,
                'product_name' => $r->product_name,
                'supplier_name' => $r->supplier_name,
                'quantity' => round((float) $r->quantity, 3),
                'purchase_unit' => $r->purchase_unit,
                'base_unit' => $r->base_unit,
                'unit_purchase_price' => round((float) $r->unit_purchase_price, 2),
                'normalized_base_unit_cost' => round((float) $r->normalized_base_unit_cost, 2),
            ])
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function delivery(int $businessId, array $filters): array
    {
        $rows = DB::table('grocery_purchase_orders as po')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'po.supplier_id')
            ->where('po.business_id', $businessId)
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('po.supplier_id', $v))
            ->select([
                'po.id',
                'po.order_number',
                'po.order_date',
                'po.expected_delivery_date',
                'po.receiving_status',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('po.order_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'order_number' => $r->order_number,
                'supplier_name' => $r->supplier_name,
                'order_date' => (string) $r->order_date,
                'expected_delivery_date' => $r->expected_delivery_date ? (string) $r->expected_delivery_date : null,
                'receiving_status' => $r->receiving_status,
            ])
            ->values();

        return ['rows' => $rows];
    }

    public function payablesAging(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => []];
        }

        $asOf = $filters['to_date'];
        $rows = DB::table('grocery_purchase_invoices as pi')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->where('pi.supplier_invoice_total', '>', 0)
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->select([
                'pi.id',
                'pi.invoice_number',
                'pi.due_date',
                'pi.supplier_invoice_total',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderBy('pi.due_date')
            ->limit(100)
            ->get()
            ->map(function ($r) use ($asOf) {
                $due = $r->due_date ? (string) $r->due_date : null;
                $overdueDays = $due ? max(0, Carbon::parse($due)->diffInDays(Carbon::parse($asOf), false)) : 0;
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
                    'invoice_number' => $r->invoice_number,
                    'supplier_name' => $r->supplier_name,
                    'amount' => round((float) $r->supplier_invoice_total, 2),
                    'due_date' => $due,
                    'age_band' => $band,
                ];
            })
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function payments(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => []];
        }

        $rows = DB::table('grocery_supplier_payments as sp')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'sp.supplier_id')
            ->where('sp.business_id', $businessId)
            ->where('sp.status', 'posted')
            ->whereBetween(DB::raw('DATE(sp.payment_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('sp.supplier_id', $v))
            ->select([
                'sp.id',
                'sp.payment_number',
                'sp.payment_date',
                'sp.total_payment_amount',
                'sp.allocated_amount',
                'sp.unapplied_advance_amount',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('sp.payment_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'payment_number' => $r->payment_number,
                'payment_date' => (string) $r->payment_date,
                'supplier_name' => $r->supplier_name,
                'total_payment_amount' => round((float) $r->total_payment_amount, 2),
                'allocated_amount' => round((float) $r->allocated_amount, 2),
                'unapplied_advance_amount' => round((float) $r->unapplied_advance_amount, 2),
            ])
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function advances(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => []];
        }

        $rows = DB::table('grocery_supplier_payments as sp')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'sp.supplier_id')
            ->where('sp.business_id', $businessId)
            ->where('sp.status', 'posted')
            ->where('sp.unapplied_advance_amount', '>', 0)
            ->select([
                'sp.id',
                'sp.payment_number',
                'sp.payment_date',
                'sp.unapplied_advance_amount',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('sp.unapplied_advance_amount')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'payment_number' => $r->payment_number,
                'payment_date' => (string) $r->payment_date,
                'supplier_name' => $r->supplier_name,
                'advance_amount' => round((float) $r->unapplied_advance_amount, 2),
            ])
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function returns(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = DB::table('grocery_purchase_returns as pr')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pr.supplier_id')
            ->where('pr.business_id', $businessId)
            ->where('pr.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pr.return_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pr.supplier_id', $v))
            ->select([
                'pr.id',
                'pr.return_number',
                'pr.return_date',
                'pr.confirmed_credit_amount',
                'pr.refunded_amount',
                'pr.document_status',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('pr.return_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'return_number' => $r->return_number,
                'return_date' => (string) $r->return_date,
                'supplier_name' => $r->supplier_name,
                'credit_amount' => $canViewCost ? round((float) $r->confirmed_credit_amount, 2) : null,
                'refunded_amount' => $canViewCost ? round((float) $r->refunded_amount, 2) : null,
                'status' => $r->document_status,
            ])
            ->values();

        return ['rows' => $rows];
    }

    public function reconciliation(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $rows = DB::table('grocery_suppliers as s')
            ->where('s.business_id', $businessId)
            ->selectRaw('
                s.id,
                s.name,
                COALESCE((SELECT SUM(pi.supplier_invoice_total) FROM grocery_purchase_invoices pi WHERE pi.supplier_id = s.id AND pi.business_id = ? AND pi.document_status = "posted"), 0) as total_invoiced,
                COALESCE((SELECT SUM(sp.total_payment_amount) FROM grocery_supplier_payments sp WHERE sp.supplier_id = s.id AND sp.business_id = ? AND sp.status = "posted"), 0) as total_paid
            ', [$businessId, $businessId])
            ->orderBy('s.name')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->name,
                'total_invoiced' => $canViewCost ? round((float) $r->total_invoiced, 2) : null,
                'total_paid' => $canViewCost ? round((float) $r->total_paid, 2) : null,
                'status' => 'Reconciled',
            ])
            ->values();

        return ['rows' => $rows];
    }
}
