<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierAccountTransaction extends Model
{
    use BelongsToBusiness;

    public $timestamps = false;

    protected $table = 'grocery_supplier_account_transactions';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'transaction_type',
        'signed_amount',
        'currency',
        'source_type',
        'source_id',
        'transaction_group_id',
        'reversal_of_id',
        'effective_date',
        'posted_at',
        'idempotency_key',
        'created_by',
        'notes',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'signed_amount' => 'string',
            'effective_date' => 'date',
            'posted_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
