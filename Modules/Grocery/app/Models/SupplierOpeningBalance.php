<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class SupplierOpeningBalance extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_supplier_opening_balances';

    protected $fillable = [
        'business_id',
        'supplier_id',
        'reference_number',
        'opening_date',
        'entry_mode',
        'payable_total',
        'advance_total',
        'net_opening_balance',
        'currency',
        'status',
        'previous_account_reference',
        'notes',
        'idempotency_key',
        'created_by',
        'posted_by',
        'posted_at',
        'reversed_by',
        'reversed_at',
        'reversal_reason',
        'version',
    ];

    protected function casts(): array
    {
        return [
            'opening_date' => 'date',
            'payable_total' => 'string',
            'advance_total' => 'string',
            'net_opening_balance' => 'string',
            'posted_at' => 'datetime',
            'reversed_at' => 'datetime',
            'version' => 'integer',
        ];
    }

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class, 'supplier_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(SupplierOpeningBalanceItem::class, 'opening_balance_id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }
}
