<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierPaymentAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_payment_allocations';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'supplier_payment_id',
        'source_type',
        'source_id',
        'target_type',
        'target_id',
        'allocated_amount',
        'effective_date',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'allocated_amount' => 'string',
            'effective_date' => 'date',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(SupplierPayment::class, 'supplier_payment_id');
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }
}
