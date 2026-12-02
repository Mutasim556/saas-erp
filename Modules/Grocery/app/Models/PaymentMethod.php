<?php

namespace Modules\Grocery\Models;

use Illuminate\Database\Eloquent\Model;
use Modules\Business\Concerns\BelongsToBusiness;

class PaymentMethod extends Model
{
    use BelongsToBusiness;

    protected $table = 'grocery_payment_methods';

    protected $fillable = [
        'business_id',
        'code',
        'name',
        'name_bn',
        'method_type',
        'icon',
        'color',
        'requires_reference',
        'requires_clearance',
        'requires_confirmation',
        'requires_receiving_account',
        'default_financial_account_id',
        'allowed_shop_ids',
        'display_order',
        'status',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'requires_reference' => 'boolean',
            'requires_clearance' => 'boolean',
            'requires_confirmation' => 'boolean',
            'requires_receiving_account' => 'boolean',
            'allowed_shop_ids' => 'array',
            'display_order' => 'integer',
        ];
    }

    public function defaultAccount(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(FinancialAccount::class, 'default_financial_account_id');
    }
}
