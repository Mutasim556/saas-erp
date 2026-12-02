<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SaleInvoiceSettlementSnapshot extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_invoice_settlement_snapshots';

    protected $fillable = [
        'business_id',
        'sale_invoice_id',
        'customer_id',
        'invoice_amount',
        'previous_gross_outstanding',
        'available_advance_before',
        'advance_applied_to_invoice',
        'advance_applied_to_previous',
        'payment_allocated_to_invoice',
        'payment_allocated_to_previous',
        'new_advance_created',
        'cash_change_amount',
        'net_money_retained',
        'new_invoice_outstanding',
        'remaining_previous_outstanding',
        'final_gross_outstanding',
        'remaining_advance_after',
        'credit_due_date',
        'credit_policy_snapshot_json',
        'linked_collection_id',
        'linked_advance_credit_id',
        'linked_obligation_id',
        'posted_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'invoice_amount' => 'string',
            'previous_gross_outstanding' => 'string',
            'available_advance_before' => 'string',
            'advance_applied_to_invoice' => 'string',
            'advance_applied_to_previous' => 'string',
            'payment_allocated_to_invoice' => 'string',
            'payment_allocated_to_previous' => 'string',
            'new_advance_created' => 'string',
            'cash_change_amount' => 'string',
            'net_money_retained' => 'string',
            'new_invoice_outstanding' => 'string',
            'remaining_previous_outstanding' => 'string',
            'final_gross_outstanding' => 'string',
            'remaining_advance_after' => 'string',
            'credit_due_date' => 'date:Y-m-d',
            'credit_policy_snapshot_json' => 'array',
            'posted_at' => 'datetime',
        ];
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function linkedCollection(): BelongsTo
    {
        return $this->belongsTo(CustomerCollection::class, 'linked_collection_id');
    }
}
