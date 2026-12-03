<?php

namespace Modules\Grocery\Models;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CashierShift extends Model
{
    protected $table = 'grocery_cashier_shifts';

    protected $fillable = [
        'business_id',
        'shop_id',
        'cash_register_id',
        'cashier_id',
        'shift_ref',
        'status',
        'reconciliation_status',
        'opening_cash',
        'opening_source',
        'cash_in_total',
        'cash_out_total',
        'expected_closing_cash',
        'counted_closing_cash',
        'difference_amount',
        'closing_disposition',
        'opened_at',
        'closed_at',
        'approved_by',
        'approved_at',
        'notes',
    ];

    protected $casts = [
        'opening_cash' => 'decimal:2',
        'cash_in_total' => 'decimal:2',
        'cash_out_total' => 'decimal:2',
        'expected_closing_cash' => 'decimal:2',
        'counted_closing_cash' => 'decimal:2',
        'difference_amount' => 'decimal:2',
        'opened_at' => 'datetime',
        'closed_at' => 'datetime',
        'approved_at' => 'datetime',
    ];

    public function register(): BelongsTo
    {
        return $this->belongsTo(CashRegister::class, 'cash_register_id');
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function movements(): HasMany
    {
        return $this->hasMany(CashRegisterMovement::class, 'shift_id');
    }

    public function counts(): HasMany
    {
        return $this->hasMany(CashCount::class, 'shift_id');
    }
}
