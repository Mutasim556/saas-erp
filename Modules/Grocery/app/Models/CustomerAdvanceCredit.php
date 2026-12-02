<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerAdvanceCredit extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_advance_credits';

    protected $fillable = [
        'business_id',
        'customer_id',
        'source_type',
        'source_id',
        'reference_number',
        'original_amount',
        'remaining_amount',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'original_amount' => 'string',
            'remaining_amount' => 'string',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }
}
