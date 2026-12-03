<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CashCount extends Model
{
    protected $table = 'grocery_cash_counts';

    protected $fillable = [
        'business_id',
        'shift_id',
        'cash_register_id',
        'count_type',
        'counted_total',
        'expected_total',
        'difference_amount',
        'denominations_json',
        'is_blind',
        'counted_by',
        'counted_at',
        'notes',
    ];

    protected $casts = [
        'counted_total' => 'decimal:2',
        'expected_total' => 'decimal:2',
        'difference_amount' => 'decimal:2',
        'denominations_json' => 'array',
        'is_blind' => 'boolean',
        'counted_at' => 'datetime',
    ];

    public function shift(): BelongsTo
    {
        return $this->belongsTo(CashierShift::class, 'shift_id');
    }
}
