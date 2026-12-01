<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class CustomerAccountEntry extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_customer_account_entries';

    protected $fillable = [
        'business_id',
        'customer_id',
        'entry_type',
        'reference_type',
        'reference_id',
        'reference_number',
        'debit_amount',
        'credit_amount',
        'signed_delta',
        'effective_date',
        'actor_id',
        'notes',
        'idempotency_key',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'debit_amount' => 'string',
            'credit_amount' => 'string',
            'signed_delta' => 'string',
            'effective_date' => 'date:Y-m-d',
            'created_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
