<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerReceivableObligation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_receivable_obligations';

    protected $fillable = [
        'business_id',
        'customer_id',
        'source_type',
        'source_id',
        'reference_number',
        'original_amount',
        'remaining_amount',
        'due_date',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'original_amount' => 'string',
            'remaining_amount' => 'string',
            'due_date' => 'date:Y-m-d',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }
}
