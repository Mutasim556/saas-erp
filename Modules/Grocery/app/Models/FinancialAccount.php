<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Modules\Business\Concerns\BelongsToBusiness;

class FinancialAccount extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_financial_accounts';

    protected $fillable = [
        'business_id',
        'shop_id',
        'account_type',
        'name',
        'account_number',
        'opening_balance',
        'current_balance',
        'is_initialized',
        'allow_overdraft',
        'is_default',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'opening_balance' => 'string',
            'current_balance' => 'string',
            'is_initialized' => 'boolean',
            'allow_overdraft' => 'boolean',
            'is_default' => 'boolean',
        ];
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(FinancialAccountTransaction::class, 'financial_account_id');
    }
}
