<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;
use Modules\Business\Models\Warehouse;

class SalesReturn extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sales_returns';

    protected $fillable = [
        'business_id',
        'shop_id',
        'receiving_warehouse_id',
        'sale_invoice_id',
        'customer_id',
        'draft_reference',
        'return_number',
        'return_date',
        'document_status',
        'physical_status',
        'refund_status',
        'approval_status',
        'approval_payload_hash',
        'approved_by',
        'approved_at',
        'reason_code',
        'reason_notes',
        'is_without_physical_return',
        'gross_return_amount',
        'product_discount_reversed',
        'invoice_discount_reversed',
        'net_before_tax_reversed',
        'included_tax_reversed',
        'additional_tax_reversed',
        'total_tax_reversed',
        'total_return_entitlement',
        'due_reduction_amount',
        'cash_refund_amount',
        'electronic_refund_amount',
        'advance_restored_amount',
        'new_advance_created_amount',
        'other_obligation_adjusted_amount',
        'exchange_credit_applied_amount',
        'exchange_sale_invoice_id',
        'restored_cost_total',
        'impaired_cost_total',
        'return_snapshot_json',
        'idempotency_key',
        'posted_by',
        'posted_at',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'return_date' => 'date:Y-m-d',
            'is_without_physical_return' => 'boolean',
            'approved_at' => 'datetime',
            'posted_at' => 'datetime',
            'return_snapshot_json' => 'array',
            'gross_return_amount' => 'string',
            'product_discount_reversed' => 'string',
            'invoice_discount_reversed' => 'string',
            'net_before_tax_reversed' => 'string',
            'included_tax_reversed' => 'string',
            'additional_tax_reversed' => 'string',
            'total_tax_reversed' => 'string',
            'total_return_entitlement' => 'string',
            'due_reduction_amount' => 'string',
            'cash_refund_amount' => 'string',
            'electronic_refund_amount' => 'string',
            'advance_restored_amount' => 'string',
            'new_advance_created_amount' => 'string',
            'other_obligation_adjusted_amount' => 'string',
            'exchange_credit_applied_amount' => 'string',
            'restored_cost_total' => 'string',
            'impaired_cost_total' => 'string',
        ];
    }

    public function saleInvoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function exchangeSaleInvoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'exchange_sale_invoice_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function receivingWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'receiving_warehouse_id');
    }

    public function operator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(SalesReturnLine::class, 'sales_return_id');
    }

    public function conditions(): HasMany
    {
        return $this->hasMany(SalesReturnLineCondition::class, 'sales_return_id');
    }

    public function refunds(): HasMany
    {
        return $this->hasMany(SalesReturnRefund::class, 'sales_return_id');
    }

    public function costAllocations(): HasMany
    {
        return $this->hasMany(SalesReturnCostAllocation::class, 'sales_return_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(SalesReturnAuditLog::class, 'sales_return_id')->orderByDesc('id');
    }
}
