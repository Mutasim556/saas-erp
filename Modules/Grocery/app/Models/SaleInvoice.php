<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class SaleInvoice extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoices';

    protected $fillable = [
        'business_id',
        'shop_id',
        'warehouse_id',
        'customer_id',
        'cashier_user_id',
        'pos_draft_id',
        'draft_reference',
        'invoice_number',
        'invoice_barcode',
        'invoice_date',
        'pricing_mode',
        'currency',
        'gross_subtotal',
        'product_discount_total',
        'invoice_discount_type',
        'invoice_discount_input',
        'invoice_discount_amount',
        'invoice_discount_reason',
        'discounted_subtotal',
        'net_sales_excluding_tax',
        'included_tax_total',
        'additional_tax_total',
        'total_tax',
        'final_total',
        'paid_amount',
        'due_amount',
        'due_date',
        'total_cogs',
        'total_gross_profit',
        'document_status',
        'payment_status',
        'return_status',
        'returned_total_amount',
        'customer_snapshot_json',
        'tax_summary_json',
        'settlement_summary_json',
        'validation_errors_json',
        'notes',
        'cancellation_reason',
        'cancelled_by',
        'cancelled_at',
        'posted_by',
        'posted_at',
        'stock_posted_at',
        'validated_at',
        'idempotency_key',
        'version',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'invoice_date' => 'datetime',
            'gross_subtotal' => 'string',
            'product_discount_total' => 'string',
            'invoice_discount_input' => 'string',
            'invoice_discount_amount' => 'string',
            'discounted_subtotal' => 'string',
            'net_sales_excluding_tax' => 'string',
            'included_tax_total' => 'string',
            'additional_tax_total' => 'string',
            'total_tax' => 'string',
            'final_total' => 'string',
            'paid_amount' => 'string',
            'due_amount' => 'string',
            'due_date' => 'date:Y-m-d',
            'total_cogs' => 'string',
            'total_gross_profit' => 'string',
            'returned_total_amount' => 'string',
            'customer_snapshot_json' => 'array',
            'tax_summary_json' => 'array',
            'settlement_summary_json' => 'array',
            'validation_errors_json' => 'array',
            'cancelled_at' => 'datetime',
            'posted_at' => 'datetime',
            'stock_posted_at' => 'datetime',
            'validated_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function warehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'warehouse_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_user_id');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(SaleInvoiceLine::class, 'sale_invoice_id')->orderBy('sort_order')->orderBy('id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(SaleInvoiceAuditLog::class, 'sale_invoice_id')->latest('id');
    }

    public function stockAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceStockAllocation::class, 'sale_invoice_id')->orderBy('id');
    }

    public function batchAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceBatchAllocation::class, 'sale_invoice_id')->orderBy('id');
    }

    public function costAllocations(): HasMany
    {
        return $this->hasMany(SaleInvoiceCostAllocation::class, 'sale_invoice_id')->orderBy('id');
    }

    public function paymentAllocations(): HasMany
    {
        return $this->hasMany(SalePaymentAllocation::class, 'sale_invoice_id')->orderBy('id');
    }

    public function salePayments(): HasMany
    {
        return $this->hasMany(SalePayment::class, 'sale_invoice_id')->orderBy('id');
    }

    public function settlementSnapshot(): \Illuminate\Database\Eloquent\Relations\HasOne
    {
        return $this->hasOne(SaleInvoiceSettlementSnapshot::class, 'sale_invoice_id');
    }

    public function advanceApplications(): HasMany
    {
        return $this->hasMany(CustomerAdvanceApplication::class, 'sale_invoice_id')->orderBy('id');
    }

    public function salesReturns(): HasMany
    {
        return $this->hasMany(SalesReturn::class, 'sale_invoice_id')->orderByDesc('id');
    }
}
