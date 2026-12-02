<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerAccountProjection extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_account_projections';

    protected $fillable = [
        'business_id',
        'customer_id',
        'is_initialized',
        'initialization_type',
        'initialized_at',
        'gross_receivables',
        'available_advances',
        'net_position',
        'last_entry_id',
    ];

    protected function casts(): array
    {
        return [
            'is_initialized' => 'boolean',
            'initialized_at' => 'datetime',
            'gross_receivables' => 'string',
            'available_advances' => 'string',
            'net_position' => 'string',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }
}
