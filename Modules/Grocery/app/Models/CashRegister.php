<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class CashRegister extends Model
{
    use SoftDeletes;

    protected $table = 'grocery_cash_registers';

    protected $fillable = [
        'business_id',
        'shop_id',
        'financial_account_id',
        'name',
        'name_bn',
        'code',
        'default_opening_float',
        'max_drawer_balance',
        'status',
        'is_active',
        'notes',
        'created_by',
    ];

    protected $casts = [
        'default_opening_float' => 'decimal:2',
        'max_drawer_balance' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function shifts(): HasMany
    {
        return $this->hasMany(CashierShift::class, 'cash_register_id');
    }

    public function activeShift(): HasOne
    {
        return $this->hasOne(CashierShift::class, 'cash_register_id')->whereIn('status', ['open', 'closing']);
    }
}
