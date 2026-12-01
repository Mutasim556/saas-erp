<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerAddress extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_addresses';

    protected $fillable = [
        'business_id',
        'customer_id',
        'address_type',
        'division',
        'district',
        'upazila',
        'area',
        'postal_code',
        'address_line',
        'is_primary',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }
}
