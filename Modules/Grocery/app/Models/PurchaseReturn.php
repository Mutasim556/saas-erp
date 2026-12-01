<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Warehouse;

class PurchaseReturn extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_purchase_returns';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'purchase_invoice_id',
        'return_warehouse_id',
        'return_number',
        'return_date',
        'return_reason',
        'document_status',
        'dispatch_status',
        'supplier_acceptance_status',
        'settlement_status',
        'replacement_status',
        'expected_credit_amount',
        'confirmed_credit_amount',
        'settled_amount',
        'refunded_amount',
        'idempotency_key',
        'version',
        'notes',
        'created_by',
        'dispatched_by',
        'dispatched_at',
    ];

    protected function casts(): array
    {
        return [
            'return_date' => 'date',
            'expected_credit_amount' => 'string',
            'confirmed_credit_amount' => 'string',
            'settled_amount' => 'string',
            'refunded_amount' => 'string',
            'version' => 'integer',
            'dispatched_at' => 'datetime',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function purchaseInvoice(): BelongsTo
    {
        return $this->belongsTo(PurchaseInvoice::class, 'purchase_invoice_id');
    }

    public function returnWarehouse(): BelongsTo
    {
        return $this->belongsTo(Warehouse::class, 'return_warehouse_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PurchaseReturnItem::class, 'purchase_return_id');
    }

    public function settlements(): HasMany
    {
        return $this->hasMany(PurchaseReturnSettlement::class, 'purchase_return_id');
    }
}
