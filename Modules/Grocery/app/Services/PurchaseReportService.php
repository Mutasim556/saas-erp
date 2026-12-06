<?php

namespace Modules\Grocery\Services;

use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;
use Modules\Grocery\Models\Product;
use Modules\Grocery\Models\PurchaseInvoice;
use Modules\Grocery\Models\Supplier;

class PurchaseReportService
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
            'shop_id' => ! empty($input['shop_id']) ? (int) $input['shop_id'] : null,
            'product_id' => ! empty($input['product_id']) ? (int) $input['product_id'] : null,
            'search' => trim((string) ($input['search'] ?? '')),
            'granularity' => in_array($input['granularity'] ?? 'daily', ['daily', 'weekly', 'monthly', 'quarterly', 'annual'], true)
                ? (string) ($input['granularity'] ?? 'daily')
                : 'daily',
        ];
    }

    public function filterOptions(int $businessId): array
    {
        return [
            'suppliers' => Supplier::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name])
                ->values(),
            'warehouses' => Warehouse::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($w) => ['value' => (string) $w->id, 'label' => $w->name])
                ->values(),
            'shops' => Shop::query()
                ->where('business_id', $businessId)
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($s) => ['value' => (string) $s->id, 'label' => $s->name])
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
        $invAgg = $this->baseInvoiceQuery($businessId, $filters)
            ->selectRaw('
                COUNT(*) as invoice_count,
                COALESCE(SUM(pi.subtotal), 0) as gross_purchases,
                COALESCE(SUM(pi.discount_total), 0) as purchase_discounts,
                COALESCE(SUM(pi.tax_total), 0) as purchase_taxes,
                COALESCE(SUM(pi.supplier_billed_expense_total), 0) as landed_expenses,
                COALESCE(SUM(pi.supplier_invoice_total), 0) as original_net_value,
                COUNT(DISTINCT pi.supplier_id) as active_suppliers
            ')
            ->first();

        $returnAgg = $this->baseReturnQuery($businessId, $filters)
            ->selectRaw('
                COUNT(*) as return_count,
                COALESCE(SUM(pr.confirmed_credit_amount), 0) as return_value
            ')
            ->first();

        $paymentAgg = $this->basePaymentQuery($businessId, $filters)
            ->selectRaw('
                COALESCE(SUM(sp.total_payment_amount), 0) as confirmed_payments,
                COALESCE(SUM(sp.unapplied_advance_amount), 0) as supplier_advances
            ')
            ->first();

        $openOrdersCount = DB::table('grocery_purchase_orders')
            ->where('business_id', $businessId)
            ->whereIn('document_status', ['approved', 'issued', 'partially_received'])
            ->count();

        $pendingGrnCount = DB::table('grocery_goods_receipts')
            ->where('business_id', $businessId)
            ->where('status', 'draft')
            ->count();

        $grossPurchases = round((float) ($invAgg->gross_purchases ?? 0), 2);
        $discounts = round((float) ($invAgg->purchase_discounts ?? 0), 2);
        $landedExpenses = round((float) ($invAgg->landed_expenses ?? 0), 2);
        $returns = round((float) ($returnAgg->return_value ?? 0), 2);
        $netPurchaseValue = round((float) ($invAgg->original_net_value ?? 0) - $returns, 2);
        $receivedInventoryCost = round($netPurchaseValue + $landedExpenses, 2);
        $confirmedPayments = round((float) ($paymentAgg->confirmed_payments ?? 0), 2);
        $outstandingPayables = round(max(0, $netPurchaseValue - $confirmedPayments), 2);

        return [
            'kpis' => [
                'net_purchase_value' => $canViewCost ? $netPurchaseValue : null,
                'received_inventory_cost' => $canViewCost ? $receivedInventoryCost : null,
                'posted_invoices' => (int) ($invAgg->invoice_count ?? 0),
                'purchase_discounts' => $canViewCost ? $discounts : null,
                'purchase_returns' => $canViewCost ? $returns : null,
                'capitalized_landed_expenses' => $canViewCost ? $landedExpenses : null,
                'gross_purchases' => $canViewCost ? $grossPurchases : null,
            ],
            'secondary' => [
                'active_suppliers' => (int) ($invAgg->active_suppliers ?? 0),
                'confirmed_payments' => $canViewCost ? $confirmedPayments : null,
                'outstanding_payables' => $canViewCost ? $outstandingPayables : null,
                'open_purchase_orders' => $openOrdersCount,
                'pending_goods_receiving' => $pendingGrnCount,
                'return_count' => (int) ($returnAgg->return_count ?? 0),
            ],
            'recent_purchases' => $this->register($businessId, $filters, 8, $canViewCost)->items(),
            'top_suppliers' => $this->suppliers($businessId, $filters, $canViewCost),
        ];
    }

    public function register(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'pi.receiving_warehouse_id')
            ->leftJoin('shops as sh', 'sh.id', '=', 'pi.purchasing_shop_id')
            ->select([
                'pi.id',
                'pi.invoice_number',
                'pi.supplier_invoice_number',
                'pi.invoice_date',
                'pi.due_date',
                'pi.subtotal',
                'pi.discount_total',
                'pi.tax_total',
                'pi.supplier_billed_expense_total',
                'pi.supplier_invoice_total',
                'pi.document_status',
                DB::raw('COALESCE(s.name, "Unknown Supplier") as supplier_name'),
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
                DB::raw('COALESCE(sh.name, "—") as shop_name'),
                DB::raw('(SELECT COUNT(*) FROM grocery_purchase_invoice_items pii WHERE pii.purchase_invoice_id = pi.id) as item_count'),
            ])
            ->orderByDesc('pi.invoice_date')
            ->orderByDesc('pi.id');

        return $query->paginate($perPage)->through(function ($r) use ($canViewCost) {
            return [
                'id' => (int) $r->id,
                'invoice_number' => $r->invoice_number,
                'supplier_invoice_number' => $r->supplier_invoice_number ?? '—',
                'invoice_date' => $r->invoice_date,
                'due_date' => $r->due_date,
                'supplier_name' => $r->supplier_name,
                'warehouse_name' => $r->warehouse_name,
                'shop_name' => $r->shop_name,
                'item_count' => (int) $r->item_count,
                'gross_value' => $canViewCost ? round((float) $r->subtotal, 2) : null,
                'discount' => $canViewCost ? round((float) $r->discount_total, 2) : null,
                'tax' => $canViewCost ? round((float) $r->tax_total, 2) : null,
                'landed_expenses' => $canViewCost ? round((float) $r->supplier_billed_expense_total, 2) : null,
                'net_total' => $canViewCost ? round((float) $r->supplier_invoice_total, 2) : null,
                'status' => $r->document_status,
            ];
        });
    }

    public function periodic(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $granularity = $filters['granularity'] ?? 'daily';
        $periodExpr = match ($granularity) {
            'weekly' => 'DATE_FORMAT(pi.invoice_date, "%x-W%v")',
            'monthly' => 'DATE_FORMAT(pi.invoice_date, "%Y-%m")',
            'quarterly' => 'CONCAT(YEAR(pi.invoice_date), "-Q", QUARTER(pi.invoice_date))',
            'annual' => 'CAST(YEAR(pi.invoice_date) AS CHAR)',
            default => 'DATE(pi.invoice_date)',
        };

        $rows = $this->baseInvoiceQuery($businessId, $filters)
            ->selectRaw("
                {$periodExpr} as period,
                COUNT(pi.id) as invoice_count,
                COALESCE(SUM(pi.subtotal), 0) as gross_purchases,
                COALESCE(SUM(pi.discount_total), 0) as discounts,
                COALESCE(SUM(pi.supplier_billed_expense_total), 0) as landed_expenses,
                COALESCE(SUM(pi.supplier_invoice_total), 0) as net_purchases
            ")
            ->groupByRaw($periodExpr)
            ->orderByRaw($periodExpr)
            ->get()
            ->map(fn ($r) => [
                'period' => (string) $r->period,
                'invoice_count' => (int) $r->invoice_count,
                'gross_purchases' => $canViewCost ? round((float) $r->gross_purchases, 2) : null,
                'discounts' => $canViewCost ? round((float) $r->discounts, 2) : null,
                'landed_expenses' => $canViewCost ? round((float) $r->landed_expenses, 2) : null,
                'net_purchases' => $canViewCost ? round((float) $r->net_purchases, 2) : null,
            ])
            ->values();

        return [
            'rows' => $rows,
        ];
    }

    public function products(int $businessId, array $filters, int $perPage = 10, bool $canViewCost = true): LengthAwarePaginator
    {
        $query = DB::table('grocery_purchase_invoice_items as pii')
            ->join('grocery_purchase_invoices as pi', 'pi.id', '=', 'pii.purchase_invoice_id')
            ->join('grocery_product_variants as pv', 'pv.id', '=', 'pii.variant_id')
            ->join('grocery_products as p', 'p.id', '=', 'pv.product_id')
            ->leftJoin('grocery_categories as cat', 'cat.id', '=', 'p.category_id')
            ->leftJoin('grocery_units as u', 'u.id', '=', 'pii.base_unit_id')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pi.invoice_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('pi.receiving_warehouse_id', $v))
            ->selectRaw('
                p.id as product_id,
                p.name as product_name,
                COALESCE(pv.sku, "") as sku,
                COALESCE(cat.name, "Uncategorized") as category_name,
                COALESCE(u.short_name, u.name, "pcs") as base_unit,
                COUNT(DISTINCT pi.supplier_id) as supplier_count,
                COUNT(DISTINCT pi.id) as purchase_count,
                COALESCE(SUM(pii.base_quantity), 0) as base_qty,
                COALESCE(SUM(pii.gross_line_amount), 0) as net_merchandise_value
            ')
            ->groupBy('p.id', 'p.name', 'pv.sku', 'cat.name', 'u.short_name', 'u.name')
            ->orderByDesc('net_merchandise_value');

        return $query->paginate($perPage)->through(function ($r) use ($canViewCost) {
            $qty = round((float) $r->base_qty, 3);
            $val = round((float) $r->net_merchandise_value, 2);
            return [
                'product_id' => (int) $r->product_id,
                'product_name' => $r->product_name,
                'sku' => $r->sku,
                'category_name' => $r->category_name,
                'base_unit' => $r->base_unit,
                'supplier_count' => (int) $r->supplier_count,
                'purchase_count' => (int) $r->purchase_count,
                'base_qty' => $qty,
                'net_merchandise_value' => $canViewCost ? $val : null,
                'weighted_cost' => ($canViewCost && $qty > 0) ? round($val / $qty, 2) : null,
            ];
        });
    }

    public function suppliers(int $businessId, array $filters, bool $canViewCost = true): array
    {
        return $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->selectRaw('
                COALESCE(s.id, 0) as supplier_id,
                COALESCE(s.name, "Unknown Supplier") as supplier_name,
                COUNT(pi.id) as purchase_count,
                COALESCE(SUM(pi.subtotal), 0) as gross_value,
                COALESCE(SUM(pi.discount_total), 0) as discounts,
                COALESCE(SUM(pi.supplier_invoice_total), 0) as net_value,
                MAX(pi.invoice_date) as last_purchase_date
            ')
            ->groupBy('s.id', 's.name')
            ->orderByDesc('net_value')
            ->get()
            ->map(fn ($r) => [
                'supplier_id' => (int) $r->supplier_id,
                'supplier_name' => $r->supplier_name,
                'purchase_count' => (int) $r->purchase_count,
                'gross_value' => $canViewCost ? round((float) $r->gross_value, 2) : null,
                'discounts' => $canViewCost ? round((float) $r->discounts, 2) : null,
                'net_value' => $canViewCost ? round((float) $r->net_value, 2) : null,
                'last_purchase_date' => $r->last_purchase_date,
            ])
            ->values()
            ->all();
    }

    public function priceHistory(int $businessId, array $filters, bool $canViewCost = true): array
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
            ->when($filters['product_id'], fn ($q, $v) => $q->where('p.id', $v))
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->select([
                'pii.id',
                'pi.invoice_date',
                'pi.invoice_number',
                'p.name as product_name',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
                'pii.quantity',
                DB::raw('COALESCE(pu.short_name, pu.name, "unit") as purchase_unit'),
                'pii.base_quantity',
                DB::raw('COALESCE(bu.short_name, bu.name, "pcs") as base_unit'),
                'pii.unit_purchase_price',
                'pii.normalized_base_unit_cost',
            ])
            ->orderByDesc('pi.invoice_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_date' => $r->invoice_date,
                'invoice_number' => $r->invoice_number,
                'product_name' => $r->product_name,
                'supplier_name' => $r->supplier_name,
                'quantity' => round((float) $r->quantity, 3),
                'purchase_unit' => $r->purchase_unit,
                'base_quantity' => round((float) $r->base_quantity, 3),
                'base_unit' => $r->base_unit,
                'unit_purchase_price' => round((float) $r->unit_purchase_price, 2),
                'normalized_base_unit_cost' => round((float) $r->normalized_base_unit_cost, 2),
            ])
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function landedCost(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'summary' => null, 'rows' => []];
        }

        $rows = $this->baseInvoiceQuery($businessId, $filters)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->select([
                'pi.id',
                'pi.invoice_number',
                'pi.invoice_date',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
                'pi.subtotal',
                'pi.discount_total',
                'pi.supplier_billed_expense_total',
                'pi.supplier_invoice_total',
            ])
            ->orderByDesc('pi.invoice_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'invoice_number' => $r->invoice_number,
                'invoice_date' => $r->invoice_date,
                'supplier_name' => $r->supplier_name,
                'gross_merchandise' => round((float) $r->subtotal, 2),
                'discounts' => round((float) $r->discount_total, 2),
                'landed_expenses' => round((float) $r->supplier_billed_expense_total, 2),
                'total_landed' => round((float) $r->supplier_invoice_total + (float) $r->supplier_billed_expense_total, 2),
            ])
            ->values();

        return [
            'authorized' => true,
            'summary' => [
                'gross_merchandise' => round((float) $rows->sum('gross_merchandise'), 2),
                'discounts' => round((float) $rows->sum('discounts'), 2),
                'landed_expenses' => round((float) $rows->sum('landed_expenses'), 2),
                'total_landed' => round((float) $rows->sum('total_landed'), 2),
            ],
            'rows' => $rows,
        ];
    }

    public function receiving(int $businessId, array $filters): array
    {
        $orders = DB::table('grocery_purchase_orders as po')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'po.supplier_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'po.receiving_warehouse_id')
            ->where('po.business_id', $businessId)
            ->whereBetween(DB::raw('DATE(po.order_date)'), [$filters['from_date'], $filters['to_date']])
            ->select([
                'po.id',
                'po.order_number',
                'po.order_date',
                'po.expected_delivery_date',
                'po.estimated_merchandise_total',
                'po.document_status',
                'po.receiving_status',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
            ])
            ->orderByDesc('po.order_date')
            ->limit(50)
            ->get();

        $receipts = DB::table('grocery_goods_receipts as gr')
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'gr.supplier_id')
            ->leftJoin('warehouses as w', 'w.id', '=', 'gr.receiving_warehouse_id')
            ->where('gr.business_id', $businessId)
            ->whereBetween(DB::raw('DATE(gr.receipt_date)'), [$filters['from_date'], $filters['to_date']])
            ->select([
                'gr.id',
                'gr.receipt_number',
                'gr.receipt_date',
                'gr.status',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
                DB::raw('COALESCE(w.name, "Main Warehouse") as warehouse_name'),
            ])
            ->orderByDesc('gr.receipt_date')
            ->limit(50)
            ->get();

        return [
            'orders' => $orders,
            'receipts' => $receipts,
        ];
    }

    public function payments(int $businessId, array $filters, bool $canViewCost = true): array
    {
        if (! $canViewCost) {
            return ['authorized' => false, 'rows' => []];
        }

        $rows = $this->basePaymentQuery($businessId, $filters)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'sp.supplier_id')
            ->select([
                'sp.id',
                'sp.payment_number',
                'sp.payment_date',
                'sp.total_payment_amount',
                'sp.allocated_amount',
                'sp.unapplied_advance_amount',
                'sp.status',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('sp.payment_date')
            ->limit(100)
            ->get()
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'payment_number' => $r->payment_number,
                'payment_date' => $r->payment_date,
                'supplier_name' => $r->supplier_name,
                'total_payment_amount' => round((float) $r->total_payment_amount, 2),
                'allocated_amount' => round((float) $r->allocated_amount, 2),
                'unapplied_advance_amount' => round((float) $r->unapplied_advance_amount, 2),
                'status' => $r->status,
            ])
            ->values();

        return ['authorized' => true, 'rows' => $rows];
    }

    public function returnsDiscounts(int $businessId, array $filters, bool $canViewCost = true): array
    {
        $returns = $this->baseReturnQuery($businessId, $filters)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pr.supplier_id')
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
            ->limit(50)
            ->get();

        $discounts = $this->baseInvoiceQuery($businessId, $filters)
            ->where('pi.discount_total', '>', 0)
            ->leftJoin('grocery_suppliers as s', 's.id', '=', 'pi.supplier_id')
            ->select([
                'pi.id',
                'pi.invoice_number',
                'pi.invoice_date',
                'pi.subtotal',
                'pi.discount_total',
                'pi.supplier_invoice_total',
                DB::raw('COALESCE(s.name, "Unknown") as supplier_name'),
            ])
            ->orderByDesc('pi.discount_total')
            ->limit(50)
            ->get();

        return [
            'returns' => $returns,
            'discounts' => $discounts,
        ];
    }

    public function purchaseDetails(int $businessId, int $invoiceId, bool $canViewCost = true): ?array
    {
        $invoice = PurchaseInvoice::query()
            ->where('business_id', $businessId)
            ->where('id', $invoiceId)
            ->with(['supplier', 'items.variant.product'])
            ->first();

        if (! $invoice) {
            return null;
        }

        return [
            'id' => $invoice->id,
            'invoice_number' => $invoice->invoice_number,
            'supplier_invoice_number' => $invoice->supplier_invoice_number,
            'invoice_date' => optional($invoice->invoice_date)->toDateString(),
            'supplier_name' => $invoice->supplier?->name ?? 'Unknown Supplier',
            'warehouse_name' => DB::table('warehouses')->where('id', $invoice->receiving_warehouse_id)->value('name') ?? 'Main Warehouse',
            'status' => $invoice->document_status,
            'subtotal' => $canViewCost ? round((float) $invoice->subtotal, 2) : null,
            'discount_total' => $canViewCost ? round((float) $invoice->discount_total, 2) : null,
            'landed_expenses' => $canViewCost ? round((float) $invoice->supplier_billed_expense_total, 2) : null,
            'total' => $canViewCost ? round((float) $invoice->supplier_invoice_total, 2) : null,
            'items' => $invoice->items->map(fn ($item) => [
                'id' => $item->id,
                'product_name' => $item->variant?->product?->name ?? 'Product',
                'sku' => $item->variant?->sku ?? '',
                'quantity' => round((float) $item->quantity, 3),
                'base_quantity' => round((float) $item->base_quantity, 3),
                'unit_purchase_price' => $canViewCost ? round((float) $item->unit_purchase_price, 2) : null,
                'gross_line_amount' => $canViewCost ? round((float) $item->gross_line_amount, 2) : null,
            ])->values(),
        ];
    }

    private function baseInvoiceQuery(int $businessId, array $filters): Builder
    {
        return DB::table('grocery_purchase_invoices as pi')
            ->where('pi.business_id', $businessId)
            ->where('pi.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pi.invoice_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pi.supplier_id', $v))
            ->when($filters['warehouse_id'], fn ($q, $v) => $q->where('pi.receiving_warehouse_id', $v))
            ->when($filters['shop_id'], fn ($q, $v) => $q->where('pi.purchasing_shop_id', $v))
            ->when($filters['search'], function ($q, $s) {
                $like = '%' . $s . '%';
                $q->where(fn ($sub) => $sub->where('pi.invoice_number', 'like', $like)->orWhere('pi.supplier_invoice_number', 'like', $like));
            });
    }

    private function baseReturnQuery(int $businessId, array $filters): Builder
    {
        return DB::table('grocery_purchase_returns as pr')
            ->where('pr.business_id', $businessId)
            ->where('pr.document_status', 'posted')
            ->whereBetween(DB::raw('DATE(pr.return_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('pr.supplier_id', $v));
    }

    private function basePaymentQuery(int $businessId, array $filters): Builder
    {
        return DB::table('grocery_supplier_payments as sp')
            ->where('sp.business_id', $businessId)
            ->where('sp.status', 'posted')
            ->whereBetween(DB::raw('DATE(sp.payment_date)'), [$filters['from_date'], $filters['to_date']])
            ->when($filters['supplier_id'], fn ($q, $v) => $q->where('sp.supplier_id', $v));
    }
}
