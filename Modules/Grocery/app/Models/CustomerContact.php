<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerContact extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_contacts';

    protected $fillable = [
        'business_id',
        'customer_id',
        'name',
        'designation',
        'mobile',
        'email',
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
