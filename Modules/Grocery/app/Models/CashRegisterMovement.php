<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashRegisterMovement extends Model
{
    protected $table = 'grocery_cash_register_movements';

    protected $fillable = [
        'business_id',
        'shop_id',
        'cash_register_id',
        'shift_id',
        'movement_ref',
        'movement_type',
        'amount',
        'direction',
        'running_balance',
        'source_account_id',
        'destination_account_id',
        'reason',
        'notes',
        'created_by',
        'movement_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'running_balance' => 'decimal:2',
        'movement_at' => 'datetime',
    ];

    public function register(): BelongsTo
    {
        return $this->belongsTo(CashRegister::class, 'cash_register_id');
    }

    public function shift(): BelongsTo
    {
        return $this->belongsTo(CashierShift::class, 'shift_id');
    }
}
