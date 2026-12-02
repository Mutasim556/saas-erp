<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerCollectionAllocation extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_collection_allocations';

    protected $fillable = [
        'business_id',
        'collection_id',
        'obligation_id',
        'allocated_amount',
        'previous_remaining_amount',
        'after_remaining_amount',
    ];

    protected function casts(): array
    {
        return [
            'allocated_amount' => 'string',
            'previous_remaining_amount' => 'string',
            'after_remaining_amount' => 'string',
        ];
    }

    public function obligation(): BelongsTo
    {
        return $this->belongsTo(CustomerReceivableObligation::class, 'obligation_id');
    }
}
