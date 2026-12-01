<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;
use Modules\Business\Models\Shop;

class CustomerOpeningBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_customer_opening_balances';

    protected $fillable = [
        'business_id',
        'customer_id',
        'shop_id',
        'reference_number',
        'opening_type',
        'amount',
        'opening_date',
        'due_date',
        'source_reference',
        'migration_dataset_ref',
        'notes',
        'status',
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
            'amount' => 'string',
            'opening_date' => 'date:Y-m-d',
            'due_date' => 'date:Y-m-d',
            'posted_at' => 'datetime',
            'reversed_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class, 'shop_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }

    public function reverser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reversed_by');
    }
}
