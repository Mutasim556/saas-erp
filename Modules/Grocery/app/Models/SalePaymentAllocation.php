<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SalePaymentAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_sale_payment_allocations';

    protected $fillable = [
        'business_id',
        'sale_payment_id',
        'sale_invoice_id',
        'allocation_target',
        'allocated_amount',
        'allocated_at',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'allocated_amount' => 'string',
            'allocated_at' => 'datetime',
        ];
    }

    public function payment(): BelongsTo
    {
        return $this->belongsTo(SalePayment::class, 'sale_payment_id');
    }

    public function invoice(): BelongsTo
    {
        return $this->belongsTo(SaleInvoice::class, 'sale_invoice_id');
    }
}
