<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierPayment extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_payments';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'payment_number',
        'payment_date',
        'payment_purpose',
        'currency',
        'total_payment_amount',
        'allocated_amount',
        'unapplied_advance_amount',
        'status',
        'external_reference',
        'paying_shop_id',
        'notes',
        'idempotency_key',
        'version',
        'created_by',
        'posted_by',
        'posted_at',
        'reversed_by',
        'reversed_at',
        'reversal_reason',
    ];

    protected function casts(): array
    {
        return [
            'payment_date' => 'date',
            'total_payment_amount' => 'string',
            'allocated_amount' => 'string',
            'unapplied_advance_amount' => 'string',
            'version' => 'integer',
            'posted_at' => 'datetime',
            'reversed_at' => 'datetime',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function tenders(): HasMany
    {
        return $this->hasMany(SupplierPaymentTender::class, 'supplier_payment_id');
    }

    public function allocations(): HasMany
    {
        return $this->hasMany(SupplierPaymentAllocation::class, 'supplier_payment_id');
    }
}
